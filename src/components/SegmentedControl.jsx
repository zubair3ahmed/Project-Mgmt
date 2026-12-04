import clsx from 'clsx'

// Two to four mutually exclusive filters. `options` is [[id, label]].
export default function SegmentedControl({ options, value, onChange, label }) {
  return (
    <div className="flex items-center border border-surface-300 rounded-md overflow-hidden bg-surface-0" role="group" aria-label={label}>
      {options.map(([id, text]) => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}
          className={clsx('h-8 px-3 text-xs font-semibold whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-600', value === id ? 'bg-surface-200 text-surface-900' : 'text-surface-500 hover:text-surface-800')}>
          {text}
        </button>
      ))}
    </div>
  )
}
