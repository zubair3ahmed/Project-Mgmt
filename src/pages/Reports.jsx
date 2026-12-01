import { useState } from 'react'
import EmptyState from '../components/EmptyState'
import { BarChart3, Download } from 'lucide-react'
import Header from '../components/Header'
import StatCard from '../components/StatCard'
import ProgressBar from '../components/ProgressBar'
import Avatar from '../components/Avatar'
import { StatusBadge } from '../components/Badge'
import useStore from '../store/useStore'
import useToast from '../store/useToast'
import { Button, Select } from '../components/FormField'
import { downloadCsv, slug } from '../lib/downloadReport'
import { todayISO, round } from '../lib/timeSlots'
import { Link } from 'react-router-dom'
import { staffBreakdown, formatINR } from '../lib/attribution'
import useAuth from '../store/useAuth'
import { jobLogs, callMinutes, formatMinutes } from '../lib/calls'
import { formatMoney, currencyOf, rateOf, toBase, BASE } from '../lib/money'

export default function Reports() {
  const money = useAuth(s => s.user?.role === 'finance')
  const projects = useStore(s => s.projects)
  const tasks = useStore(s => s.tasks)
  const staff = useStore(s => s.staff)
  const milestones = useStore(s => s.milestones)
  const timeLogs = useStore(s => s.timeLogs)

  const [which, setWhich] = useState('all')
  const [who, setWho] = useState('all')
  const person = staff.find(s => s.id === who)
  const picked = projects.find(p => p.id === which)
  const filtering = which !== 'all' || who !== 'all'
  const reportable = projects.filter(p => p.status !== 'planning')

  // every figure below is worked out from the logs and jobs that match both filters
  // calls have no project, so they are counted per person and left out of project figures
  const scopedLogs = jobLogs(timeLogs).filter(l => (which === 'all' || l.projectId === which) && (who === 'all' || l.staffId === who))
  const scopedTasks = tasks.filter(t => (which === 'all' || t.projectId === which) && (who === 'all' || t.assigneeId === who))
  // one person's revenue is their share of hours on each project, so the shares are read from all logs
  const personRows = person ? staffBreakdown(person, { projects, timeLogs, milestones }).rows : []

  const projectAnalysis = reportable.filter(p => which === 'all' || p.id === which)
    .filter(p => who === 'all' || scopedTasks.some(t => t.projectId === p.id) || scopedLogs.some(l => l.projectId === p.id))
    .map(project => {
      const pTasks = scopedTasks.filter(t => t.projectId === project.id)
      const logs = scopedLogs.filter(t => t.projectId === project.id)
      const totalHours = round(logs.reduce((s, t) => s + t.hours, 0))
      const teamCost = logs.reduce((sum, log) => {
        const member = staff.find(s => s.id === log.staffId)
        return sum + (member ? log.hours * member.hourlyRate : 0)
      }, 0)
      const pMilestones = milestones.filter(m => m.projectId === project.id)
      const paid = toBase(pMilestones.filter(m => m.paymentStatus === 'paid').reduce((s, m) => s + m.paymentAmount, 0), project)
      const revenue = person ? personRows.find(r => r.projectId === project.id)?.revenue || 0 : paid
      const margin = revenue > 0 ? ((revenue - teamCost) / revenue) * 100 : 0
      return { ...project, totalHours, teamCost, revenue, margin, taskCount: pTasks.length, completedTasks: pTasks.filter(t => t.status === 'done').length }
    })

  const staffPerformance = staff.filter(s => s.department)
    .filter(s => (who === 'all' || s.id === who) && (which === 'all' || scopedTasks.some(t => t.assigneeId === s.id) || scopedLogs.some(l => l.staffId === s.id)))
    .map(s => {
      const sTasks = scopedTasks.filter(t => t.assigneeId === s.id)
      const completed = sTasks.filter(t => t.status === 'done')
      const logs = scopedLogs.filter(t => t.staffId === s.id)
      const hours = round(logs.reduce((sum, t) => sum + t.hours, 0))
      const cost = hours * s.hourlyRate
      const onTimeCount = completed.filter(t => t.completedDate && t.dueDate && t.completedDate <= t.dueDate).length
      const onTimeRate = completed.length > 0 ? Math.round((onTimeCount / completed.length) * 100) : 0
      const efficiency = sTasks.reduce((s, t) => s + (t.estimatedHours || 0), 0)
      const efficiencyRate = efficiency > 0 ? Math.round((hours / efficiency) * 100) : 0
      const score = Math.round((completed.length * 25 + onTimeRate * 0.4 + (100 - Math.abs(100 - efficiencyRate)) * 0.35) / (sTasks.length || 1) * 10)
      const rows = staffBreakdown(s, { projects, timeLogs, milestones }).rows.filter(r => which === 'all' || r.projectId === which)
      const revenue = rows.reduce((n, r) => n + r.revenue, 0)
      const profit = rows.reduce((n, r) => n + r.profit, 0)
      const calls = callMinutes(timeLogs.filter(t => t.staffId === s.id))
      return { ...s, tasks: sTasks.length, calls, completed: completed.length, hours, cost, onTimeRate, efficiencyRate, score: Math.max(0, Math.min(score, 100)), revenue, profit }
    }).sort((a, b) => b.score - a.score)

  const totalRevenue = projectAnalysis.reduce((s, p) => s + p.revenue, 0)
  const totalCost = projectAnalysis.reduce((s, p) => s + p.teamCost, 0)
  const totalHours = round(projectAnalysis.reduce((s, p) => s + p.totalHours, 0))
  const revenueProjects = projectAnalysis.filter(p => p.revenue > 0)
  const avgMargin = revenueProjects.length > 0 ? revenueProjects.reduce((s, p) => s + p.margin, 0) / revenueProjects.length : 0

  if (projects.length === 0) {
    return (
      <div className="flex flex-col h-full">
        <Header title="Reports" subtitle="Project cost analysis & staff performance" />
        <div className="flex-1 overflow-y-auto p-6">
          <EmptyState icon={BarChart3} title="No reports yet"
            description="Margin per project and each person's contribution are worked out from projects, milestones and logged hours. Create a project to begin."
            action={{ label: 'Create a project', to: '/projects' }} />
        </div>
      </div>
    )
  }

  const empty = projectAnalysis.length === 0 && staffPerformance.every(s => !s.tasks && !s.hours)

  const totalCalls = staffPerformance.reduce((n, s) => n + s.calls, 0)
  const doneJobs = projectAnalysis.reduce((n, p) => n + p.completedTasks, 0)
  const allJobs = projectAnalysis.reduce((n, p) => n + p.taskCount, 0)
  // job cost estimation: estimated hours at the assignee's rate, against the hours actually logged
  const rate = id => staff.find(s => s.id === id)?.hourlyRate || 0
  const jobCosts = money ? tasks.filter(t => projectAnalysis.some(p => p.id === t.projectId) && (who === 'all' || t.assigneeId === who)).map(t => ({
    id: t.id, title: t.title, project: projects.find(p => p.id === t.projectId)?.name || '', assignee: staff.find(s => s.id === t.assigneeId)?.name || '',
    estimate: t.estimatedHours || 0, logged: t.loggedHours || 0,
    estimatedCost: (t.estimatedHours || 0) * rate(t.assigneeId), actualCost: (t.loggedHours || 0) * rate(t.assigneeId),
  })) : []

  function download() {
    const projectName = picked?.name || 'All projects'
    const staffName = person?.name || 'All staff'
    const exported = scopedLogs.filter(l => projectAnalysis.some(p => p.id === l.projectId))
      .sort((a, b) => a.date.localeCompare(b.date) || (a.start || '').localeCompare(b.start || ''))
    const filename = ['structflow-report', picked && slug(picked.name), person && slug(person.name), todayISO()].filter(Boolean).join('_') + '.csv'
    downloadCsv(filename, [
      { title: 'StructFlow report', rows: [['Project', projectName], ['Staff', staffName], ['Generated on', todayISO()]] },
      money
        ? { title: 'Summary', head: [person ? 'Revenue share (INR)' : 'Revenue (INR)', 'Staff cost (INR)', 'Average margin %', 'Hours logged'], rows: [[Math.round(totalRevenue), Math.round(totalCost), Math.round(avgMargin), totalHours]] }
        : { title: 'Summary', head: ['Hours on jobs', 'Time on calls (minutes)', 'Jobs done', 'Jobs'], rows: [[totalHours, totalCalls, doneJobs, allJobs]] },
      !money
        ? { title: 'Projects', head: ['Project', 'Status', 'Hours', 'Jobs done', 'Jobs'], rows: projectAnalysis.map(p => [p.name, p.status, p.totalHours, p.completedTasks, p.taskCount]) }
        : { title: 'Project cost analysis', head: ['Project', 'Status', 'Currency', 'Contract', 'Rate to INR', 'Contract (INR)', person ? 'Revenue share (INR)' : 'Revenue (INR)', 'Staff cost (INR)', 'Margin %', 'Hours', 'Jobs done', 'Jobs'], rows: projectAnalysis.map(p => [p.name, p.status, currencyOf(p), p.contractValue, rateOf(p), Math.round(toBase(p.contractValue, p)), Math.round(p.revenue), Math.round(p.teamCost), p.revenue > 0 ? Math.round(p.margin) : '', p.totalHours, p.completedTasks, p.taskCount]) },
      money
        ? { title: 'Staff performance', head: ['Staff', 'Role', 'Jobs', 'Completed', 'On-time %', 'Hours', 'Cost (INR)', 'Revenue (INR)', 'Profit (INR)', 'Score'], rows: staffPerformance.map(s => [s.name, s.role, s.tasks, s.completed, s.onTimeRate, s.hours, Math.round(s.cost), Math.round(s.revenue), Math.round(s.profit), s.score]) }
        : { title: 'Staff performance', head: ['Staff', 'Role', 'Department', 'Jobs', 'Completed', 'On-time %', 'Hours on jobs', 'Calls (minutes)', 'Score'], rows: staffPerformance.map(s => [s.name, s.role, s.department, s.tasks, s.completed, s.onTimeRate, s.hours, s.calls, s.score]) },
      ...(money ? [{ title: 'Job cost estimation', head: ['Job', 'Project', 'Assignee', 'Estimated hours', 'Estimated cost (INR)', 'Hours logged', 'Cost so far (INR)', 'Variance (INR)'], rows: jobCosts.map(j => [j.title, j.project, j.assignee, j.estimate, Math.round(j.estimatedCost), j.logged, Math.round(j.actualCost), Math.round(j.estimatedCost - j.actualCost)]) }] : []),
      { title: 'Time entries', head: ['Date', 'From', 'To', 'Hours', 'Staff', 'Project', 'Job', 'Note'], rows: exported.map(l => [l.date, l.start || '', l.end || '', l.hours, staff.find(s => s.id === l.staffId)?.name || '', projects.find(p => p.id === l.projectId)?.name || '', tasks.find(t => t.id === l.taskId)?.title || '', l.description || '']) },
    ])
    useToast.getState().show({ tone: 'success', title: 'Report downloaded', detail: `${projectName} · ${staffName}` })
  }

  return (
    <div className="flex flex-col h-full">
      <Header title="Reports" subtitle={money ? 'Project cost, job cost estimation and staff performance' : 'Project delivery, hours, calls and staff performance'} actions={<Button onClick={download} disabled={empty}><Download size={14} /> Download report</Button>} />
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        <div className="flex flex-wrap items-center gap-3">
          <Select size="sm" className="w-auto min-w-44" aria-label="Project filter" value={which} onChange={e => setWhich(e.target.value)}>
            <option value="all">All Projects</option>
            {reportable.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
          <Select size="sm" className="w-auto min-w-40" aria-label="Staff filter" value={who} onChange={e => setWho(e.target.value)}>
            <option value="all">All staff</option>
            {staff.filter(s => s.department).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
          {filtering && <button type="button" onClick={() => { setWhich('all'); setWho('all') }} className="text-xs font-semibold text-brand-700 hover:underline">Clear filters</button>}
          {person && <p className="text-xs text-surface-500" aria-live="polite">{money ? `Hours, cost, revenue and jobs are ${person.name}’s share. Contract is the full project value.` : `Hours and jobs are ${person.name}’s.`}</p>}
        </div>
        {money && projectAnalysis.some(p => currencyOf(p) !== BASE) && <p className="text-xs text-surface-500">Revenue, cost and totals are in rupees. Other currencies are converted at the rate saved on each project.</p>}
        {empty ? (
          <EmptyState icon={BarChart3} title="Nothing matches these filters" description={`${person?.name || 'No one'} has no jobs or logged hours on ${picked?.name || 'any active or completed project'}.`} action={{ label: 'Clear filters', onClick: () => { setWhich('all'); setWho('all') } }} />
        ) : (<>
        <div className="grid grid-cols-4 gap-4">
          {money ? <>
            <StatCard label={person ? 'Revenue share' : 'Total Revenue'} value={formatMoney(totalRevenue)} />
            <StatCard label="Total Staff Cost" value={formatMoney(totalCost)} />
            <StatCard label="Avg Profit Margin" value={`${Math.round(avgMargin)}%`} />
          </> : <>
            <StatCard label="Jobs done" value={`${doneJobs} / ${allJobs}`} />
            <StatCard label="Time on calls" value={formatMinutes(totalCalls)} />
            <StatCard label="Projects" value={projectAnalysis.length} />
          </>}
          <StatCard label="Hours on jobs" value={`${totalHours}h`} />
        </div>

        <div>
          <h2 className="text-base font-semibold text-surface-900 mb-3">{money ? 'Project Cost Analysis' : 'Projects'}</h2>
          <div className="bg-surface-0 border border-surface-300 rounded-lg shadow-sm overflow-hidden">
            <table data-m-hide={money ? '3 5 7 8' : undefined} className="data-table w-full text-sm">
              <thead>
                <tr>
                  <th className="text-left px-4 py-3">Project</th>
                  <th className="text-left px-4 py-3">Status</th>
                  {money && <>
                    <th className="text-right px-4 py-3">Contract</th>
                    <th className="text-right px-4 py-3">{person ? 'Revenue share' : 'Revenue'}</th>
                    <th className="text-right px-4 py-3">Staff Cost</th>
                    <th className="text-right px-4 py-3">Margin</th>
                  </>}
                  <th className="text-right px-4 py-3">Hours</th>
                  <th className="text-left px-4 py-3">Jobs</th>
                </tr>
              </thead>
              <tbody>
                {projectAnalysis.map(p => (
                  <tr key={p.id} className="">
                    <td className="px-4 py-3">
                      <p className="text-sm font-medium text-surface-800">{p.name}</p>
                      <p className="text-2xs text-surface-400">{p.type} · {p.location}</p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <StatusBadge status={p.status} />
                    </td>
                    {money && <>
                    <td className="px-4 py-3 text-sm font-mono text-surface-700 text-right">{formatMoney(p.contractValue, currencyOf(p))}</td>
                    <td className="px-4 py-3 text-sm font-mono text-success text-right">{formatMoney(p.revenue)}</td>
                    <td className="px-4 py-3 text-sm font-mono text-surface-600 text-right">{formatMoney(p.teamCost)}</td>
                    <td className="px-4 py-3 text-right">
                      <span className={`text-sm font-mono font-semibold ${p.revenue <= 0 ? 'text-surface-400' : p.margin > 50 ? 'text-success' : p.margin > 20 ? 'text-warning' : 'text-danger'}`}>
                        {p.revenue > 0 ? `${Math.round(p.margin)}%` : '—'}
                      </span>
                    </td>
                    </>}
                    <td className="px-4 py-3 text-sm font-mono text-surface-600 text-right">{p.totalHours}h</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-surface-500">{p.completedTasks}/{p.taskCount}</span>
                        <ProgressBar value={p.taskCount > 0 ? (p.completedTasks / p.taskCount) * 100 : 0} className="w-16" />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <div className="flex items-baseline justify-between mb-3"><h2 className="text-base font-semibold text-surface-900">Staff Performance</h2><span className="text-xs text-surface-400">{money ? 'Revenue split by share of hours on paid milestones.' : 'Score reflects jobs completed, timeliness and estimate accuracy.'}</span></div>
          <div className="bg-surface-0 border border-surface-300 rounded-lg shadow-sm overflow-hidden">
            <table data-m-hide={money ? '2 3 4 6 7 8' : '2 3 5'} className="data-table w-full text-sm">
              <thead>
                <tr>
                  <th className="text-left px-4 py-3">Staff</th>
                  <th className="text-left px-4 py-3">Role</th>
                  <th className="text-center px-4 py-3">Jobs</th>
                  <th className="text-center px-4 py-3">Completed</th>
                  <th className="text-center px-4 py-3">On-time %</th>
                  <th className="text-right px-4 py-3">Hours</th>
                  {money ? <>
                    <th className="text-right px-4 py-3">Cost</th>
                    <th className="text-right px-4 py-3">Revenue</th>
                    <th className="text-right px-4 py-3">Profit</th>
                  </> : <th className="text-right px-4 py-3">Calls</th>}
                  <th className="text-left px-4 py-3">Score</th>
                </tr>
              </thead>
              <tbody>
                {staffPerformance.map(s => (
                  <tr key={s.id} className="">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Avatar name={s.name} size="sm" />
                        {money ? <span className="text-sm font-medium text-surface-800">{s.name}</span> : <Link to={`/staff?person=${s.id}`} className="text-sm font-medium text-surface-800 hover:text-primary hover:underline">{s.name}</Link>}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-surface-500">{s.role}</td>
                    <td className="px-4 py-3 text-sm text-surface-700 text-center">{s.tasks}</td>
                    <td className="px-4 py-3 text-sm text-success text-center font-medium">{s.completed}</td>
                    <td className="px-4 py-3 text-sm text-surface-700 text-center">{s.onTimeRate}%</td>
                    <td className="px-4 py-3 text-sm font-mono text-surface-600 text-right">{s.hours}h</td>
                    {money ? <>
                      <td className="px-4 py-3 text-sm font-mono text-surface-600 text-right">{formatMoney(s.cost)}</td>
                      <td className="px-4 py-3 text-sm font-mono text-surface-800 text-right">{formatINR(s.revenue)}</td>
                      <td className={`px-4 py-3 text-sm font-mono font-semibold text-right ${s.profit >= 0 ? 'text-success-dark' : 'text-danger-dark'}`}>{formatINR(s.profit)}</td>
                    </> : <td className="px-4 py-3 text-sm font-mono text-surface-600 text-right">{formatMinutes(s.calls)}</td>}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <ProgressBar value={s.score} className="w-16" />
                        <span className="text-xs font-mono text-surface-600 w-8">{s.score}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        {money && (
          <section aria-label="Job cost estimation">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3"><h2 className="text-base font-semibold text-surface-900">Job cost estimation</h2><span className="text-xs text-surface-400">Hours × the assignee’s hourly rate: estimated against logged so far.</span></div>
            <div className="bg-surface-0 border border-surface-300 rounded-lg shadow-sm overflow-x-auto">
              <table data-m-hide="2 3" className="data-table w-full text-sm">
                <thead><tr><th className="text-left px-4 py-3">Job</th><th className="text-left px-4 py-3">Assignee</th><th className="text-right px-4 py-3">Estimate</th><th className="text-right px-4 py-3">Estimated cost</th><th className="text-right px-4 py-3">Cost so far</th></tr></thead>
                <tbody>
                  {jobCosts.map(j => (
                    <tr key={j.id}>
                      <td className="px-4 py-2.5"><p className="text-surface-800 font-medium">{j.title}</p><p className="text-2xs text-surface-400">{j.project}</p></td>
                      <td className="px-4 py-2.5 text-xs text-surface-500">{j.assignee}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-surface-600">{j.estimate}h</td>
                      <td className="px-4 py-2.5 text-right font-mono text-surface-700">{formatMoney(j.estimatedCost)}</td>
                      <td className={`px-4 py-2.5 text-right font-mono ${j.actualCost > j.estimatedCost ? 'text-danger-dark font-semibold' : 'text-surface-700'}`}>{formatMoney(j.actualCost)}{j.actualCost > j.estimatedCost ? ' · over' : ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
        </>)}
      </div>
    </div>
  )
}
