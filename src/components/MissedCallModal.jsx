import { useEffect, useState } from 'react'
import Modal from './Modal'
import { FormField, Input, Button } from './FormField'
import useStore from '../store/useStore'
import useToast from '../store/useToast'
import { useAccess } from '../lib/access'
import { todayISO, toMin, slotConflicts, slotLabel } from '../lib/timeSlots'
import { formatMinutes } from '../lib/calls'

// A call taken away from the desk, added afterwards: when it was and how long. Nothing else.
export default function MissedCallModal({ open, onClose }) {
  const { staffId } = useAccess()
  const [form, setForm] = useState({ date: todayISO(), start: '', end: '' })
  const [error, setError] = useState('')
  useEffect(() => { if (open) { setForm({ date: todayISO(), start: '', end: '' }); setError('') } }, [open])
  const set = patch => { setError(''); setForm(f => ({ ...f, ...patch })) }
  const minutes = form.start && form.end ? toMin(form.end) - toMin(form.start) : 0

  function submit(e) {
    e.preventDefault()
    if (!form.date || !form.start || !form.end) { setError('Add the date, start time and end time.'); return }
    if (minutes <= 0) { setError('The end time must be after the start time.'); return }
    const now = new Date()
    if (form.date > todayISO() || (form.date === todayISO() && toMin(form.end) > now.getHours() * 60 + now.getMinutes())) { setError('A call can only be added after it has ended.'); return }
    const call = { type: 'call', mode: 'away', staffId, ...form, hours: minutes / 60 }
    const clash = slotConflicts(call, useStore.getState().timeLogs)
    if (clash.length) { setError(`You already logged a call from ${slotLabel(clash[0])}.`); return }
    useStore.getState().addTimeLog(call)
    const added = useStore.getState().timeLogs.at(-1)
    useToast.getState().show({ title: 'Call added', detail: `${formatMinutes(minutes)} · ${form.start}–${form.end}`, actions: [{ label: 'Undo', onClick: () => useStore.getState().deleteTimeLog(added.id) }] })
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} title="Add a call from away">
      <form onSubmit={submit} noValidate className="space-y-4">
        <FormField label="Date" required><Input type="date" max={todayISO()} value={form.date} onChange={e => set({ date: e.target.value })} /></FormField>
        <div className="grid grid-cols-2 gap-4">
          <FormField label="Call started" required><Input type="time" value={form.start} onChange={e => set({ start: e.target.value })} /></FormField>
          <FormField label="Call ended" required><Input type="time" value={form.end} onChange={e => set({ end: e.target.value })} /></FormField>
        </div>
        <p className="text-xs text-surface-500" aria-live="polite">{minutes > 0 ? <>Duration <b className="font-mono text-surface-800">{formatMinutes(minutes)}</b></> : 'No other details are needed.'}</p>
        {error && <p className="text-xs text-danger" role="alert">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit">Add call</Button>
        </div>
      </form>
    </Modal>
  )
}
