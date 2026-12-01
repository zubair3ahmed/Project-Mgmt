// Calls are time entries of their own: no project, no job, no note. They are tracked apart from job
// time slots, so a call that interrupts a job does not count as a double booking.
import { toTime } from './timeSlots'

export const CALL_MODES = { desk: 'At desk', away: 'Away from desk' }
export const isCall = log => log.type === 'call'
export const jobLogs = logs => logs.filter(l => !isCall(l))
export const callLogs = logs => logs.filter(isCall)
export const callMinutes = logs => Math.round(callLogs(logs).reduce((n, l) => n + l.hours * 60, 0))

export function formatMinutes(minutes) {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`
}

// the entry saved when a call timer is ended; calls shorter than a minute count as one minute
export function timedCall(staffId, startedAt, endedAt = Date.now()) {
  const from = new Date(startedAt)
  const minutes = Math.max(1, Math.round((endedAt - from.getTime()) / 60000))
  const startMin = from.getHours() * 60 + from.getMinutes()
  const date = `${from.getFullYear()}-${String(from.getMonth() + 1).padStart(2, '0')}-${String(from.getDate()).padStart(2, '0')}`
  return { type: 'call', mode: 'desk', staffId, date, start: toTime(startMin), end: toTime((startMin + minutes) % 1440), hours: minutes / 60 }
}
