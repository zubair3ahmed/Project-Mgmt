import { milestoneProgress } from './payments'

// Project progress is milestone achievement: the share of the project's milestones that are complete.
// Every milestone counts the same. The payment breakup belongs to finance and is never used here, so
// nobody can work it out from the progress bar. Each segment also shows how far its own jobs have got.
export function projectProgress(project, milestones, tasks) {
  const list = milestones.filter(m => m.projectId === project.id).sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''))
  const segments = list.map(m => {
    const jobs = milestoneProgress(m, tasks)
    const achieved = m.status === 'completed'
    return { milestone: m, achieved, done: jobs.done, total: jobs.total, fill: achieved ? 100 : jobs.pct, share: 100 / list.length }
  })
  const achieved = segments.filter(s => s.achieved).length
  return { segments, percent: list.length ? Math.round((achieved / list.length) * 100) : 0, achieved, total: segments.length }
}
