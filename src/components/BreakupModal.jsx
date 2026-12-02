import { useEffect, useState } from 'react'
import Modal from './Modal'
import { Button, Input } from './FormField'
import useStore from '../store/useStore'
import useToast from '../store/useToast'
import { currencyOf, fullMoney } from '../lib/money'
import { STAGE_TEMPLATE, isBilled } from '../lib/payments'

// Finance only: how the contract is split between a project's milestones. Nobody else sees these numbers.
export default function BreakupModal({ project, onClose }) {
  const all = useStore(s => s.milestones)
  const [values, setValues] = useState({})
  const [error, setError] = useState('')
  const list = project ? all.filter(m => m.projectId === project.id).sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || '')) : []

  useEffect(() => {
    if (!project) return
    setError('')
    setValues(Object.fromEntries(useStore.getState().milestones.filter(m => m.projectId === project.id).map(m => [m.id, m.weightage ? String(m.weightage) : ''])))
  }, [project])

  if (!project) return null
  const code = currencyOf(project)
  const total = list.reduce((n, m) => n + (Number(values[m.id]) || 0), 0)
  const standard = list.length === STAGE_TEMPLATE.length
  const set = (id, v) => { setError(''); setValues(x => ({ ...x, [id]: v })) }
  const amount = m => Math.round(((project.contractValue || 0) * (Number(values[m.id]) || 0)) / 100)

  function submit(e) {
    e.preventDefault()
    if (list.some(m => !(Number(values[m.id]) >= 0) || Number(values[m.id]) > 100)) { setError('Each share is a percentage from 0 to 100.'); return }
    if (total > 100) { setError(`The shares add up to ${+total.toFixed(2)}%. They cannot pass 100%.`); return }
    const before = list.map(m => ({ id: m.id, weightage: m.weightage, paymentAmount: m.paymentAmount }))
    list.filter(m => !isBilled(m)).forEach(m => useStore.getState().updateMilestone(m.id, { weightage: Number(values[m.id]) || 0 }))
    useToast.getState().show({
      title: 'Milestone breakup saved', detail: `${project.name} · ${+total.toFixed(2)}% assigned`,
      actions: [{ label: 'Undo', onClick: () => before.forEach(b => useStore.getState().updateMilestone(b.id, { weightage: b.weightage, paymentAmount: b.paymentAmount })) }],
    })
    onClose()
  }

  return (
    <Modal open onClose={onClose} title="Milestone breakup" wide>
      <form onSubmit={submit} noValidate className="space-y-4">
        <p className="text-sm text-surface-600">{project.name}. Only finance sees this split. Staff and admins can raise an invoice but never see what a milestone is worth.</p>
        {!project.contractValue && <p className="rounded-md border border-warning-border bg-warning-light px-3 py-2 text-xs text-warning-dark">The contract value is not set yet, so amounts show as 0. You can set the shares now and add the value later.</p>}
        {list.length === 0 ? <p className="text-sm text-surface-500">This project has no milestones yet. The team adds them.</p> : (
          <>
            <div className="border border-surface-300 rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead><tr className="bg-surface-100 text-xs text-surface-600"><th className="text-left font-semibold px-4 py-2">Milestone</th><th className="text-left font-semibold px-2 py-2 w-28">Share (%)</th><th className="text-right font-semibold px-4 py-2">Amount</th></tr></thead>
                <tbody>
                  {list.map(m => (
                    <tr key={m.id} className="border-t border-surface-200">
                      <td className="px-4 py-2"><p className="font-medium text-surface-800">{m.name}</p>{isBilled(m) && <p className="text-2xs text-surface-500">Invoiced: cannot change</p>}</td>
                      <td className="px-2 py-2"><Input type="number" min="0" max="100" step="any" aria-label={`Share of ${m.name}`} disabled={isBilled(m)} value={values[m.id] ?? ''} onChange={e => set(m.id, e.target.value)} placeholder="e.g. 25" className="h-9" /></td>
                      <td className="px-4 py-2 text-right font-mono text-surface-700 whitespace-nowrap">{fullMoney(isBilled(m) ? m.paymentAmount : amount(m), code)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2" aria-live="polite">
              <p className={total === 100 ? 'text-sm font-semibold text-success-dark' : total > 100 ? 'text-sm font-semibold text-danger' : 'text-sm text-surface-600'}>Total {+total.toFixed(2)}%{total < 100 ? ` · ${+(100 - total).toFixed(2)}% not assigned yet` : total === 100 ? ' · complete' : ''}</p>
              {standard && <Button type="button" variant="secondary" size="sm" onClick={() => { setError(''); setValues(Object.fromEntries(list.map((m, i) => [m.id, isBilled(m) ? values[m.id] : String(STAGE_TEMPLATE[i][1])]))) }}>Use the standard split (5, 10, 25, 20, 30, 10)</Button>}
            </div>
          </>
        )}
        {error && <p className="text-xs text-danger" role="alert">{error}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          {list.length > 0 && <Button type="submit">Save breakup</Button>}
        </div>
      </form>
    </Modal>
  )
}
