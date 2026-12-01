import { useEffect, useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import clsx from 'clsx'
import Modal from './Modal'
import { FormField, Input, Button } from './FormField'
import TimeField from './TimeField'
import useStore from '../store/useStore'
import useToast from '../store/useToast'
import { useAccess } from '../lib/access'
import { addDays, todayISO, toMin, toTime, slotConflicts, slotLabel, dayLabel } from '../lib/timeSlots'
import { formatMinutes } from '../lib/calls'

const AGO = [[0, 'Just now'], [15, '15 min ago'], [30, '30 min ago'], [60, '1 hour ago']]
const LENGTHS = [5, 10, 15, 30, 45, 60]
const nowMinutes = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes() }

function Choice({ active, onClick, children }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick}
      className={clsx('h-9 px-3.5 rounded-full border text-sm font-medium whitespace-nowrap transition-colors', active ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-surface-300 bg-surface-0 text-surface-700 hover:bg-surface-50')}>
      {children}
    </button>
  )
}

// A call taken away from the desk, added afterwards. Two taps are enough: when it ended and how long it
// lasted. The start time is worked out, so no one has to scroll a list of times.
export default function MissedCallModal({ open, onClose }) {
  const { staffId } = useAccess()
  const [day, setDay] = useState('today')       // today | yesterday | other
  const [date, setDate] = useState(todayISO())
  const [ago, setAgo] = useState(0)             // minutes since it ended, or 'time' to type the end time
  const [endAt, setEndAt] = useState('')        // typed end time, for any day but today's quick choices
  const [minutes, setMinutes] = useState(15)
  const [error, setError] = useState('')

  useEffect(() => { if (open) { setDay('today'); setDate(todayISO()); setAgo(0); setEndAt(''); setMinutes(15); setError('') } }, [open])

  const today = day === 'today'
  const typed = !today || ago === 'time'
  const endMin = typed ? (endAt ? toMin(endAt) : null) : nowMinutes() - ago
  const startMin = endMin == null ? null : endMin - minutes
  const chosenDate = day === 'today' ? todayISO() : day === 'yesterday' ? addDays(todayISO(), -1) : date
  const crossesMidnight = startMin != null && startMin < 0 || (endMin != null && endMin < 0)
  const range = endMin != null && !crossesMidnight ? `${toTime(startMin)}–${toTime(endMin)}` : null
  const set = fn => (...a) => { setError(''); fn(...a) }
  const step = n => set(() => setMinutes(m => Math.min(240, Math.max(1, m + n))))()

  function submit(e) {
    e.preventDefault()
    if (endMin == null) { setError('Add the time the call ended.'); return }
    if (crossesMidnight) { setError(today ? 'That call started before midnight. Choose Yesterday and add its end time.' : 'The call would start before midnight. Shorten it, or end it later in the day.'); return }
    if (chosenDate > todayISO() || (chosenDate === todayISO() && endMin > nowMinutes())) { setError('A call can only be added after it has ended.'); return }
    const call = { type: 'call', mode: 'away', staffId, date: chosenDate, start: toTime(startMin), end: toTime(endMin), hours: minutes / 60 }
    const clash = slotConflicts(call, useStore.getState().timeLogs)
    if (clash.length) { setError(`That overlaps a call you already logged (${slotLabel(clash[0])}).`); return }
    useStore.getState().addTimeLog(call)
    const added = useStore.getState().timeLogs.at(-1)
    useToast.getState().show({ title: 'Call added', detail: `${formatMinutes(minutes)} · ${call.start}–${call.end}${chosenDate === todayISO() ? '' : ` · ${dayLabel(chosenDate, { day: 'numeric', month: 'short' })}`}`, actions: [{ label: 'Undo', onClick: () => useStore.getState().deleteTimeLog(added.id) }] })
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} title="Add a call from away">
      <form onSubmit={submit} noValidate className="space-y-5">
        <FormField label="Which day?" group>
          <div className="flex flex-wrap items-center gap-2">
            <Choice active={day === 'today'} onClick={set(() => { setDay('today'); setAgo(0) })}>Today</Choice>
            <Choice active={day === 'yesterday'} onClick={set(() => setDay('yesterday'))}>Yesterday</Choice>
            <Choice active={day === 'other'} onClick={set(() => setDay('other'))}>Another day</Choice>
            {day === 'other' && <Input type="date" aria-label="Date of the call" max={todayISO()} value={date} onChange={e => set(setDate)(e.target.value)} className="h-9 w-40" />}
          </div>
        </FormField>

        <FormField label="When did it end?" group>
          <div className="flex flex-wrap items-center gap-2">
            {today && AGO.map(([n, label]) => <Choice key={n} active={ago === n} onClick={set(() => setAgo(n))}>{label}</Choice>)}
            {today && <Choice active={ago === 'time'} onClick={set(() => setAgo('time'))}>At a time</Choice>}
            {typed && <div className="w-40"><TimeField aria-label="Time the call ended" value={endAt} onChange={set(setEndAt)} className="h-9" autoFocus={!today} /></div>}
          </div>
        </FormField>

        <FormField label="How long was it?" group>
          <div className="flex flex-wrap items-center gap-2">
            {LENGTHS.map(n => <Choice key={n} active={minutes === n} onClick={set(() => setMinutes(n))}>{n < 60 ? `${n} min` : '1 hour'}</Choice>)}
            <span className="inline-flex items-center rounded-full border border-surface-300 bg-surface-0" role="group" aria-label="Adjust the length">
              <button type="button" onClick={() => step(-1)} aria-label="One minute shorter" className="w-9 h-9 flex items-center justify-center rounded-l-full text-surface-600 hover:bg-surface-50"><Minus size={14} /></button>
              <output aria-live="polite" className="min-w-14 text-center text-sm font-mono font-semibold text-surface-900">{formatMinutes(minutes)}</output>
              <button type="button" onClick={() => step(1)} aria-label="One minute longer" className="w-9 h-9 flex items-center justify-center rounded-r-full text-surface-600 hover:bg-surface-50"><Plus size={14} /></button>
            </span>
          </div>
        </FormField>

        <div className="rounded-lg border border-surface-300 bg-surface-50 px-4 py-3" aria-live="polite">
          {range
            ? <p className="text-sm text-surface-700"><span className="font-mono font-semibold text-surface-900">{range}</span> · {formatMinutes(minutes)} · {day === 'today' ? 'today' : dayLabel(chosenDate, { weekday: 'short', day: 'numeric', month: 'short' })}</p>
            : <p className="text-sm text-surface-500">{typed ? 'Add the time it ended to see the call.' : 'Pick the day, when it ended and how long it was.'}</p>}
        </div>
        {error && <p className="text-xs text-danger" role="alert">{error}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit">Add call</Button>
        </div>
      </form>
    </Modal>
  )
}
