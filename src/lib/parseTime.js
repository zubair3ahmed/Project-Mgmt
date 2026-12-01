// Reads a time the way people type it: 9, 930, 09:30, 9.30, 9:30 pm, 930pm, 2130. Returns "HH:MM" (24 hour) or null.
export function parseTime(text) {
  const t = String(text || '').trim().toLowerCase().replace(/\./g, ':').replace(/\s+/g, '')
  const m = t.match(/^(\d{1,2})(?::?(\d{2}))?(a|p|am|pm)?$/)
  if (!m) return null
  let hours = Number(m[1])
  const minutes = m[2] === undefined ? 0 : Number(m[2])
  const half = m[3]?.[0]
  if (minutes > 59) return null
  if (half) {
    if (hours < 1 || hours > 12) return null
    hours = (hours % 12) + (half === 'p' ? 12 : 0)
  } else if (hours > 23) return null
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}
