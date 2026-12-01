import useStore from '../store/useStore'
import useToast from '../store/useToast'
import useAuth from '../store/useAuth'
import { confirm } from '../store/useConfirm'

// A completed milestone is sent to finance for invoicing when someone on the project asks for it.
export async function raiseInvoiceWithConfirm(milestone) {
  const ok = await confirm({ title: 'Raise an invoice?', message: `A request for “${milestone.name}” goes to finance. They create the invoice and send it to the client.`, confirmLabel: 'Raise invoice' })
  if (!ok) return
  useStore.getState().updatePaymentStatus(milestone.id, 'requested', { requestedBy: useAuth.getState().user?.name, requestedAt: new Date().toISOString() })
  useToast.getState().show({ title: 'Invoice request sent to finance', detail: milestone.name, actions: [{ label: 'Undo', onClick: () => useStore.getState().updatePaymentStatus(milestone.id, 'ready', { requestedBy: undefined, requestedAt: undefined }) }] })
}
