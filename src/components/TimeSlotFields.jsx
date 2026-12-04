import { AlertCircle } from 'lucide-react'
import { FormField, Input, Select } from './FormField'
import useStore from '../store/useStore'
import { TIME_OPTIONS, toMin, toTime, slotHours, todayISO, round, LAST, bookedMessage } from '../lib/timeSlots'

// Date, From and To for one time slot, with the hours worked out and an error when the time is already booked.
export default function TimeSlotFields({ value, onChange, conflicts = [] }) {
  const tasks = useStore(s => s.tasks)
  const hours = value.start && value.end && toMin(value.end) > toMin(value.start) ? round(slotHours(value.start, value.end)) : 0

  function setStart(start) {
    // keep a sensible end time: one hour after the new start when the old one no longer fits
    const end = value.end && toMin(value.end) > toMin(start) ? value.end : toTime(Math.min(toMin(start) + 60, LAST))
    onChange({ start, end })
  }

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 sm:grid-cols-[1.4fr_1fr_1fr] gap-4">
        <div className="max-sm:col-span-2">
          <FormField label="Date" required><Input type="date" max={todayISO()} value={value.date} onChange={e => onChange({ date: e.target.value })} /></FormField>
        </div>
        <FormField label="From" required>
          <Select value={value.start} onChange={e => setStart(e.target.value)}>
            <option value="">Start time</option>
            {TIME_OPTIONS.slice(0, -1).map(t => <option key={t} value={t}>{t}</option>)}
          </Select>
        </FormField>
        <FormField label="To" required>
          <Select value={value.end} onChange={e => onChange({ end: e.target.value })}>
            <option value="">End time</option>
            {TIME_OPTIONS.filter(t => !value.start || toMin(t) > toMin(value.start)).map(t => <option key={t} value={t}>{t}</option>)}
          </Select>
        </FormField>
      </div>
      <p className="text-xs text-surface-500" aria-live="polite">{hours ? <>Duration <b className="font-mono text-surface-800">{hours}h</b></> : 'Pick a start and end time.'}</p>
      {conflicts.length > 0 && (
        <div role="alert" className="flex items-start gap-2 rounded-md border border-danger-border bg-danger-light px-3 py-2 text-xs text-surface-800">
          <AlertCircle size={14} className="shrink-0 mt-px text-danger" />
          <p><b className="text-danger">Time slot already booked.</b> {bookedMessage(conflicts, tasks)}</p>
        </div>
      )}
    </div>
  )
}
