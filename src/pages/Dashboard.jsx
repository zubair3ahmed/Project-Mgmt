import MilestoneProgress from '../components/MilestoneProgress'
import { formatMoney, toBase } from '../lib/money'
import Tabs from '../components/Tabs'
import PeriodFilter from '../components/PeriodFilter'
import PaymentBadge from '../components/PaymentBadge'
import { DEPARTMENTS } from '../lib/departments'
import { departmentTotals } from '../lib/departmentMoney'
import { defaultPeriod, periodLabel } from '../lib/period'
import { jobLogs, callMinutes, formatMinutes } from '../lib/calls'
import { useState } from 'react'
import EmptyState from '../components/EmptyState'
import { Rocket } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ArrowRight, AlertTriangle } from 'lucide-react'
import Header from '../components/Header'
import StatCard from '../components/StatCard'
import { StatusBadge, Badge, CountBadge, toneForStatus } from '../components/Badge'
import Avatar from '../components/Avatar'
import { AnimatedNumber, BarChart, Donut } from '../components/charts'
import useStore from '../store/useStore'
import useAuth from '../store/useAuth'
import MemberDashboard from './MemberDashboard'


const STATUS_SERIES = [
  { key: 'backlog', label: 'Backlog', color: '#d0d5dd' },
  { key: 'todo', label: 'To Do', color: '#98a2b3' },
  { key: 'in-progress', label: 'In Progress', color: '#1570ef' },
  { key: 'review', label: 'Review', color: '#dc6803' },
  { key: 'done', label: 'Done', color: '#079455' },
]

const dayDiff = d => Math.round((new Date(d + 'T00:00:00') - new Date(new Date().toDateString())) / 86400000)

function Section({ title, to, children, className = '' }) {
  return (
    <section className={`bg-surface-0 border border-surface-300 rounded-lg shadow-sm ${className}`}>
      <div className="flex items-center justify-between px-5 pt-5">
        <h2 className="text-base font-semibold text-surface-900">{title}</h2>
        {to && (
          <Link to={to} className="text-sm text-brand-700 font-medium flex items-center gap-1 hover:underline underline-offset-2">
            View all <ArrowRight size={14} />
          </Link>
        )}
      </div>
      <div className="p-5">{children}</div>
    </section>
  )
}

