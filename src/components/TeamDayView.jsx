import { Lock } from 'lucide-react'
import Avatar from './Avatar'
import useStore from '../store/useStore'
import { isClosed } from '../lib/access'
import { toMin, toTime, layoutLanes, totalHours, clockHours, slotLabel, projectColor } from '../lib/timeSlots'

const HOUR_PX = 72
const LANE_PX = 40

// Admin view of one day: a row per person, showing which job holds each time slot. View only.
export default function TeamDayView({ date, people, entries, onPerson, onEntry }) {
  const tasks = useStore(s => s.tasks)
  const projects = useStore(s => s.projects)
  const day = entries.filter(l => l.date === date)
  const from = Math.floor(Math.min(8 * 60, ...day.filter(l => l.start).map(l => toMin(l.start))) / 60) * 60
  const to = Math.ceil(Math.max(19 * 60, ...day.filter(l => l.start).map(l => toMin(l.end))) / 60) * 60
  const hours = Array.from({ length: (to - from) / 60 }, (_, i) => from + i * 60)
  const x = min => ((min - from) / 60) * HOUR_PX
  const width = x(to)

  return (
    <div className="bg-surface-0 border border-surface-300 rounded-lg shadow-sm overflow-x-auto">
      <div className="min-w-fit">
        <div className="flex bg-surface-100 border-b border-surface-200">
          <div className="sticky left-0 z-10 w-36 sm:w-56 shrink-0 bg-surface-100 px-3 py-2 text-xs font-semibold text-surface-700 border-r border-surface-200">Staff</div>
          <div className="relative h-8" style={{ width }}>
            {hours.map(h => <span key={h} className="absolute top-2 pl-1 text-2xs font-mono text-surface-500" style={{ left: x(h) }}>{toTime(h)}</span>)}
          </div>
        </div>
        {people.map(person => {
          const mine = day.filter(l => l.staffId === person.id)
          const placed = layoutLanes(mine)
          const lanes = Math.max(1, ...placed.map(p => p.lanes))
          const total = totalHours(mine)
          const clock = clockHours(mine)
          return (
            <div key={person.id} data-person={person.id} className="flex border-b border-surface-200 last:border-b-0">
              <div className="sticky left-0 z-10 w-36 sm:w-56 shrink-0 bg-surface-0 border-r border-surface-200 flex items-center gap-2 px-3 py-2">
                <span className="max-sm:hidden"><Avatar name={person.name} size="sm" /></span>
                <button type="button" onClick={() => onPerson(person.id)} className="min-w-0 text-left group" title={`See ${person.name}’s week`}>
                  <span className="block text-sm font-medium text-surface-800 truncate group-hover:text-brand-700 group-hover:underline">{person.name}</span>
                  <span className="block text-2xs text-surface-500 truncate">{total ? `${total}h logged${clock < total ? ` · ${clock}h clock` : ''}` : 'Nothing logged'}</span>
                </button>
              </div>
              <div className="relative shrink-0" style={{ width, height: lanes * LANE_PX + 8 }}>
                {hours.map(h => <div key={h} className="absolute inset-y-0 border-l border-surface-200" style={{ left: x(h) }} />)}
                {placed.map(({ log, lane }) => {
                  const job = tasks.find(t => t.id === log.taskId)
                  const project = projects.find(p => p.id === log.projectId)
                  const color = projectColor(projects, log.projectId)
                  return (
                    <button key={log.id} type="button" data-entry={log.id} onClick={() => onEntry(log)}
                      title={`${job?.title || 'Deleted job'}\n${project?.name || ''}\n${slotLabel(log)} · ${log.hours}h`}
                      aria-label={`${person.name}: ${job?.title || 'Deleted job'}, ${log.start} to ${log.end}`}
                      className="absolute overflow-hidden rounded-md border px-1.5 flex flex-col items-start justify-center text-left hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                      style={{ left: x(toMin(log.start)) + 1, width: x(toMin(log.end)) - x(toMin(log.start)) - 2, top: 4 + lane * LANE_PX, height: LANE_PX - 4, borderColor: color, background: `color-mix(in srgb, ${color} 12%, white)` }}>
                      <span className="w-full truncate text-2xs font-semibold leading-tight text-surface-900">{isClosed(project) && <Lock size={9} className="inline mr-1 -mt-px" />}{job?.title || 'Deleted job'}</span>
                      <span className="w-full truncate text-2xs font-mono leading-tight text-surface-600">{slotLabel(log)}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
        {people.length === 0 && <p className="text-sm text-surface-500 text-center py-8">No team members yet.</p>}
      </div>
    </div>
  )
}
