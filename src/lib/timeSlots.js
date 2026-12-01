// Hours are logged as time slots: a date with a start and an end, in half-hour steps.
// One person can book only one job in any time slot. Slots may touch (17:00–19:00, then 19:00–20:00)
// but never overlap, whether they are for different jobs or the same one.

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

// The same person's entries that already hold part of this slot.
export function slotConflicts(slot, logs, entryId) {
  if (!slot.start || !slot.end || toMin(slot.end) <= toMin(slot.start)) return []
  const call = slot.type === 'call'
  return logs.filter(l => l.id !== entryId && l.staffId === slot.staffId && (l.type === 'call') === call && overlaps(l, slot))
}

export const bookedMessage = (conflicts, tasks) =>
  `${conflicts.map(l => `“${tasks.find(t => t.id === l.taskId)?.title || 'Another job'}” is booked ${slotLabel(l)}`).join(', ')}. Only one job can be booked in a time slot.`

// Returns why a slot cannot be saved, plus any entries that already hold that time.
export function checkSlot(form, logs, entryId) {
  const ready = form.date && form.start && form.end
  const conflicts = ready ? slotConflicts(form, logs, entryId) : []
  let error = ''
  if (!ready) error = 'Enter the date, start time and end time.'
  else if (form.date > todayISO()) error = 'Hours cannot be logged for a future date.'
  else if (toMin(form.end) <= toMin(form.start)) error = 'The end time must be after the start time.'
  else if (slotHours(form.start, form.end) > MAX_HOURS) error = `A single entry can be at most ${MAX_HOURS} hours.`
  else if (conflicts.length) error = 'This time slot is already booked.'
  return { error, conflicts }
}

export const PROJECT_COLORS = ['#1570ef', '#0e9384', '#dc6803', '#7a5af8', '#d92d20', '#475467']
export const projectColor = (projects, id) => PROJECT_COLORS[Math.max(0, projects.findIndex(p => p.id === id)) % PROJECT_COLORS.length]
