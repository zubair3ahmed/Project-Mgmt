import { Pencil } from 'lucide-react'
import { DEPARTMENTS } from '../lib/departments'
import { fullMoney } from '../lib/money'
import { figure, sumFigures, hasSplit } from '../lib/departmentMoney'

// RCC, Steel and Detailing cost and revenue for each milestone of one project, with totals.
export default function DepartmentFiguresTable({ milestones, code, onEdit }) {
  const cell = (value, filled) => (filled ? fullMoney(value, code) : '—')
  return (
    <div className="bg-surface-0 border border-surface-300 rounded-lg shadow-sm overflow-x-auto">
      <table className="w-full min-w-[56rem] text-sm">
        <thead>
          <tr className="bg-surface-100 text-xs text-surface-600">
            <th rowSpan={2} className="text-left font-semibold px-4 py-2 sticky left-0 bg-surface-100">Milestone</th>
            {DEPARTMENTS.map(d => <th key={d} colSpan={2} className="text-center font-semibold px-3 py-1.5 border-l border-surface-200">{d}</th>)}
            <th rowSpan={2} className="px-3 py-2"><span className="sr-only">Edit</span></th>
          </tr>
          <tr className="bg-surface-100 text-xs text-surface-500">
            {DEPARTMENTS.flatMap(d => [
              <th key={d + 'c'} className="text-right font-medium px-3 pb-2 border-l border-surface-200">Cost</th>,
              <th key={d + 'r'} className="text-right font-medium px-3 pb-2">Revenue</th>,
            ])}
          </tr>
        </thead>
        <tbody>
          {milestones.map(m => (
            <tr key={m.id} className="border-t border-surface-200">
              <th scope="row" className="text-left font-medium text-surface-800 px-4 py-2.5 sticky left-0 bg-surface-0">{m.name}</th>
              {DEPARTMENTS.flatMap(d => [
                <td key={d + 'c'} className="text-right font-mono text-surface-600 px-3 py-2.5 border-l border-surface-200 whitespace-nowrap">{cell(figure(m, d, 'cost'), hasSplit(m))}</td>,
                <td key={d + 'r'} className="text-right font-mono text-surface-800 px-3 py-2.5 whitespace-nowrap">{cell(figure(m, d, 'revenue'), hasSplit(m))}</td>,
              ])}
              <td className="px-3 py-1.5 text-right whitespace-nowrap">
                <button type="button" onClick={() => onEdit(m.id)} aria-label={`${hasSplit(m) ? 'Edit' : 'Add'} department figures for ${m.name}`} className="h-8 px-2.5 inline-flex items-center gap-1.5 rounded-md border border-surface-300 text-xs font-semibold text-brand-700 hover:bg-brand-50">
                  <Pencil size={12} /> {hasSplit(m) ? 'Edit' : 'Add'}
                </button>
              </td>
            </tr>
          ))}
          {!milestones.length && <tr><td colSpan={8} className="px-4 py-6 text-center text-sm text-surface-500">No milestones yet. The project team adds them.</td></tr>}
        </tbody>
        {milestones.length > 0 && (
          <tfoot>
            <tr className="border-t-2 border-surface-300 bg-surface-50 font-semibold">
              <th scope="row" className="text-left px-4 py-2.5 sticky left-0 bg-surface-50">Total</th>
              {DEPARTMENTS.flatMap(d => [
                <td key={d + 'c'} className="text-right font-mono px-3 py-2.5 border-l border-surface-200 whitespace-nowrap">{fullMoney(sumFigures(milestones, d, 'cost'), code)}</td>,
                <td key={d + 'r'} className="text-right font-mono px-3 py-2.5 whitespace-nowrap">{fullMoney(sumFigures(milestones, d, 'revenue'), code)}</td>,
              ])}
              <td />
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  )
}
