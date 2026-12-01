import { useEffect, useState } from 'react'
import Modal from './Modal'
import { FormField, Input, Select, Button } from './FormField'
import useStore from '../store/useStore'
import useToast from '../store/useToast'

const EMPTY = { name: '', projectId: '', weightage: '', dueDate: '' }

// Name, project, share of the project and due date. Amounts are finance's job.
export default function MilestoneFormModal({ open, milestone, projectId, projects, onClose }) {
  const milestones = useStore(s => s.milestones)
  const [form, setForm] = useState(EMPTY)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setError('')
    setForm(milestone ? { name: milestone.name, projectId: milestone.projectId, weightage: String(milestone.weightage), dueDate: milestone.dueDate } : { ...EMPTY, projectId: projectId || '' })
  }, [open, milestone, projectId])

  const others = milestones.filter(m => m.projectId === form.projectId && m.id !== milestone?.id).reduce((n, m) => n + m.weightage, 0)
  const left = Math.max(0, 100 - others)
  const set = patch => { setError(''); setForm(f => ({ ...f, ...patch })) }

  function submit(e) {
    e.preventDefault()
    const weightage = Number(form.weightage)
    if (!form.name.trim() || !form.projectId || !form.dueDate) { setError('Add the name, project and due date.'); return }
    if (!(weightage >= 1)) { setError('Weightage must be at least 1%.'); return }
    if (weightage > left) { setError(`Only ${left}% of this project is left. Lower this weightage, or lower another milestone first.`); return }
    const data = { name: form.name.trim(), projectId: form.projectId, weightage, dueDate: form.dueDate }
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
        <div className="grid grid-cols-2 gap-4">
          <FormField label="Weightage (%)" required hint={form.projectId ? `Share of the project. ${left}% left.` : 'Share of the project, 1 to 100'}>
            <Input type="number" min="1" max="100" value={form.weightage} onChange={e => set({ weightage: e.target.value })} placeholder="e.g. 25" />
          </FormField>
          <FormField label="Due date" required>
            <Input type="date" value={form.dueDate} onChange={e => set({ dueDate: e.target.value })} />
          </FormField>
        </div>
        {error && <p className="text-xs text-danger" role="alert">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit">{milestone ? 'Save Changes' : 'Add Milestone'}</Button>
        </div>
      </form>
    </Modal>
  )
}
