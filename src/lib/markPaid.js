import useStore from '../store/useStore'
import useToast from '../store/useToast'
import { confirm } from '../store/useConfirm'
import { fullMoney } from './money'

// Payment is always recorded by hand, by finance.
export async function markPaidWithConfirm(milestone, code) {
  const ok = await confirm({ title: 'Mark this payment as received?', message: `${fullMoney(milestone.paymentAmount, code)} for “${milestone.name}” will show as Paid, dated today.`, details: ['It will count toward revenue collected.'], confirmLabel: 'Mark as paid' })
  if (!ok) return
  useStore.getState().updatePaymentStatus(milestone.id, 'paid')
  useToast.getState().show({ title: 'Payment marked paid', detail: milestone.name, actions: [{ label: 'Undo', onClick: () => useStore.getState().updatePaymentStatus(milestone.id, 'invoiced') }] })
}

export async function markUnpaidWithConfirm(milestone) {
  const ok = await confirm({ title: 'Undo this payment?', message: `“${milestone.name}” goes back to Invoiced and no longer counts as collected.`, confirmLabel: 'Move to Invoiced' })
  if (!ok) return
  const paidDate = milestone.paidDate
  useStore.getState().updatePaymentStatus(milestone.id, 'invoiced')
  useToast.getState().show({ title: 'Payment moved to Invoiced', detail: milestone.name, actions: [{ label: 'Undo', onClick: () => useStore.getState().updatePaymentStatus(milestone.id, 'paid', { paidDate }) }] })
}
