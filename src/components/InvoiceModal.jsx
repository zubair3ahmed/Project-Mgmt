import { useEffect, useState } from 'react'
import { Download, Mail } from 'lucide-react'
import Modal from './Modal'
import { FormField, Input, Textarea, Button } from './FormField'
import useStore from '../store/useStore'
import useToast from '../store/useToast'
import { confirm } from '../store/useConfirm'
import { fullMoney, currencyOf } from '../lib/money'
import { todayISO, addDays } from '../lib/timeSlots'
import { nextInvoiceNumber, invoiceTotals, downloadInvoice, invoiceMail } from '../lib/invoice'

const COMPANY = 'StructFlow Consultants'

// Finance only. For a requested milestone: fill the invoice, download it, email it, then mark it sent.
// For an invoiced or paid one: the saved invoice, to download or email again.
export default function InvoiceModal({ milestoneId, onClose }) {
  const milestone = useStore(s => s.milestones.find(m => m.id === milestoneId))
  const project = useStore(s => s.projects.find(p => p.id === milestone?.projectId))
  const client = useStore(s => s.clients.find(c => c.id === project?.clientId))
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!milestoneId) { setForm(null); return }
    setError('')
    const state = useStore.getState()
    const m = state.milestones.find(x => x.id === milestoneId)
    const p = state.projects.find(x => x.id === m?.projectId)
    const c = state.clients.find(x => x.id === p?.clientId)
    setForm(m?.invoice || { number: nextInvoiceNumber(state.milestones), date: todayISO(), dueDate: addDays(todayISO(), 15), taxPercent: '', email: c?.email || '', notes: '' })
  }, [milestoneId])

  if (!milestone || !project || !form) return null
  const code = currencyOf(project)
  const totals = invoiceTotals(milestone.paymentAmount, form.taxPercent)
  const sent = milestone.paymentStatus === 'invoiced' || milestone.paymentStatus === 'paid'
  const data = { invoice: form, milestone, project, client, company: COMPANY, code }
  const set = patch => { setError(''); setForm(f => ({ ...f, ...patch })) }
  const validEmail = /^\S+@\S+\.\S+$/.test(form.email)

  async function markSent(e) {
    e.preventDefault()
    if (!(milestone.paymentAmount > 0)) { setError(!(project.contractValue > 0) ? 'Set the project’s contract value first, so the milestone has an amount.' : 'Set the milestone breakup first, so this milestone has an amount.'); return }
    if (!form.number.trim() || !form.date) { setError('Add the invoice number and date.'); return }
    if (!validEmail) { setError('Add the email address the invoice goes to.'); return }
    const ok = await confirm({ title: 'Mark this invoice as sent?', message: `${form.number} for ${fullMoney(totals.total, code)} will show as Invoiced.`, details: ['StructFlow does not send email by itself. Send it from your mail app first, with the downloaded invoice attached.'], confirmLabel: 'Mark as sent' })
    if (!ok) return
    useStore.getState().updatePaymentStatus(milestone.id, 'invoiced', { invoice: { ...form, sentAt: new Date().toISOString() } })
    useToast.getState().show({ title: 'Invoice marked as sent', detail: `${form.number} · ${project.name}`, actions: [{ label: 'Undo', onClick: () => useStore.getState().updatePaymentStatus(milestone.id, 'requested', { invoice: undefined }) }] })
    onClose()
  }

  return (
    <Modal open onClose={onClose} title={sent ? `Invoice ${form.number}` : 'Generate invoice'} wide>
      <form onSubmit={markSent} noValidate className="space-y-4">
        <div className="rounded-lg border border-surface-300 bg-surface-50 p-3 text-sm">
          <p className="font-semibold text-surface-900">{milestone.name}</p>
          <p className="text-surface-600">{project.name} · {client?.name || 'No client'} · {milestone.weightage > 0 ? `${milestone.weightage}% of the contract` : 'Breakup not set'}</p>
        </div>
        <div className="grid grid-cols-3 gap-4">
          <FormField label="Invoice number" required><Input disabled={sent} value={form.number} onChange={e => set({ number: e.target.value })} placeholder="e.g. INV-2026-001" /></FormField>
          <FormField label="Invoice date" required><Input type="date" disabled={sent} value={form.date} onChange={e => set({ date: e.target.value })} /></FormField>
          <FormField label="Due date" optional><Input type="date" disabled={sent} min={form.date} value={form.dueDate} onChange={e => set({ dueDate: e.target.value })} /></FormField>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <FormField label="Send to (email)" required hint="Filled from the client’s record"><Input type="email" value={form.email} onChange={e => set({ email: e.target.value })} placeholder="e.g. accounts@client.com" /></FormField>
          <FormField label="Tax (%)" optional hint="Added on top of the milestone amount"><Input type="number" min="0" step="any" disabled={sent} value={form.taxPercent} onChange={e => set({ taxPercent: e.target.value })} placeholder="e.g. the GST rate" /></FormField>
        </div>
        <FormField label="Notes on the invoice" optional><Textarea disabled={sent} value={form.notes} onChange={e => set({ notes: e.target.value })} placeholder="e.g. Bank details or payment terms" /></FormField>
        <dl className="rounded-lg border border-surface-300 divide-y divide-surface-200 text-sm">
          <div className="flex justify-between px-3 py-2"><dt className="text-surface-600">Milestone amount</dt><dd className="font-mono">{fullMoney(totals.amount, code)}</dd></div>
          {totals.tax > 0 && <div className="flex justify-between px-3 py-2"><dt className="text-surface-600">Tax</dt><dd className="font-mono">{fullMoney(totals.tax, code)}</dd></div>}
          <div className="flex justify-between px-3 py-2 font-semibold"><dt>Amount due</dt><dd className="font-mono">{fullMoney(totals.total, code)}</dd></div>
        </dl>
        {error && <p className="text-xs text-danger" role="alert">{error}</p>}
        <div className="flex flex-wrap items-center gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={() => downloadInvoice(data)}><Download size={14} /> Download invoice</Button>
          {validEmail
            ? <a href={invoiceMail(data)} className="inline-flex h-10 items-center gap-2 rounded-md border border-surface-300 px-4 text-sm font-semibold text-surface-700 hover:bg-surface-50"><Mail size={14} /> Email client</a>
            : <span className="text-xs text-surface-500">Add an email address to draft the email.</span>}
          <Button type="button" variant="secondary" className="ml-auto" onClick={onClose}>{sent ? 'Close' : 'Cancel'}</Button>
          {!sent && <Button type="submit">Mark as sent</Button>}
        </div>
      </form>
    </Modal>
  )
}
