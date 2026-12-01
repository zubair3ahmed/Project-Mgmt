import clsx from 'clsx'
import { Input, Select } from './FormField'
import { PERIOD_MODES, paidYears } from '../lib/period'
import useStore from '../store/useStore'

export default function PeriodFilter({ value, onChange }) {
  const milestones = useStore(s => s.milestones)
  const set = patch => onChange({ ...value, ...patch })
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Revenue period">
      <div className="flex items-center border border-surface-300 rounded-md overflow-hidden bg-surface-0" role="group" aria-label="Filter revenue by">
        {PERIOD_MODES.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={value.mode === id} onClick={() => set({ mode: id })}
            className={clsx('h-8 px-3 text-xs font-semibold whitespace-nowrap', value.mode === id ? 'bg-surface-200 text-surface-900' : 'text-surface-500 hover:text-surface-800')}>
            {label}
          </button>
        ))}
      </div>
      {value.mode === 'month' && <Input type="month" aria-label="Month" className="h-8 w-40 text-sm" value={value.month} onChange={e => set({ month: e.target.value })} />}
      {value.mode === 'year' && (
        <Select size="sm" aria-label="Year" className="w-28" value={value.year} onChange={e => set({ year: e.target.value })}>
          {paidYears(milestones).map(y => <option key={y} value={y}>{y}</option>)}
        </Select>
      )}
      {value.mode === 'range' && (
        <>
          <Input type="date" aria-label="From date" className="h-8 w-38 text-sm" max={value.to || undefined} value={value.from} onChange={e => set({ from: e.target.value })} />
          <span className="text-xs text-surface-500">to</span>
          <Input type="date" aria-label="To date" className="h-8 w-38 text-sm" min={value.from || undefined} value={value.to} onChange={e => set({ to: e.target.value })} />
        </>
      )}
    </div>
  )
}
