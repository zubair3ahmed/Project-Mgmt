import { useEffect, useRef, useState } from 'react'
import { Clock, Pencil, Plus, Trash2 } from 'lucide-react'
import Avatar from './Avatar'
import TimeSlotFields from './TimeSlotFields'
import { FormField, Input, Select, Button } from './FormField'
import useStore from '../store/useStore'
import useToast from '../store/useToast'
import { useAccess } from '../lib/access'
import { checkSlot, slotHours, slotLabel, todayISO, dayLabel, totalHours, toMin } from '../lib/timeSlots'
import { deleteTimeLogWithConfirm } from '../lib/deleteTimeLog'
import { notifyBooked } from '../lib/notifyBooked'

// The job's own work log: every time slot spent on it, with a form to add one without leaving the job.
export default function WorkLog({ task, canLog, readOnly, openSignal }) {
  const timeLogs = useStore(s => s.timeLogs)
  const staff = useStore(s => s.staff)
  const { isAdmin, staffId } = useAccess()
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')
  const ref = useRef(null)

  const entries = timeLogs.filter(l => l.taskId === task.id).sort((a, b) => b.date.localeCompare(a.date) || toMin(b.start || '00:00') - toMin(a.start || '00:00'))
  const listed = totalHours(entries)
  const earlier = Math.max(0, Math.round(((task.loggedHours || 0) - listed) * 10) / 10)

  const blank = () => ({ id: null, staffId: isAdmin ? task.assigneeId || '' : staffId, date: todayISO(), start: '', end: '', description: '' })
  const edit = log => { setError(''); setForm({ id: log.id, staffId: log.staffId, date: log.date, start: log.start || '', end: log.end || '', description: log.description || '' }) }
  const set = patch => { setError(''); setForm(f => ({ ...f, ...patch })) }

  // the "Log hours" button at the top of the job opens this form and brings it into view
  useEffect(() => {
    if (!openSignal || !canLog) return
    setForm(f => f || blank())
    setTimeout(() => ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openSignal])

  const full = form && { ...form, taskId: task.id, projectId: task.projectId }
  const { conflicts } = full ? checkSlot(full, timeLogs, form.id) : { conflicts: [] }

  function submit(e) {
    e.preventDefault()
    if (!form.staffId) { setError('Choose who did the work.'); return }
    const check = checkSlot(full, timeLogs, form.id)
    if (check.conflicts.length) { notifyBooked(check.conflicts); return }
    if (check.error) { setError(check.error); return }
    const { id, ...rest } = full
    const data = { ...rest, hours: slotHours(form.start, form.end) }
    const detail = `${data.hours}h · ${form.start}–${form.end}`
    if (id) {
      useStore.getState().updateTimeLog(id, data)
      useToast.getState().show({ title: 'Time entry saved', detail })
    } else {
      useStore.getState().addTimeLog(data)
      const added = useStore.getState().timeLogs.at(-1)
      useToast.getState().show({ title: `${data.hours}h logged`, detail: `${task.title} · ${form.start}–${form.end}`, actions: [{ label: 'Undo', onClick: () => useStore.getState().deleteTimeLog(added.id) }] })
    }
    setForm(null)
  }

  return (
    <section ref={ref} aria-label="Work log" className="space-y-3 scroll-mt-2">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-surface-900">Work log <span className="font-normal text-surface-500">· <span className="font-mono">{task.loggedHours || 0}h</span> of {task.estimatedHours || 0}h</span></h3>
        {canLog && !form && <Button variant="secondary" size="sm" onClick={() => { setError(''); setForm(blank()) }}><Plus size={12} /> Add time</Button>}
      </div>

      {form && (
        <form onSubmit={submit} noValidate className="space-y-4 rounded-lg border border-surface-300 bg-surface-50 p-4">
          {isAdmin && (
            <FormField label="Staff member" required>
              <Select value={form.staffId} onChange={e => set({ staffId: e.target.value })}>
                <option value="">Select staff member</option>
                {staff.filter(s => s.status === 'active').map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Select>
            </FormField>
          )}
          <TimeSlotFields value={form} onChange={set} conflicts={conflicts} />
          <FormField label="What did you work on?" optional><Input value={form.description} onChange={e => set({ description: e.target.value })} placeholder="e.g. Slab reinforcement detailing" /></FormField>
          {error && <p className="text-xs text-danger" role="alert">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={() => setForm(null)}>Cancel</Button>
            <Button type="submit" size="sm"><Clock size={12} /> {form.id ? 'Save changes' : 'Log hours'}</Button>
          </div>
        </form>
      )}

      {entries.length > 0 ? (
        <ul className="divide-y divide-surface-200 rounded-lg border border-surface-300">
          {entries.map(log => {
            const member = staff.find(s => s.id === log.staffId)
            const mayChange = !readOnly && !isAdmin && log.staffId === staffId
            return (
              <li key={log.id} className="flex items-center gap-3 px-3 py-2">
                {member && <Avatar name={member.name} size="sm" interactive={false} />}
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-surface-800"><span className="font-medium">{dayLabel(log.date, { day: 'numeric', month: 'short' })}</span> · <span className="font-mono text-xs">{slotLabel(log)}</span></p>
                  <p className="text-xs text-surface-500 truncate">{member?.name}{log.description ? ` · ${log.description}` : ''}</p>
                </div>
                <span className="text-sm font-mono font-semibold text-surface-800 shrink-0">{log.hours}h</span>
                {mayChange && (
                  <div className="flex shrink-0">
                    <button type="button" onClick={() => edit(log)} aria-label="Edit entry" className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-surface-100 text-surface-500"><Pencil size={13} /></button>
                    <button type="button" onClick={() => deleteTimeLogWithConfirm(log)} aria-label="Delete entry" className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-danger-light text-surface-500 hover:text-danger"><Trash2 size={13} /></button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      ) : (
        !form && earlier === 0 && <p className="text-sm text-surface-500">No time logged on this job yet.</p>
      )}
      {earlier > 0 && <p className="text-xs text-surface-500">{earlier}h recorded earlier without time slots.</p>}
    </section>
  )
}
