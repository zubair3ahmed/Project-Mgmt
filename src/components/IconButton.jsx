import clsx from 'clsx'
import { Link } from 'react-router-dom'

const TONES = {
  neutral: 'hover:bg-surface-100 hover:text-surface-900',
  success: 'hover:bg-success-light hover:text-success-dark',
  danger: 'hover:bg-danger-light hover:text-danger',
}

// 32px icon-only action. `label` is required: it is the accessible name and the tooltip. Pass `to` for a link.
export default function IconButton({ label, tone = 'neutral', to, className, children, ...props }) {
  const shared = {
    'aria-label': label,
    title: label,
    className: clsx('w-8 h-8 shrink-0 inline-flex items-center justify-center rounded-md text-surface-500 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600', TONES[tone], className),
    ...props,
  }
  return to ? <Link to={to} {...shared}>{children}</Link> : <button type="button" {...shared}>{children}</button>
}
