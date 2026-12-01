import useAuth from '../store/useAuth'
import useStore from '../store/useStore'

// Project access: 'write' can edit the project and its milestones, add jobs and upload files;
// 'read' can only view it. Team members see only the projects they are on.
export const ACCESS_LEVELS = [
  ['write', 'Can edit', 'Edit the project and milestones, add jobs and upload files.'],
  ['read', 'View only', 'View the project. Cannot change it.'],
]

// A completed project is closed: its milestones, jobs, hours and files are read-only until an admin
// reopens it. Invoices and payments can still be handled, because clients often pay after handover.
export const isClosed = project => project?.status === 'completed'

export const ROLE_LABEL = { admin: 'Admin', finance: 'Finance', member: 'Team member' }
export { FINANCE_ROLE } from './roles'

export function accessLevel(project, user) {
  if (!project || !user) return null
  if (user.role === 'admin') return 'write'
  // finance sees every project, for its contract and payments only
  if (user.role === 'finance') return 'read'
  if (project.managerId === user.staffId) return 'write'
  if (!(project.teamIds || []).includes(user.staffId)) return null
  return project.access?.[user.staffId] || 'write'
}

// Whether there is anything this person can log new time against. Only team members log time (the
// admin can see it, not change it), and they need an open project and a job of their own in it.
export function useCanLogHours() {
  const tasks = useStore(s => s.tasks)
  const { isMember, staffId, myProjects } = useAccess()
  const open = new Set(myProjects.filter(p => !isClosed(p)).map(p => p.id))
  return isMember && tasks.some(t => open.has(t.projectId) && t.assigneeId === staffId)
}

// whether this person may change a project and its milestones
export const useCanEditProject = () => {
  const { canWrite } = useAccess()
  return project => !!project && !isClosed(project) && canWrite(project.id)
}

export function useAccess() {
  const user = useAuth(s => s.user)
  const projects = useStore(s => s.projects)
  const isAdmin = user?.role === 'admin'
  const isFinance = user?.role === 'finance'
  const isMember = user?.role === 'member'
  const staffId = user?.staffId ?? null
  const myProjects = isAdmin || isFinance ? projects : projects.filter(p => accessLevel(p, user))
  const myProjectIds = new Set(myProjects.map(p => p.id))
  const writableProjects = myProjects.filter(p => !isClosed(p) && accessLevel(p, user) === 'write')
  const canWrite = projectId => writableProjects.some(p => p.id === projectId)
  return { user, isAdmin, isFinance, isMember, staffId, myProjects, myProjectIds, writableProjects, canWrite }
}
