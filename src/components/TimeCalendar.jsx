import { useRef, useState } from 'react'
import { Lock, Plus } from 'lucide-react'
import clsx from 'clsx'
import useStore from '../store/useStore'
import { isClosed } from '../lib/access'
import { STEP, FIRST, LAST, toMin, toTime, layoutLanes, dayLabel, todayISO, totalHours, slotLabel, projectColor } from '../lib/timeSlots'

const HOUR_PX = 52
// a free strip at the right of every day, so a parallel job can always be dragged next to a filled slot
const GUTTER = 14

// One person's time slots across one or more days. With onSlot it is editable: click or drag to add.
export default function TimeCalendar({ days, entries, onSlot, onEntry }) {
  const tasks = useStore(s => s.tasks)
  const projects = useStore(s => s.projects)
  const [drag, setDrag] = useState(null)
  const pointer = useRef('mouse')
  const today = todayISO()

  const shown = entries.filter(l => days.includes(l.date) && l.start)
  const from = Math.floor(Math.min(8 * 60, ...shown.map(l => toMin(l.start))) / 60) * 60
  const to = Math.ceil(Math.max(20 * 60, ...shown.map(l => toMin(l.end))) / 60) * 60
  const hours = Array.from({ length: (to - from) / 60 }, (_, i) => from + i * 60)
  const y = min => ((min - from) / 60) * HOUR_PX

  function minuteAt(e) {
    const box = e.currentTarget.getBoundingClientRect()
    const raw = from + ((e.clientY - box.top) / HOUR_PX) * 60
    return Math.max(FIRST, Math.min(Math.floor(raw / STEP) * STEP, LAST - STEP))
  }

  function addSlot(date, a, b) {
    const start = Math.min(a, b)
    // a plain click means one hour; a drag covers every half hour it touched
    const end = a === b ? start + 60 : Math.max(a, b) + STEP
    onSlot({ date, start: toTime(start), end: toTime(Math.min(end, LAST)) })
  }

  return (
    <div className="bg-surface-0 border border-surface-300 rounded-lg shadow-sm overflow-hidden">
      <div className="flex border-b border-surface-200 bg-surface-100">
        <div className="w-14 shrink-0" />
        {days.map(date => {
          const total = totalHours(entries.filter(l => l.date === date))
          return (
            <div key={date} className="flex-1 min-w-0 flex items-center justify-between gap-1 px-2 py-2 border-l border-surface-200">
              <div className="min-w-0">
                <p className={clsx('text-xs font-semibold truncate', date === today ? 'text-brand-700' : 'text-surface-900')}>{dayLabel(date, { weekday: 'short', day: 'numeric', month: 'short' })}</p>
                <p className="text-2xs text-surface-500 font-mono">{total ? `${total}h` : 'No time'}</p>
              </div>
              {onSlot && date <= today && (
                <button type="button" onClick={() => onSlot({ date })} aria-label={`Log time on ${dayLabel(date, { weekday: 'long', day: 'numeric', month: 'long' })}`} title="Log time on this day" className="w-7 h-7 shrink-0 flex items-center justify-center rounded-md text-surface-500 hover:bg-surface-0 hover:text-brand-700">
                  <Plus size={14} />
                </button>
              )}
            </div>
          )
        })}
      </div>

      <div className="flex pt-2">
        <div className="w-14 shrink-0 relative" style={{ height: y(to) }}>
          {hours.map(h => <span key={h} className="absolute right-2 -translate-y-1/2 text-2xs font-mono text-surface-400" style={{ top: y(h) }}>{toTime(h)}</span>)}
        </div>
        {days.map(date => {
          const open = !!onSlot && date <= today
          const placed = layoutLanes(shown.filter(l => l.date === date))
          const sel = drag?.date === date ? drag : null
          return (
            <div
              key={date}
              data-day={date}
              className={clsx('relative flex-1 min-w-0 border-l border-surface-200 select-none', open && 'cursor-crosshair', date > today && 'bg-surface-50')}
              style={{ height: y(to) }}
              onPointerDown={e => {
                pointer.current = e.pointerType
                if (!open || e.pointerType !== 'mouse' || e.button !== 0 || e.target !== e.currentTarget) return
                e.currentTarget.setPointerCapture(e.pointerId)
                const m = minuteAt(e)
                setDrag({ date, a: m, b: m })
              }}
              onPointerMove={e => { if (sel) { const m = minuteAt(e); setDrag(d => d && { ...d, b: m }) } }}
              onPointerUp={() => { if (sel) { setDrag(null); addSlot(date, sel.a, sel.b) } }}
              onPointerCancel={() => setDrag(null)}
              // touch screens keep scrolling by drag, so a tap adds a one-hour slot
              onClick={e => { if (open && pointer.current !== 'mouse' && e.target === e.currentTarget) { const m = minuteAt(e); addSlot(date, m, m) } }}
            >
              {hours.map(h => <div key={h} className="absolute inset-x-0 border-t border-surface-200 pointer-events-none" style={{ top: y(h) }} />)}
              {sel && (
                <div className="absolute inset-x-1 rounded-md border border-brand-600 bg-brand-100/70 pointer-events-none px-1.5 py-1 text-2xs font-mono font-semibold text-brand-800" style={{ top: y(Math.min(sel.a, sel.b)), height: y((sel.a === sel.b ? sel.a + 60 : Math.max(sel.a, sel.b) + STEP)) - y(Math.min(sel.a, sel.b)) }}>
                  {toTime(Math.min(sel.a, sel.b))}–{toTime(sel.a === sel.b ? sel.a + 60 : Math.max(sel.a, sel.b) + STEP)}
                </div>
              )}
              {placed.map(({ log, lane, lanes }) => {
                const job = tasks.find(t => t.id === log.taskId)
                const project = projects.find(p => p.id === log.projectId)
                const color = projectColor(projects, log.projectId)
                const height = y(toMin(log.end)) - y(toMin(log.start)) - 2
                const width = `calc((100% - ${GUTTER + 2}px) / ${lanes})`
                return (
                  <div key={log.id} className="absolute group" style={{ top: y(toMin(log.start)) + 1, height, left: `calc(2px + ${width} * ${lane})`, width }}>
                    <button
                      type="button"
                      data-entry={log.id}
                      onClick={() => onEntry(log)}
                      title={`${job?.title || 'Deleted job'}\n${project?.name || ''}\n${slotLabel(log)} · ${log.hours}h`}
                      aria-label={`${job?.title || 'Deleted job'}, ${dayLabel(log.date, { day: 'numeric', month: 'long' })}, ${log.start} to ${log.end}`}
                      className="w-full h-full overflow-hidden rounded-md border px-1.5 py-0.5 flex flex-col items-start justify-start text-left hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                      style={{ borderColor: color, background: `color-mix(in srgb, ${color} 12%, white)`, marginRight: 2 }}
                    >
                      <span className={clsx('text-2xs font-semibold leading-tight text-surface-900 break-words', height < 48 ? 'line-clamp-1' : 'line-clamp-2')}>
                        {isClosed(project) && <Lock size={9} className="inline mr-1 -mt-px" />}{job?.title || 'Deleted job'}
                      </span>
                      {/* side-by-side slots in a week are narrow, so start and end go on their own lines */}
                      {lanes > 1 && days.length > 1
                        ? height >= 48 && <span className="text-2xs font-mono leading-tight text-surface-600">{log.start}<br />{log.end}</span>
                        : height >= 34 && <span className="text-2xs font-mono text-surface-600 truncate max-w-full">{slotLabel(log)}</span>}
                      {height >= 74 && (lanes === 1 || days.length === 1) && <span className="text-2xs text-surface-500 truncate max-w-full">{project?.name}</span>}
                    </button>
                    {open && (
                      <button type="button" onClick={() => onSlot({ date, start: log.start, end: log.end })} aria-label={`Add a parallel job from ${log.start} to ${log.end}`} title="Add a parallel job in this slot"
                        className="absolute bottom-0.5 right-1 w-5 h-5 flex items-center justify-center rounded-sm border border-surface-300 bg-surface-0 text-brand-700 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 max-md:opacity-100">
                        <Plus size={12} />
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          )
        })}
      </div>
    </div>
  )
}
