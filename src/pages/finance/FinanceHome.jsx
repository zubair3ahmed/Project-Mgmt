import { useState } from 'react'
import { Link } from 'react-router-dom'
import Header from '../../components/Header'
import StatCard from '../../components/StatCard'
import PeriodFilter from '../../components/PeriodFilter'
import InvoiceModal from '../../components/InvoiceModal'
import CommercialsModal from '../../components/CommercialsModal'
import BreakupModal from '../../components/BreakupModal'
import { Button } from '../../components/FormField'
import useStore from '../../store/useStore'
import { formatMoney, fullMoney, currencyOf, toBase } from '../../lib/money'
import { defaultPeriod, paidIn, periodLabel } from '../../lib/period'
import { markPaidWithConfirm } from '../../lib/markPaid'

function Card({ title, note, children }) {
  return (
    <section className="bg-surface-0 border border-surface-300 rounded-lg shadow-sm p-5">
      <h2 className="text-base font-semibold text-surface-900">{title}</h2>
      {note && <p className="text-xs text-surface-500 mt-0.5">{note}</p>}
      <div className="mt-3">{children}</div>
    </section>
  )
}

export default function FinanceHome() {
  const milestones = useStore(s => s.milestones)
  const projects = useStore(s => s.projects)
  const [period, setPeriod] = useState(defaultPeriod)
  const [invoiceId, setInvoiceId] = useState(null)
  const [contract, setContract] = useState(null)
  const [breakup, setBreakup] = useState(null)

  const projectOf = id => projects.find(p => p.id === id)
  const total = list => list.reduce((n, m) => n + toBase(m.paymentAmount, projectOf(m.projectId)), 0)
  const requested = milestones.filter(m => m.paymentStatus === 'requested')
  const awaiting = milestones.filter(m => m.paymentStatus === 'invoiced')
  const collected = paidIn(milestones, period)
  const unpriced = projects.filter(p => !p.contractValue)
  // milestones exist, but one has no share or the shares do not add up to 100%
  const unsplit = projects.filter(p => { const ms = milestones.filter(m => m.projectId === p.id); return ms.length > 0 && (ms.some(m => !(m.weightage > 0)) || ms.reduce((n, m) => n + (m.weightage || 0), 0) !== 100) })

  const row = (m, action) => (
    <li key={m.id} className="flex flex-wrap items-center gap-3 py-3">
      <div className="flex-1 min-w-48">
        <p className="text-sm font-medium text-surface-900">{m.name}</p>
        <p className="text-xs text-surface-500">{projectOf(m.projectId)?.name}{m.invoice ? ` · ${m.invoice.number}` : ''}</p>
      </div>
      <span className="text-sm font-mono font-semibold text-surface-900">{fullMoney(m.paymentAmount, currencyOf(projectOf(m.projectId)))}</span>
      {action}
    </li>
  )

  return (
    <div className="flex flex-col h-full">
      <Header title="Finance overview" subtitle="Invoice requests, payments and revenue" />
      <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-surface-900">Revenue collected: {periodLabel(period)}</h2>
          <PeriodFilter value={period} onChange={setPeriod} />
        </div>
        <div data-tour="kpis" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard label="Revenue collected" value={formatMoney(total(collected))} sub={`${collected.length} payment${collected.length === 1 ? '' : 's'} in this period`} />
          <StatCard label="Awaiting payment" value={formatMoney(total(awaiting))} sub={`${awaiting.length} invoice${awaiting.length === 1 ? '' : 's'} sent`} />
          <StatCard label="Invoice requests" value={requested.length} sub={requested.length ? `${formatMoney(total(requested))} to invoice` : 'Nothing waiting'} />
        </div>

        {unpriced.length > 0 && (
          <Card title="Projects without a contract value" note="Their milestones have no amount until you add it.">
            <ul className="divide-y divide-surface-200">
              {unpriced.map(p => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-2">
                  <Link to={`/projects/${p.id}`} className="text-sm font-medium text-surface-800 hover:text-brand-700">{p.name}</Link>
                  <Button size="sm" onClick={() => setContract(p)}>Add contract value</Button>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {unsplit.length > 0 && (
          <Card title="Milestone breakup not set" note="The team adds milestones without a value. Share the contract between them so each one has an amount.">
            <ul className="divide-y divide-surface-200">
              {unsplit.map(p => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-2">
                  <Link to={`/projects/${p.id}`} className="text-sm font-medium text-surface-800 hover:text-brand-700">{p.name}</Link>
                  <Button size="sm" onClick={() => setBreakup(p)}>Set breakup</Button>
                </li>
              ))}
            </ul>
          </Card>
        )}

        <Card title="Invoice requests" note="Raised by the team when a milestone is complete.">
          {requested.length ? <ul className="divide-y divide-surface-200">{requested.map(m => row(m, <Button size="sm" onClick={() => setInvoiceId(m.id)}>Generate invoice</Button>))}</ul>
            : <p className="text-sm text-surface-500 py-4">No requests waiting. They appear here when someone raises an invoice on a completed milestone.</p>}
        </Card>

        <Card title="Awaiting payment" note="Mark each payment by hand when the money arrives.">
          {awaiting.length ? <ul className="divide-y divide-surface-200">{awaiting.map(m => row(m, <div className="flex gap-2"><Button size="sm" variant="secondary" onClick={() => setInvoiceId(m.id)}>View invoice</Button><Button size="sm" onClick={() => markPaidWithConfirm(m, currencyOf(projectOf(m.projectId)))}>Mark paid</Button></div>))}</ul>
            : <p className="text-sm text-surface-500 py-4">No invoices are waiting to be paid.</p>}
        </Card>
      </div>
      <InvoiceModal milestoneId={invoiceId} onClose={() => setInvoiceId(null)} />
      <CommercialsModal project={contract} onClose={() => setContract(null)} />
      <BreakupModal project={breakup} onClose={() => setBreakup(null)} />
    </div>
  )
}
