import { useEffect, useState } from 'react'
import Modal from './Modal'
import { FormField, Input, Select, Button } from './FormField'
import useStore from '../store/useStore'
import useToast from '../store/useToast'

const EMPTY = { name: '', projectId: '', dueDate: '' }

// Name, project and due date. How much each milestone is worth is finance's job, so there is no percentage or amount here.
export default function MilestoneFormModal({ open, milestone, projectId, projects, onClose }) {
    const [form, setForm] = useState(EMPTY)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setError('')
    setForm(milestone ? { name: milestone.name, projectId: milestone.projectId, dueDate: milestone.dueDate } : { ...EMPTY, projectId: projectId || '' })
  }, [open, milestone, projectId])

  const set = patch => { setError(''); setForm(f => ({ ...f, ...patch })) }

  function submit(e) {
    e.preventDefault()
    if (!form.name.trim() || !form.projectId || !form.dueDate) { setError('Add the name, project and due date.'); return }
    const data = { name: form.name.trim(), projectId: form.projectId, dueDate: form.dueDate }
    if (milestone) useStore.getState().updateMilestone(milestone.id, data)
    else useStore.getState().addMilestone(data)
    useToast.getState().show({ title: milestone ? 'Milestone saved' : 'Milestone added', detail: data.name })
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} title={milestone ? 'Edit Milestone' : 'Add Milestone'}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <FormField label="Milestone name" required hint="A stage of the project">
          <Input value={form.name} onChange={e => set({ name: e.target.value })} placeholder="e.g. Foundation design complete" />
        </FormField>
        <FormField label="Project" required>
          <Select value={form.projectId} onChange={e => set({ projectId: e.target.value })}>
            <option value="">Select project</option>
            {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
        </FormField>
        <FormField label="Due date" required>
          <Input type="date" value={form.dueDate} onChange={e => set({ dueDate: e.target.value })} />
        </FormField>
        {error && <p className="text-xs text-danger" role="alert">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit">{milestone ? 'Save Changes' : 'Add Milestone'}</Button>
        </div>
      </form>
    </Modal>
  )
}
