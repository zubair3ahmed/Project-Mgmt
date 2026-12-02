import { useEffect, useState } from 'react'
import Modal from './Modal'
import { Button, Input } from './FormField'
import useStore from '../store/useStore'
import useToast from '../store/useToast'
import { DEPARTMENTS } from '../lib/departments'
import { currencyOf, fullMoney } from '../lib/money'

// Finance only: the cost and revenue of one milestone for each department.
export default function DepartmentFiguresModal({ milestoneId, onClose }) {
  const milestone = useStore(s => s.milestones.find(m => m.id === milestoneId))
  const project = useStore(s => s.projects.find(p => p.id === milestone?.projectId))
  const [form, setForm] = useState({})
  const [error, setError] = useState('')

  useEffect(() => {
    if (!milestoneId) return
    setError('')
    const split = useStore.getState().milestones.find(m => m.id === milestoneId)?.split || {}
    setForm(Object.fromEntries(DEPARTMENTS.map(d => [d, { cost: split[d]?.cost ? String(split[d].cost) : '', revenue: split[d]?.revenue ? String(split[d].revenue) : '' }])))
  }, [milestoneId])

  if (!milestone || !project || !form.RCC) return null
  const code = currencyOf(project)
  const total = key => DEPARTMENTS.reduce((n, d) => n + (Number(form[d][key]) || 0), 0)
  const revenue = total('revenue')
  const differs = milestone.paymentAmount > 0 && revenue > 0 && Math.round(revenue) !== Math.round(milestone.paymentAmount)
  const set = (d, key, v) => { setError(''); setForm(f => ({ ...f, [d]: { ...f[d], [key]: v } })) }

  function submit(e) {
    e.preventDefault()
    if (DEPARTMENTS.some(d => Number(form[d].cost) < 0 || Number(form[d].revenue) < 0)) { setError('Amounts cannot be negative.'); return }
    const before = milestone.split
    const split = Object.fromEntries(DEPARTMENTS.map(d => [d, { cost: Number(form[d].cost) || 0, revenue: Number(form[d].revenue) || 0 }]))
    useStore.getState().updateMilestone(milestone.id, { split })
    useToast.getState().show({ title: 'Department figures saved', detail: milestone.name, actions: [{ label: 'Undo', onClick: () => useStore.getState().updateMilestone(milestone.id, { split: before }) }] })
    onClose()
  }

  return (
    <Modal open onClose={onClose} title="Department cost and revenue">
      <form onSubmit={submit} noValidate className="space-y-4">
        <div className="rounded-lg border border-surface-300 bg-surface-50 p-3 text-sm">
          <p className="font-semibold text-surface-900">{milestone.name}</p>
          <p className="text-surface-600">{project.name} · milestone amount {fullMoney(milestone.paymentAmount, code)} · figures in {code}</p>
        </div>
        <div className="grid grid-cols-[5.5rem_1fr_1fr] items-center gap-x-3 gap-y-2">
          <span />
          <span className="text-xs font-semibold text-surface-600">Cost</span>
          <span className="text-xs font-semibold text-surface-600">Revenue</span>
          {DEPARTMENTS.map(d => (
            <div key={d} className="contents">
              <span className="text-sm font-medium text-surface-800">{d}</span>
              <Input type="number" min="0" aria-label={`${d} cost`} value={form[d].cost} onChange={e => set(d, 'cost', e.target.value)} placeholder="e.g. 100000" />
              <Input type="number" min="0" aria-label={`${d} revenue`} value={form[d].revenue} onChange={e => set(d, 'revenue', e.target.value)} placeholder="e.g. 160000" />
            </div>
          ))}
          <span className="text-sm font-semibold text-surface-900">Total</span>
          <span className="text-sm font-mono font-semibold text-surface-900" aria-live="polite">{fullMoney(total('cost'), code)}</span>
          <span className="text-sm font-mono font-semibold text-surface-900" aria-live="polite">{fullMoney(revenue, code)}</span>
        </div>
        {differs && <p className="text-xs text-warning-dark" role="status">Department revenue adds up to {fullMoney(revenue, code)}, but the milestone amount is {fullMoney(milestone.paymentAmount, code)}. You can still save.</p>}
        {error && <p className="text-xs text-danger" role="alert">{error}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit">Save figures</Button>
        </div>
      </form>
    </Modal>
  )
}
