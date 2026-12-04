import { Badge } from './Badge'
import { PAYMENT_LABEL } from '../lib/payments'

const TONE = { pending: 'gray', ready: 'brand', requested: 'warning', invoiced: 'brand', paid: 'success' }

export default function PaymentBadge({ status }) {
  return <Badge tone={TONE[status]} size="sm" dot={false}>{PAYMENT_LABEL[status] || status}</Badge>
}
