import { useEffect, useRef, useState } from 'react'
import { STEP, FIRST, LAST, MAX_HOURS, toMin, toTime } from './timeSlots'

const HOLD_MS = 350      // touch: how long to press before a drag starts, so swiping still scrolls
const SLOP = 4           // pixels a mouse may wobble and still count as a click
const TOUCH_SLOP = 8
const EDGE = 48          // dragging this close to the top or bottom scrolls the page

const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi))

function scrollParent(el) {
  for (let node = el?.parentElement; node; node = node.parentElement) {
    if (/(auto|scroll)/.test(getComputedStyle(node).overflowY) && node.scrollHeight > node.clientHeight) return node
  }
  return null
}

// Pointer handling for the calendar. kind: 'create' (empty time), 'move' (a slot), 'start' or 'end' (an edge).
// Returns `drag`, the slot to preview while the pointer is down: { kind, date, lane, start, end, log, booked }.
// taken(slot, lane, log) says whether that time already has a job in it.
// axis 'y' is a calendar with a column per day. axis 'x' is a timeline with a row per person (`lane`),
// where a drag stays in the row it started in.
export default function useSlotDrag({ root, axis = 'y', from, to, hourPx, today, onSlot, onChange, taken }) {
  const [drag, setDrag] = useState(null)
  const gesture = useRef(null)
  const swallowClick = useRef(false)
  const lastType = useRef('mouse')
  const latest = useRef({})
  latest.current = { from, to, hourPx, today, onSlot, onChange, taken }

  const min = () => Math.max(FIRST, latest.current.from)
  const max = () => Math.min(LAST, latest.current.to)

  // the day column under the pointer (or the closest one), or the person's own row, and the exact minute there
  function locate(x, y, lane) {
    const selector = lane ? `[data-lane="${lane}"]` : '[data-day]'
    const columns = [...root.current.querySelectorAll(selector)].map(el => ({ date: el.dataset.day, box: el.getBoundingClientRect() }))
    const distance = c => (x < c.box.left ? c.box.left - x : x > c.box.right ? x - c.box.right : 0)
    const column = columns.sort((a, b) => distance(a) - distance(b))[0]
    const offset = axis === 'x' ? x - column.box.left : y - column.box.top
    return { date: column.date, minute: latest.current.from + (offset / latest.current.hourPx) * 60 }
  }

  const cellAt = minute => clamp(Math.floor(minute / STEP) * STEP, min(), max() - STEP)
  const snap = minute => Math.round(minute / STEP) * STEP
  const isTaken = (slot, lane, log) => !!latest.current.taken?.({ date: slot.date, start: toTime(slot.start), end: toTime(slot.end) }, lane, log)

  // a click or tap means one hour, or the free half hour when the next job starts right after it
  function oneSlot(date, start, lane) {
    const hour = { date, start, end: Math.min(start + 60, max()) }
    const half = { date, start, end: start + STEP }
    return isTaken(hour, lane) && !isTaken(half, lane) ? half : hour
  }

  function shape(g) {
    const point = locate(g.x, g.y, g.lane)
    if (g.kind === 'create') {
      const cell = cellAt(point.minute)
      const start = Math.min(g.anchor, cell)
      // a press without movement means one hour; a drag covers every half hour it touched
      if (!g.moved) return oneSlot(g.date, g.anchor, g.lane)
      const end = Math.max(g.anchor, cell) + STEP
      return { date: g.date, start, end: Math.min(end, max(), start + MAX_HOURS * 60) }
    }
    const start = toMin(g.log.start)
    const end = toMin(g.log.end)
    if (g.kind === 'move') {
      const length = end - start
      const next = clamp(snap(point.minute - g.grab), min(), max() - length)
      const date = point.date <= latest.current.today ? point.date : g.last.date
      return { date, start: next, end: next + length }
    }
    if (g.kind === 'end') return { date: g.date, start, end: clamp(snap(point.minute), start + STEP, Math.min(max(), start + MAX_HOURS * 60)) }
    return { date: g.date, start: clamp(snap(point.minute), Math.max(min(), end - MAX_HOURS * 60), end - STEP), end }
  }

  function update(g) {
    g.last = shape(g)
    setDrag({ kind: g.kind, log: g.log, lane: g.lane, ...g.last, booked: isTaken(g.last, g.lane, g.log) })
  }

  function stop() {
    const g = gesture.current
    if (!g) return
    clearTimeout(g.timer)
    cancelAnimationFrame(g.frame)
    g.off()
    gesture.current = null
    setDrag(null)
  }

  function nudge(g, el, side, pointer, lo, hi) {
    const step = pointer > hi - EDGE ? 10 : pointer < lo + EDGE ? -10 : 0
    if (!step) return
    const before = el[side]
    el[side] += step
    if (el[side] !== before) update(g)
  }

  function autoScroll(g) {
    if (g.moved && g.scroller) {
      const box = g.scroller.getBoundingClientRect()
      nudge(g, g.scroller, 'scrollTop', g.y, box.top, box.bottom)
    }
    if (g.moved && axis === 'x') {
      // the timeline also scrolls sideways; the pinned name column covers its left edge
      const box = root.current.getBoundingClientRect()
      const pinned = root.current.querySelector('[data-pinned]')?.offsetWidth || 0
      nudge(g, root.current, 'scrollLeft', g.x, box.left + pinned, box.right)
    }
    g.frame = requestAnimationFrame(() => autoScroll(g))
  }

  function arm(g) {
    g.active = true
    update(g)
    g.frame = requestAnimationFrame(() => autoScroll(g))
  }

  function finish(g) {
    const result = g.last
    const { active, moved, kind, lane, log, pointerType } = g
    stop()
    if (!active) return // a quick tap: the click handlers take it from here
    // the browser still sends a click after a drag; it must not open the slot or add a second one
    if (moved || pointerType !== 'mouse') {
      swallowClick.current = true
      setTimeout(() => { swallowClick.current = false }, 50)
    }
    if (kind === 'create') {
      latest.current.onSlot({ date: result.date, start: toTime(result.start), end: toTime(result.end) }, lane)
      return
    }
    const next = { date: result.date, start: toTime(result.start), end: toTime(result.end) }
    if (moved && (next.date !== log.date || next.start !== log.start || next.end !== log.end)) latest.current.onChange(log, next)
  }

  function begin(e, { kind, date, lane, log }) {
    lastType.current = e.pointerType
    if (e.button !== 0 || gesture.current) return
    const point = locate(e.clientX, e.clientY, lane)
    const g = {
      kind, date, lane, log, id: e.pointerId, pointerType: e.pointerType,
      x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, moved: false, active: false,
      anchor: kind === 'create' ? cellAt(point.minute) : 0,
      grab: log ? point.minute - toMin(log.start) : 0,
      last: log ? { date, start: toMin(log.start), end: toMin(log.end) } : null,
      scroller: scrollParent(root.current),
    }
    const onMove = ev => {
      if (ev.pointerId !== g.id) return
      g.x = ev.clientX
      g.y = ev.clientY
      const far = Math.hypot(g.x - g.x0, g.y - g.y0)
      if (!g.active) {
        // a finger that moves before the hold is over is scrolling, not dragging
        if (g.pointerType !== 'mouse' && far > TOUCH_SLOP) stop()
        else if (g.pointerType === 'mouse' && far > SLOP) { g.moved = true; arm(g) }
        return
      }
      if (far > SLOP) g.moved = true
      update(g)
    }
    const onUp = ev => {
      if (ev.pointerId !== g.id) return
      // a plain mouse click on empty time still adds a one-hour slot
      if (!g.active && g.pointerType === 'mouse' && g.kind === 'create') { g.active = true; g.last = shape(g) }
      finish(g)
    }
    const onCancel = ev => { if (ev.pointerId === g.id) stop() }
    const onKey = ev => { if (ev.key === 'Escape' && g.active) { ev.preventDefault(); swallowClick.current = true; setTimeout(() => { swallowClick.current = false }, 400); stop() } }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancel)
    window.addEventListener('keydown', onKey, true)
    g.off = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onCancel)
      window.removeEventListener('keydown', onKey, true)
    }
    gesture.current = g
    if (g.pointerType === 'mouse') e.preventDefault()
    // edges only ever resize, so they respond at once; elsewhere a finger has to press and hold
    else if (kind === 'start' || kind === 'end') arm(g)
    else g.timer = setTimeout(() => { arm(g); navigator.vibrate?.(10) }, HOLD_MS)
  }

  useEffect(() => {
    const el = root.current
    if (!el) return
    // once a touch drag has started the page must stay still under the finger
    const hold = ev => { if (gesture.current?.active) ev.preventDefault() }
    const menu = ev => { if (lastType.current !== 'mouse') ev.preventDefault() }
    el.addEventListener('touchmove', hold, { passive: false })
    el.addEventListener('contextmenu', menu)
    return () => {
      el.removeEventListener('touchmove', hold)
      el.removeEventListener('contextmenu', menu)
      stop()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const clickAllowed = () => !swallowClick.current

  // touch screens: a short tap on empty time adds a one-hour slot (the mouse path is handled on pointer up)
  function tapped(e, date, lane) {
    if (lastType.current === 'mouse' || !clickAllowed()) return
    const start = cellAt(locate(e.clientX, e.clientY, lane).minute)
    const slot = oneSlot(date, start, lane)
    latest.current.onSlot({ date, start: toTime(slot.start), end: toTime(slot.end) }, lane)
  }

  return { drag, begin, tapped, clickAllowed }
}
