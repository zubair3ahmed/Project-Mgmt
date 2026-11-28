// Hours are logged as time slots: a date with a start and an end, in half-hour steps.
// Slots may overlap, because people run jobs in parallel. Each job counts its own hours;
// "clock time" is the time actually covered, with overlaps counted once.

export const STEP = 30
export const FIRST = 6 * 60
export const LAST = 23 * 60 + 30
export const MAX_HOURS = 12

export const toMin = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + m }
export const toTime = min => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
export const slotHours = (start, end) => (toMin(end) - toMin(start)) / 60
export const slotLabel = log => (log.start && log.end ? `${log.start}–${log.end}` : 'No time set')
export const round = n => Math.round(n * 10) / 10

export const TIME_OPTIONS = Array.from({ length: (LAST - FIRST) / STEP + 1 }, (_, i) => toTime(FIRST + i * STEP))

// dates are handled in local time; toISOString would give yesterday's date early in the morning in India
export const isoDate = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const parseDate = s => new Date(s + 'T00:00:00')
export const todayISO = () => isoDate(new Date())
export const addDays = (s, n) => { const d = parseDate(s); d.setDate(d.getDate() + n); return isoDate(d) }
export const weekStart = s => addDays(s, -((parseDate(s).getDay() + 6) % 7))
export const weekOf = s => Array.from({ length: 7 }, (_, i) => addDays(weekStart(s), i))
export const dayLabel = (d, opts) => parseDate(d).toLocaleDateString('en-IN', opts)

export const overlaps = (a, b) => a.date === b.date && !!a.start && !!b.start && toMin(a.start) < toMin(b.end) && toMin(b.start) < toMin(a.end)

export const totalHours = logs => round(logs.reduce((n, l) => n + l.hours, 0))

export function clockHours(logs) {
  const days = new Map()
  let loose = 0
  logs.forEach(l => {
    if (!l.start) { loose += l.hours; return }
    if (!days.has(l.date + l.staffId)) days.set(l.date + l.staffId, [])
    days.get(l.date + l.staffId).push([toMin(l.start), toMin(l.end)])
  })
  let minutes = 0
  days.forEach(slots => {
    let until = -1
    slots.sort((a, b) => a[0] - b[0]).forEach(([s, e]) => {
      if (e <= until) return
      minutes += e - Math.max(s, until)
      until = e
    })
  })
  return round(minutes / 60 + loose)
}

// Places one day's entries into side-by-side lanes so that parallel jobs never cover each other.
export function layoutLanes(entries) {
  const sorted = entries.filter(l => l.start).sort((a, b) => toMin(a.start) - toMin(b.start) || toMin(b.end) - toMin(a.end))
  const placed = []
  let group = []
  let groupEnd = -1
  const close = () => {
    const ends = []
    const items = group.map(log => {
      let lane = ends.findIndex(end => end <= toMin(log.start))
      if (lane < 0) lane = ends.length
      ends[lane] = toMin(log.end)
      return { log, lane }
    })
    items.forEach(i => placed.push({ ...i, lanes: ends.length }))
    group = []
  }
  sorted.forEach(log => {
    if (group.length && toMin(log.start) >= groupEnd) close()
    group.push(log)
    groupEnd = group.length === 1 ? toMin(log.end) : Math.max(groupEnd, toMin(log.end))
  })
  if (group.length) close()
  return placed
}

// Returns why a slot cannot be saved, plus the entries it will run in parallel with.
export function checkSlot(form, logs, entryId) {
  const others = logs.filter(l => l.id !== entryId && l.staffId === form.staffId)
  const ready = form.date && form.start && form.end
  const parallel = ready && toMin(form.end) > toMin(form.start) ? others.filter(l => overlaps(l, form)) : []
  let error = ''
  if (!ready) error = 'Enter the date, start time and end time.'
  else if (form.date > todayISO()) error = 'Hours cannot be logged for a future date.'
  else if (toMin(form.end) <= toMin(form.start)) error = 'The end time must be after the start time.'
  else if (slotHours(form.start, form.end) > MAX_HOURS) error = `A single entry can be at most ${MAX_HOURS} hours.`
  else if (parallel.some(l => l.taskId === form.taskId)) error = 'This job already has hours in part of this slot. Edit that entry, or pick another job to run in parallel.'
  return { error, parallel }
}

export const PROJECT_COLORS = ['#1570ef', '#0e9384', '#dc6803', '#7a5af8', '#d92d20', '#475467']
export const projectColor = (projects, id) => PROJECT_COLORS[Math.max(0, projects.findIndex(p => p.id === id)) % PROJECT_COLORS.length]
