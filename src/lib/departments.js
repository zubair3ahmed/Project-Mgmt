// The firm works in three departments. Team members belong to one, and so does every job.
// (The admin and finance staff are not in a department.)
export const DEPARTMENTS = ['RCC', 'Steel', 'Detailing']

// Steel work is measured in tonnes; RCC and detailing work in square feet.
export const needsTonnage = department => department === 'Steel'
export const needsSqft = department => department === 'RCC' || department === 'Detailing'

export const sizeLabel = job => [job.sqft && `${Number(job.sqft).toLocaleString('en-IN')} sq.ft`, job.tonnage && `${job.tonnage} t`].filter(Boolean).join(' · ')

// A milestone's payment belongs to departments in proportion to the jobs under it. A milestone with
// no jobs follows the jobs of its project; with none at all it belongs to no department.
export function departmentShare(milestone, tasks, department) {
  let list = tasks.filter(t => t.milestoneId === milestone.id && t.department)
  if (!list.length) list = tasks.filter(t => t.projectId === milestone.projectId && t.department)
  return list.length ? list.filter(t => t.department === department).length / list.length : 0
}
