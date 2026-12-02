// What each department earns and costs on a milestone. Finance types these figures; nothing is worked
// out from jobs or hours. `split` is { RCC: { cost, revenue }, Steel: …, Detailing: … } in the project currency.
// A milestone's revenue counts as received once it is paid, and is receivable until then.
import { DEPARTMENTS } from './departments'
import { toBase } from './money'
import { inPeriod } from './period'

export const figure = (milestone, department, key) => Number(milestone.split?.[department]?.[key]) || 0
export const hasSplit = milestone => DEPARTMENTS.some(d => figure(milestone, d, 'cost') || figure(milestone, d, 'revenue'))
export const splitRevenue = milestone => DEPARTMENTS.reduce((n, d) => n + figure(milestone, d, 'revenue'), 0)

// totals for one project in its own currency, for the finance table
export const sumFigures = (milestones, department, key) => milestones.reduce((n, m) => n + figure(m, department, key), 0)

// one department across all projects, in rupees. Collected follows the period; cost, receivables and the
// margin cover every milestone finance has entered figures for.
export function departmentTotals(milestones, projects, department, period) {
  const projectOf = m => projects.find(p => p.id === m.projectId)
  const total = (list, key) => list.reduce((n, m) => n + toBase(figure(m, department, key), projectOf(m)), 0)
  const revenue = total(milestones, 'revenue')
  const cost = total(milestones, 'cost')
  return {
    collected: total(milestones.filter(m => m.paymentStatus === 'paid' && inPeriod(m.paidDate, period)), 'revenue'),
    receivables: total(milestones.filter(m => m.paymentStatus !== 'paid'), 'revenue'),
    revenue,
    cost,
    margin: revenue > 0 ? ((revenue - cost) / revenue) * 100 : null,
  }
}
