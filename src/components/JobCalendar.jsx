import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import clsx from 'clsx'
import { Button } from './FormField'
import IconButton from './IconButton'
import SegmentedControl from './SegmentedControl'
import Avatar from './Avatar'
import { StatusBadge } from './Badge'
import { addDays, dayLabel, todayISO, weekOf } from '../lib/timeSlots'
import { jobLogs } from '../lib/calls'

// Jobs by day or week, without times. A job shows on the day it is due and on days time was logged on it.
// Today also shows every job being worked on (in progress or in review), whenever it is due.
export default function JobCalendar({ tasks, projects, staff, timeLogs, showPerson, onOpen }) {
  const [mode, setMode] = useState(() => (window.matchMedia('(max-width: 767px)').matches ? 'day' : 'week'))
  const [date, setDate] = useState(todayISO)
  const today = todayISO()
  const days = mode === 'week' ? weekOf(date) : [date]
  const worked = new Set(jobLogs(timeLogs).map(l => `${l.taskId} ${l.date}`))

  const jobsOn = day => tasks
    .map(t => ({ task: t, due: t.dueDate === day, worked: worked.has(`${t.id} ${day}`), doing: day === today && (t.status === 'in-progress' || t.status === 'review') }))
    .filter(j => j.due || j.worked || j.doing)

  const shown = days.map(day => ({ day, jobs: jobsOn(day) }))
  const empty = shown.every(d => !d.jobs.length)
  // somewhere to go when the period has nothing: the next due job, else the latest past one
  const dates = tasks.map(t => t.dueDate).filter(Boolean).sort()
  const jump = dates.find(d => d > days[days.length - 1]) || dates.filter(d => d < days[0]).pop()
  const overdue = tasks.filter(t => t.status !== 'done' && t.dueDate && t.dueDate < today).length
  const step = n => setDate(addDays(date, n * (mode === 'week' ? 7 : 1)))
  const unit = mode === 'week' ? 'week' : 'day'
  const title = mode === 'week'
    ? `${dayLabel(days[0], { day: 'numeric', month: 'short' })} – ${dayLabel(days[6], { day: 'numeric', month: 'short', year: 'numeric' })}`
    : dayLabel(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  const card = ({ task, due, worked: logged, doing }) => {
    const assignee = staff.find(s => s.id === task.assigneeId)
    const late = (due || doing) && task.status !== 'done' && task.dueDate && task.dueDate < today
    return (
      <li key={task.id}>
        <button type="button" data-job={task.id} onClick={() => onOpen(task.id)} className="w-full text-left rounded-md border border-surface-300 bg-surface-0 p-2 hover:border-surface-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600">
          <span className="block text-sm font-medium text-surface-800 leading-snug break-words">{task.title}</span>
          <span className="block text-xs text-surface-500 mt-0.5 truncate">{projects.find(p => p.id === task.projectId)?.name}</span>
          <span className="flex flex-wrap items-center gap-1.5 mt-1.5">
            <StatusBadge status={task.status} />
            <span className={clsx('text-2xs font-semibold', late ? 'text-danger-dark' : 'text-surface-500')}>{[late ? `Overdue${due ? '' : `, due ${dayLabel(task.dueDate, { day: 'numeric', month: 'short' })}`}` : due ? 'Due' : doing && task.dueDate && `Due ${dayLabel(task.dueDate, { day: 'numeric', month: 'short' })}`, logged && 'Worked on'].filter(Boolean).join(' · ')}</span>
          </span>
          {showPerson && assignee && (
            <span className="flex items-center gap-1.5 mt-1.5 text-xs text-surface-600"><Avatar name={assignee.name} size="sm" interactive={false} /> <span className="truncate">{assignee.name}</span></span>
          )}
        </button>
      </li>
    )
  }

  return (
    <div className="space-y-3" data-job-calendar={mode}>
      <div className="flex flex-wrap items-center gap-2">
        <SegmentedControl label="Calendar range" options={[['day', 'Day'], ['week', 'Week']]} value={mode} onChange={setMode} />
        <Button variant="secondary" size="sm" onClick={() => setDate(today)}>Today</Button>
        <IconButton aria-label={`Previous ${unit}`} label={`Previous ${unit}`} onClick={() => step(-1)}><ChevronLeft size={16} /></IconButton>
        <IconButton aria-label={`Next ${unit}`} label={`Next ${unit}`} onClick={() => step(1)}><ChevronRight size={16} /></IconButton>
        <h2 className="text-sm font-semibold text-surface-900" aria-live="polite">{title}</h2>
        {overdue > 0 && <p className="ml-auto text-xs font-semibold text-danger-dark">{overdue} overdue job{overdue > 1 ? 's' : ''}</p>}
      </div>

      {empty && (
        <p className="text-sm text-surface-500">
          No jobs for {mode === 'week' ? 'this week' : 'this day'}.
          {jump && <> <button type="button" onClick={() => setDate(jump)} className="font-semibold text-brand-700 hover:underline">Go to {dayLabel(jump, { day: 'numeric', month: 'short' })}</button></>}
        </p>
      )}

      <div className={clsx(mode === 'week' ? 'grid grid-cols-1 md:grid-cols-7 gap-2' : 'max-w-xl')}>
        {shown.map(({ day, jobs }) => (
          <section key={day} data-day={day} className={clsx('rounded-lg border bg-surface-50 p-2 min-w-0 md:min-h-40', day === today ? 'border-brand-600' : 'border-surface-300', mode === 'week' && !jobs.length && 'max-md:hidden')}>
            <h3 className={clsx('text-xs font-semibold mb-2', day === today ? 'text-brand-700' : 'text-surface-600')}>
              {dayLabel(day, { weekday: 'short', day: 'numeric' })}{day === today && ' · Today'}
            </h3>
            <ul className="space-y-2">{jobs.map(card)}</ul>
            {!jobs.length && mode === 'day' && <p className="text-xs text-surface-500">Nothing here.</p>}
          </section>
        ))}
      </div>
    </div>
  )
}
