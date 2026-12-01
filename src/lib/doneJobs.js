// Like Jira, finished jobs drop off the boards after a while so they do not pile up.
// Nothing is deleted: they still count toward milestones and reports, and can be shown again.
export const HIDE_DONE_OPTIONS = [[7, '1 week'], [14, '2 weeks'], [28, '4 weeks'], [0, 'Never']]

export function isOldDone(job, days, now = Date.now()) {
  if (!days || job.status !== 'done' || !job.completedDate) return false
  return now - new Date(job.completedDate + 'T00:00:00').getTime() > days * 86400000
}
