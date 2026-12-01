import clsx from 'clsx'
import { PAYMENT_LABEL } from '../lib/payments'

const TONE = {
  pending: 'bg-surface-100 text-surface-600 border-surface-300',
  ready: 'bg-brand-50 text-brand-700 border-brand-200',
  requested: 'bg-warning-light text-warning-dark border-warning-border',
  invoiced: 'bg-info-light text-brand-700 border-brand-200',
  paid: 'bg-success-light text-success-dark border-success-border',
}

export default function PaymentBadge({ status }) {
  return <span className={clsx('inline-block text-2xs font-semibold px-2 py-0.5 rounded-full border whitespace-nowrap', TONE[status])}>{PAYMENT_LABEL[status] || status}</span>
}
