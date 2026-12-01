// Money lives on the milestone, never on a task (per the product brief): each milestone carries a
// weightage % of the contract value. Staff plan milestones; only finance handles amounts.
// When the work is done the staff raise an invoice request, and finance invoices and records payment.
// Every payment step is a manual action.

export const PAYMENT_STATUSES = ['pending', 'ready', 'requested', 'invoiced', 'paid']
export const PAYMENT_LABEL = { pending: 'Not yet earned', ready: 'Ready to raise', requested: 'Invoice requested', invoiced: 'Invoiced', paid: 'Paid' }
// once invoiced, the amount and the milestone are fixed
export const isBilled = m => m.paymentStatus === 'invoiced' || m.paymentStatus === 'paid'

// Predefined milestones taken from the client's six delivery stages. Weights add up to 100.
export const STAGE_TEMPLATE = [
  ['Work Order', 5],
  ['Framing Layout & Structural Estimate', 10],
  ['Stage 1: Foundation & Column Details', 25],
  ['Stage 2: Plinth Beam & Substructure', 20],
  ['Floor Beam & Slab Details', 30],
  ['Roof Details', 10],
]

export const milestoneTasks = (tasks, milestoneId) => tasks.filter(t => t.milestoneId === milestoneId)

export function milestoneProgress(milestone, tasks) {
  const list = milestoneTasks(tasks, milestone.id)
  const done = list.filter(t => t.status === 'done').length
  return { list, done, total: list.length, pct: list.length ? Math.round((done / list.length) * 100) : 0, complete: list.length > 0 && done === list.length }
}
