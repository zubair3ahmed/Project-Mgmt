import clsx from 'clsx'

// The one surface: white, 1px surface-300 border, 12px radius, shadow-sm. Add padding with className.
export default function Card({ as: Tag = 'div', className, ...props }) {
  return <Tag className={clsx('bg-surface-0 border border-surface-300 rounded-lg shadow-sm', className)} {...props} />
}