// One department at a time: a mixed view does not help the admin, so there is no "all" tab.
function AdminDashboard() {
  const allProjects = useStore(s => s.projects)
  const allTasks = useStore(s => s.tasks)
  const staff = useStore(s => s.staff)
  const milestones = useStore(s => s.milestones)
  const timeLogs = useStore(s => s.timeLogs)
  const [department, setDepartment] = useState(() => { try { return sessionStorage.getItem('structflow-department') || 'RCC' } catch { return 'RCC' } })
  const [period, setPeriod] = useState(defaultPeriod)
  const choose = d => { setDepartment(d); try { sessionStorage.setItem('structflow-department', d) } catch { /* private mode */ } }

  const tasks = allTasks.filter(t => t.department === department)
  const projectIds = new Set(tasks.map(t => t.projectId))
  const projects = allProjects.filter(p => projectIds.has(p.id))
  const team = staff.filter(s => s.status === 'active' && s.department === department)
  const teamIds = new Set(team.map(s => s.id))

  const activeProjects = projects.filter(p => p.status === 'in-progress')
  const doneCount = tasks.filter(t => t.status === 'done').length
  const open = tasks.filter(t => t.status !== 'done')
  const overdue = open.filter(t => t.dueDate && dayDiff(t.dueDate) < 0)
  // the money figures are the department amounts finance entered on each milestone, in rupees
  const money = departmentTotals(milestones, allProjects, department, period)
  const donePct = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0

  const statusData = STATUS_SERIES.map(s => ({ ...s, value: tasks.filter(t => t.status === s.key).length }))

  const byDate = {}
  jobLogs(timeLogs).filter(l => tasks.some(t => t.id === l.taskId)).forEach(l => { byDate[l.date] = (byDate[l.date] || 0) + l.hours })
  const hoursData = Object.keys(byDate).sort().slice(-7).map(d => ({
    label: new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
    value: byDate[d],
  }))
  const totalHours = hoursData.reduce((s, d) => s + d.value, 0)
  const onCalls = callMinutes(timeLogs.filter(l => teamIds.has(l.staffId)))

  const rank = t => (t.dueDate && dayDiff(t.dueDate) < 0 ? 0 : 1) * 10 + ({ urgent: 0, high: 1, medium: 2, low: 3 }[t.priority] ?? 4)
  const attention = [...open].sort((a, b) => rank(a) - rank(b) || (a.dueDate || '9').localeCompare(b.dueDate || '9')).slice(0, 5)
  const upcoming = milestones.filter(m => m.status !== 'completed' && tasks.some(t => t.milestoneId === m.id)).sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 3)

  if (allProjects.length === 0 && allTasks.length === 0) {
    return (
      <div className="flex flex-col h-full">
        <Header title="Dashboard" subtitle={new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })} />
        <div className="flex-1 overflow-y-auto p-6">
          <EmptyState icon={Rocket} title="Your workspace is ready"
            description="Numbers, charts and what needs attention appear here once there is work to track. Three steps get you started."
            steps={[
              { title: 'Add your team', desc: 'Engineers, drafters and managers who will pick up jobs.', label: 'Add staff', to: '/staff' },
              { title: 'Create a project', desc: 'One typed line is enough: name, client and duration.', label: 'New project', to: '/projects' },
              { title: 'Create a job', desc: 'Link it to a milestone so the milestone can be invoiced when its jobs are done.', label: 'New job', to: '/jobs' },
            ]} />
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      <Header title="Dashboard" subtitle={new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })} />
      <div className="flex-1 overflow-y-auto p-6">
        <div className="flex flex-col gap-6">
          {/* one row: the department tabs, and the period that revenue is counted over */}
          <div data-tour="departments" className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-surface-200 max-md:pb-2">
            <Tabs bare active={department} onChange={choose} tabs={DEPARTMENTS.map(d => ({ id: d, label: d, count: allTasks.filter(t => t.department === d && t.status !== 'done').length, tone: d === department ? 'brand' : 'gray' }))} />
            <PeriodFilter value={period} onChange={setPeriod} />
          </div>

          <div data-tour="kpis" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Revenue collected" value={<span data-money="collected"><AnimatedNumber value={money.collected} format={formatMoney} /></span>} sub={`${department} · ${periodLabel(period)}`} />
            <StatCard label="Cost" value={<span data-money="cost"><AnimatedNumber value={money.cost} format={formatMoney} /></span>} sub="All milestones" />
            <StatCard label="Receivables" value={<span data-money="receivables"><AnimatedNumber value={money.receivables} format={formatMoney} /></span>} sub="Not yet paid" />
            <StatCard label="Profit margin" value={<span data-money="margin">{money.margin === null ? '—' : <AnimatedNumber value={money.margin} format={n => `${Math.round(n)}%`} />}</span>} sub={money.margin === null ? 'No figures yet' : `${formatMoney(money.revenue - money.cost)} on ${formatMoney(money.revenue)}`} />
          </div>
          <p className="-mt-3 text-xs text-surface-500">From the {department} figures finance enters on each milestone, in rupees. Collected follows the period above; cost, receivables and margin cover all milestones.</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard label="Active projects" value={<AnimatedNumber value={activeProjects.length} />} sub={`${projects.length} with ${department} jobs`} />
            <StatCard label="Open jobs" value={<AnimatedNumber value={open.length} />} sub={overdue.length ? `${overdue.length} overdue` : 'None overdue'} />
            <StatCard label="Jobs completed" value={<AnimatedNumber value={donePct} format={n => `${Math.round(n)}%`} />} sub={`${doneCount} of ${tasks.length}`} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-5 gap-6">
            <Section title="Job status" className="xl:col-span-2">
              <div className="flex items-center gap-6">
                <Donut data={statusData} centerValue={tasks.length} centerLabel="jobs" />
                <ul className="flex-1 flex flex-col gap-3">
                  {statusData.map(s => (
                    <li key={s.key} className="flex items-center gap-3 text-sm">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: s.color }} />
                      <span className="text-surface-600 flex-1">{s.label}</span>
                      <CountBadge count={s.value} tone={toneForStatus(s.key)} />
                    </li>
                  ))}
                </ul>
              </div>
            </Section>

            <Section title="Hours logged" to="/time-log" className="xl:col-span-3">
              <p className="text-sm text-surface-500 -mt-2 mb-4">
                <span className="text-surface-900 font-semibold">{totalHours}h</span> across the last {hoursData.length} days with time logged · {team.length} team member{team.length === 1 ? '' : 's'} · {formatMinutes(onCalls)} on calls
              </p>
              {hoursData.length ? <BarChart data={hoursData} /> : <p className="text-sm text-surface-500 py-10 text-center">No time logged yet</p>}
            </Section>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            <Section title="Needs attention" to="/jobs" className="lg:col-span-3">
              {overdue.length > 0 && (
                <div className="flex items-center gap-2 text-sm text-danger-dark mb-4">
                  <AlertTriangle size={16} /> {overdue.length} job{overdue.length > 1 ? 's are' : ' is'} past due
                </div>
              )}
              <ul className="flex flex-col divide-y divide-surface-100 -my-3">
                {attention.map(t => {
                  const a = staff.find(s => s.id === t.assigneeId)
                  const d = t.dueDate ? dayDiff(t.dueDate) : null
                  return (
                    <li key={t.id} className="flex items-center gap-4 py-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-surface-900 truncate">{t.title}</p>
                        <p className="text-xs text-surface-500 truncate">{projects.find(p => p.id === t.projectId)?.name}</p>
                      </div>
                      {d !== null && (
                        <Badge tone={d < 0 ? 'error' : d <= 3 ? 'warning' : 'gray'} dot={false}>
                          {d < 0 ? `${-d}d overdue` : d === 0 ? 'Due today' : `Due in ${d}d`}
                        </Badge>
                      )}
                      {a && <Avatar name={a.name} size="sm" />}
                    </li>
                  )
                })}
                {attention.length === 0 && <li className="py-6 text-sm text-surface-500 text-center">No open {department} jobs</li>}
              </ul>
            </Section>

            <Section title="Upcoming milestones" to="/milestones" className="lg:col-span-2">
              <ul className="flex flex-col gap-4">
                {upcoming.length === 0 && <li className="py-6 text-sm text-surface-500 text-center">No upcoming milestones with {department} jobs</li>}
                {upcoming.map(m => (
                  <li key={m.id} className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-surface-900 truncate">{m.name}</p>
                      <p className="text-xs text-surface-500">{projects.find(p => p.id === m.projectId)?.name} · {new Date(m.dueDate + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</p>
                    </div>
                    <PaymentBadge status={m.paymentStatus} />
                  </li>
                ))}
              </ul>
            </Section>
          </div>

          <Section title="Active projects" to="/projects">
            <ul className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {activeProjects.length === 0 && <li className="text-sm text-surface-500">No active projects with {department} jobs</li>}
              {activeProjects.map(p => (
                <li key={p.id}>
                  <Link to={`/projects/${p.id}`} className="block group">
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-surface-900 truncate group-hover:text-brand-700">{p.name}</p>
                        <p className="text-xs text-surface-500">{p.location}</p>
                      </div>
                    </div>
                    <MilestoneProgress project={p} compact />
                  </Link>
                </li>
              ))}
            </ul>
          </Section>
        </div>
      </div>
    </div>
  )
}

export default function Dashboard() {
  const role = useAuth(s => s.user?.role)
  return role === 'admin' ? <AdminDashboard /> : <MemberDashboard />
}
