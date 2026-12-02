import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Pencil, Milestone } from 'lucide-react'
import Header from '../../components/Header'
import Modal from '../../components/Modal'
import EmptyState from '../../components/EmptyState'
import PaymentBadge from '../../components/PaymentBadge'
import InvoiceModal from '../../components/InvoiceModal'
import CommercialsModal from '../../components/CommercialsModal'
import BreakupModal from '../../components/BreakupModal'
import DepartmentFiguresTable from '../../components/DepartmentFiguresTable'
import DepartmentFiguresModal from '../../components/DepartmentFiguresModal'
import clsx from 'clsx'
import { FormField, Input, Select, Button } from '../../components/FormField'
import useStore from '../../store/useStore'
import useToast from '../../store/useToast'
import { formatMoney, fullMoney, currencyOf, toBase } from '../../lib/money'
import { PAYMENT_STATUSES, PAYMENT_LABEL, isBilled } from '../../lib/payments'
import { markPaidWithConfirm, markUnpaidWithConfirm } from '../../lib/markPaid'

// Finance's view of milestones: the money breakup, invoices and payments.
export default function Payments({ projectId }) {
  const allMilestones = useStore(s => s.milestones)
  const projects = useStore(s => s.projects)
  const [which, setWhich] = useState('all')
  const [status, setStatus] = useState('all')
  const [invoiceId, setInvoiceId] = useState(null)
  const [contract, setContract] = useState(null)
  const [breakup, setBreakup] = useState(null)
  const [view, setView] = useState('payments') // 'payments' | 'departments'
  const [figuresId, setFiguresId] = useState(null)
  const [pricing, setPricing] = useState(null)
  const [amount, setAmount] = useState('')

  const only = projectId || (which === 'all' ? null : which)
  const milestones = allMilestones.filter(m => (!only || m.projectId === only) && (status === 'all' || m.paymentStatus === status))
  const shown = projects.filter(p => (!only || p.id === only) && (milestones.some(m => m.projectId === p.id) || (status === 'all' && !!only)))

  function saveAmount(e) {
    e.preventDefault()
    if (!(Number(amount) >= 0) || amount === '') return
    const before = pricing.paymentAmount
    useStore.getState().updateMilestone(pricing.id, { paymentAmount: Number(amount) })
    useToast.getState().show({ title: 'Milestone amount saved', detail: pricing.name, actions: [{ label: 'Undo', onClick: () => useStore.getState().updateMilestone(pricing.id, { paymentAmount: before }) }] })
    setPricing(null)
  }

  const switcher = (
    <div className="inline-flex items-center border border-surface-300 rounded-md overflow-hidden bg-surface-0" role="group" aria-label="Show">
      {[['payments', 'Payments'], ['departments', 'Department cost & revenue']].map(([id, label]) => (
        <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)} className={clsx('h-8 px-3 text-xs font-semibold whitespace-nowrap', view === id ? 'bg-surface-200 text-surface-900' : 'text-surface-500 hover:text-surface-800')}>{label}</button>
      ))}
    </div>
  )

  const body = (
    <>
      {!shown.length && <EmptyState icon={Milestone} title="No milestones to show" description="Milestones appear here once the team adds them to a project." />}
      {shown.map(p => {
        const code = currencyOf(p)
        const list = milestones.filter(m => m.projectId === p.id)
        const all = allMilestones.filter(m => m.projectId === p.id)
        const split = all.reduce((n, m) => n + (m.paymentAmount || 0), 0)
        const shares = all.reduce((n, m) => n + (m.weightage || 0), 0)
        const unshared = all.filter(m => !(m.weightage > 0)).length
        return (
          <section key={p.id} aria-label={p.name}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                {!projectId && <h2 className="text-sm font-semibold text-surface-900"><Link to={`/projects/${p.id}`} className="hover:text-brand-700">{p.name}</Link></h2>}
                <p className="text-xs text-surface-500">Contract {p.contractValue ? fullMoney(p.contractValue, code) : 'not added yet'}{all.length > 0 && (shares !== 100 || unshared > 0) ? <span className="text-warning-dark font-medium"> · {unshared > 0 ? `${unshared === all.length ? 'milestone breakup not set' : `${unshared} milestone${unshared > 1 ? 's' : ''} without a share`}` : `shares add up to ${+shares.toFixed(2)}%, should be 100%`}</span> : p.contractValue && all.length && split !== p.contractValue ? <span className="text-warning-dark font-medium"> · milestone amounts add up to {fullMoney(split, code)}</span> : ''}</p>
              </div>
              <div className="flex gap-2">
                {all.length > 0 && <Button size="sm" variant="secondary" onClick={() => setBreakup(p)}>Set breakup</Button>}
                <Button size="sm" variant="secondary" onClick={() => setContract(p)}>{p.contractValue ? 'Edit contract value' : 'Add contract value'}</Button>
              </div>
            </div>
            {view === 'departments' ? <DepartmentFiguresTable milestones={list} code={code} onEdit={setFiguresId} /> : (
            <div className="bg-surface-0 border border-surface-300 rounded-lg shadow-sm overflow-x-auto">
              <table data-m-hide="2" className="data-table w-full text-sm">
                <thead><tr><th className="text-left px-4 py-3">Milestone</th><th className="text-left px-4 py-3">Weightage</th><th className="text-right px-4 py-3">Amount</th><th className="text-left px-4 py-3">Payment</th><th className="text-right px-4 py-3">Action</th></tr></thead>
                <tbody>
                  {list.map(m => (
                    <tr key={m.id}>
                      <td className="px-4 py-3"><p className="font-medium text-surface-800">{m.name}</p>{m.invoice && <p className="text-2xs text-surface-500">{m.invoice.number}</p>}{m.paidDate && <p className="text-2xs text-surface-500">Paid {m.paidDate}</p>}</td>
                      <td className="px-4 py-3 font-mono text-surface-600">{m.weightage ? `${m.weightage}%` : '—'}</td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <span className="font-mono text-surface-800">{fullMoney(m.paymentAmount, code)}</span>
                        {!isBilled(m) && <button type="button" onClick={() => { setPricing(m); setAmount(String(m.paymentAmount)) }} aria-label={`Change the amount for ${m.name}`} className="ml-1 w-7 h-7 inline-flex items-center justify-center rounded-md align-middle text-surface-500 hover:bg-surface-100"><Pencil size={12} /></button>}
                      </td>
                      <td className="px-4 py-3"><PaymentBadge status={m.paymentStatus} /></td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-2">
                          {m.paymentStatus === 'requested' && <Button size="sm" onClick={() => setInvoiceId(m.id)}>Generate invoice</Button>}
                          {isBilled(m) && m.invoice && <Button size="sm" variant="secondary" onClick={() => setInvoiceId(m.id)}>View invoice</Button>}
                          {m.paymentStatus === 'invoiced' && <Button size="sm" onClick={() => markPaidWithConfirm(m, code)}>Mark paid</Button>}
                          {m.paymentStatus === 'paid' && <Button size="sm" variant="tertiary" onClick={() => markUnpaidWithConfirm(m)}>Undo paid</Button>}
                          {m.paymentStatus === 'ready' && <span className="text-xs text-surface-500">Waiting for the team to raise it</span>}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!list.length && <tr><td colSpan={5} className="px-4 py-6 text-center text-sm text-surface-500">No milestones yet. The project team adds them.</td></tr>}
                </tbody>
              </table>
            </div>
            )}
          </section>
        )
      })}
      <InvoiceModal milestoneId={invoiceId} onClose={() => setInvoiceId(null)} />
      <CommercialsModal project={contract} onClose={() => setContract(null)} />
      <BreakupModal project={breakup} onClose={() => setBreakup(null)} />
      <DepartmentFiguresModal milestoneId={figuresId} onClose={() => setFiguresId(null)} />
      <Modal open={!!pricing} onClose={() => setPricing(null)} title="Milestone amount">
        {pricing && (
          <form onSubmit={saveAmount} className="space-y-4">
            <FormField label={`Amount (${currencyOf(projects.find(p => p.id === pricing.projectId))})`} required hint={`${pricing.name} is ${pricing.weightage ? `${pricing.weightage}% of the contract` : 'not given a share yet'}. Changing the contract value or the breakup recalculates this.`}>
              <Input type="number" min="0" value={amount} onChange={e => setAmount(e.target.value)} placeholder="e.g. 500000" required />
            </FormField>
            <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setPricing(null)}>Cancel</Button><Button type="submit">Save amount</Button></div>
          </form>
        )}
      </Modal>
    </>
  )

  if (projectId) return <div className="space-y-6">{switcher}{body}</div>

  const inBase = list => list.reduce((n, m) => n + toBase(m.paymentAmount, projects.find(p => p.id === m.projectId)), 0)
  return (
    <div className="flex flex-col h-full">
      <Header title="Payments" subtitle={`Billed ${formatMoney(inBase(allMilestones.filter(isBilled)))} · collected ${formatMoney(inBase(allMilestones.filter(m => m.paymentStatus === 'paid')))}`} />
      <div className="px-4 md:px-6 py-3 border-b border-surface-100 bg-surface-0 flex flex-wrap items-center gap-3">
        {switcher}
        <Select size="sm" aria-label="Project filter" className="w-auto min-w-44" value={which} onChange={e => setWhich(e.target.value)}>
          <option value="all">All Projects</option>
          {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </Select>
        <Select size="sm" aria-label="Payment status filter" className="w-auto min-w-40" value={status} onChange={e => setStatus(e.target.value)}>
          <option value="all">All payment stages</option>
          {PAYMENT_STATUSES.map(s => <option key={s} value={s}>{PAYMENT_LABEL[s]}</option>)}
        </Select>
      </div>
      <div data-tour="milestones" className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6">{body}</div>
    </div>
  )
}
