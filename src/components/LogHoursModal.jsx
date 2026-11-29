import { useEffect, useState } from 'react'
import Modal from './Modal'
import TimeSlotFields from './TimeSlotFields'
import { FormField, Select, Textarea, Button } from './FormField'
import useStore from '../store/useStore'
import useToast from '../store/useToast'
import { useAccess, isClosed } from '../lib/access'
import { checkSlot, slotHours, todayISO } from '../lib/timeSlots'
import { deleteTimeLogWithConfirm } from '../lib/deleteTimeLog'
import { notifyBooked } from '../lib/notifyBooked'

const EMPTY = { staffId: '', projectId: '', taskId: '', date: todayISO(), start: '', end: '', description: '' }

// Used from the Time Log calendar and page button, and to edit an entry.
export default function LogHoursModal({ open, preset, onClose }) {
  const tasks = useStore(s => s.tasks)
  const projects = useStore(s => s.projects)
  const staff = useStore(s => s.staff)
  const timeLogs = useStore(s => s.timeLogs)
  const addTimeLog = useStore(s => s.addTimeLog)
  const updateTimeLog = useStore(s => s.updateTimeLog)
  const { isAdmin, staffId, myProjectIds } = useAccess()
  const [form, setForm] = useState(EMPTY)
  const [error, setError] = useState('')
  const entry = preset?.entry

  useEffect(() => {
    if (!open) return
    setError('')
    if (entry) {
      setForm({ staffId: entry.staffId, projectId: entry.projectId, taskId: entry.taskId, date: entry.date, start: entry.start || '', end: entry.end || '', description: entry.description || '' })
      return
    }
    const job = tasks.find(t => t.id === preset?.taskId)
    setForm({ staffId: isAdmin ? preset?.staffId || job?.assigneeId || '' : staffId, projectId: job?.projectId || '', taskId: job?.id || '', date: preset?.date || todayISO(), start: preset?.start || '', end: preset?.end || '', description: '' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, preset])

  // staff log against their own jobs; an admin can log against any job
  const closedIds = new Set(projects.filter(isClosed).map(p => p.id))
  const loggable = tasks.filter(t => (entry || !closedIds.has(t.projectId)) && (isAdmin ? true : t.assigneeId === staffId && myProjectIds.has(t.projectId)))
  const projectOptions = projects.filter(p => loggable.some(t => t.projectId === p.id))
  const jobOptions = loggable.filter(t => t.projectId === form.projectId)
  const { conflicts } = checkSlot(form, timeLogs, entry?.id)

  const set = patch => { setError(''); setForm(f => ({ ...f, ...patch })) }

  function submit(e) {
    e.preventDefault()
    if (!form.staffId || !form.taskId) { setError('Choose a project and job.'); return }
    const check = checkSlot(form, timeLogs, entry?.id)
    if (check.conflicts.length) { notifyBooked(check.conflicts); return }
    if (check.error) { setError(check.error); return }
    const data = { ...form, hours: slotHours(form.start, form.end) }
    const detail = `${data.hours}h · ${form.start}–${form.end}`
    if (entry) {
      updateTimeLog(entry.id, data)
      useToast.getState().show({ title: 'Time entry saved', detail })
    } else {
      addTimeLog(data)
      const added = useStore.getState().timeLogs.at(-1)
      const job = tasks.find(t => t.id === form.taskId)
      useToast.getState().show({
        title: `${data.hours}h logged`, detail: `${job?.title} · ${form.start}–${form.end}`,
        actions: [{ label: 'Undo', onClick: () => useStore.getState().deleteTimeLog(added.id) }],
      })
    }
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} title={entry ? 'Edit time entry' : 'Log hours'}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {isAdmin && (
          <FormField label="Staff member" required>
            <Select value={form.staffId} onChange={e => set({ staffId: e.target.value })}>
              <option value="">Select staff member</option>
              {staff.filter(s => s.status === 'active').map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </FormField>
        )}
        <FormField label="Project" required>
          <Select value={form.projectId} onChange={e => set({ projectId: e.target.value, taskId: '' })}>
            <option value="">Select project</option>
            {projectOptions.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
        </FormField>
        <FormField label="Job" required hint={!form.projectId ? 'Select a project first' : !isAdmin && !jobOptions.length ? 'You have no jobs in this project.' : undefined}>
          <Select value={form.taskId} onChange={e => set({ taskId: e.target.value })} disabled={!form.projectId}>
            <option value="">Select job</option>
            {jobOptions.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}
          </Select>
        </FormField>
        <TimeSlotFields value={form} onChange={set} conflicts={conflicts} />
        <FormField label="What did you work on?" optional><Textarea value={form.description} onChange={e => set({ description: e.target.value })} placeholder="e.g. Slab reinforcement detailing, 3rd floor" /></FormField>
        {error && <p className="text-xs text-danger" role="alert">{error}</p>}
        <div className="flex items-center gap-2 pt-2">
          {entry && <Button type="button" variant="danger" onClick={async () => { if (await deleteTimeLogWithConfirm(entry)) onClose() }}>Delete</Button>}
          <Button type="button" variant="secondary" className="ml-auto" onClick={onClose}>Cancel</Button>
          <Button type="submit">{entry ? 'Save changes' : 'Log hours'}</Button>
        </div>
      </form>
    </Modal>
  )
}
