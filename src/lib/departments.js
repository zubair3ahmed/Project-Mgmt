// The firm works in three departments. Team members belong to one, and so does every job.
// (The admin and finance staff are not in a department.)
export const DEPARTMENTS = ['RCC', 'Steel', 'Detailing']

// Steel work is measured in tonnes; RCC and detailing work in square feet.
export const needsTonnage = department => department === 'Steel'
export const needsSqft = department => department === 'RCC' || department === 'Detailing'

export const sizeLabel = job => [job.sqft && `${Number(job.sqft).toLocaleString('en-IN')} sq.ft`, job.tonnage && `${job.tonnage} t`].filter(Boolean).join(' · ')
