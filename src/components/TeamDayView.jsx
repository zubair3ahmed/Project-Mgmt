import { useRef } from 'react'
import { Lock } from 'lucide-react'
import clsx from 'clsx'
import Avatar from './Avatar'
import useStore from '../store/useStore'
import { isClosed } from '../lib/access'
import useSlotDrag from '../lib/useSlotDrag'
import { toMin, toTime, layoutLanes, totalHours, clockHours, slotLabel, projectColor, todayISO, round } from '../lib/timeSlots'

const HOUR_PX = 72
const LANE_PX = 40
// a free strip under each person's slots, so a parallel job can always be dragged next to a filled one
const GUTTER = 14

// Admin view of one day: a row per person, showing which job holds each time slot.
// onSlot adds for the person whose row was clicked or dragged; onChange saves a moved or resized slot.
export default function TeamDayView({ date, people, entries, onPerson, onEntry, onSlot, onChange }) {
  const root = useRef(null)
  const today = todayISO()
  const open = !!onSlot && date <= today
  const tasks = useStore(s => s.tasks)
  const projects = useStore(s => s.projects)
  const day = entries.filter(l => l.date === date)
  const from = Math.floor(Math.min(8 * 60, ...day.filter(l => l.start).map(l => toMin(l.start))) / 60) * 60
  const to = Math.ceil(Math.max(19 * 60, ...day.filter(l => l.start).map(l => toMin(l.end))) / 60) * 60
  const hours = Array.from({ length: (to - from) / 60 }, (_, i) => from + i * 60)
  const x = min => ((min - from) / 60) * HOUR_PX
  const width = x(to)

  const { drag, begin, tapped, clickAllowed } = useSlotDrag({
    root, axis: 'x', from, to, hourPx: HOUR_PX, today, onChange,
    onSlot: (slot, staffId) => onSlot({ ...slot, staffId }),
  })

  return (
    <div ref={root} className={clsx('bg-surface-0 border border-surface-300 rounded-lg shadow-sm overflow-x-auto select-none [-webkit-touch-callout:none]', drag && (drag.kind === 'move' ? '[&_*]:!cursor-grabbing' : drag.kind === 'create' ? '[&_*]:!cursor-crosshair' : '[&_*]:!cursor-ew-resize'))}>
      <div className="min-w-fit">
        <div className="flex bg-surface-100 border-b border-surface-200">
          <div data-pinned className="sticky left-0 z-20 w-36 sm:w-56 shrink-0 bg-surface-100 px-3 py-2 text-xs font-semibold text-surface-700 border-r border-surface-200">Staff</div>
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
          const preview = drag?.lane === person.id ? drag : null
          return (
            <div key={person.id} data-person={person.id} className="flex border-b border-surface-200 last:border-b-0">
              <div className="sticky left-0 z-20 w-36 sm:w-56 shrink-0 bg-surface-0 border-r border-surface-200 flex items-center gap-2 px-3 py-2">
                <span className="max-sm:hidden"><Avatar name={person.name} size="sm" /></span>
                <button type="button" onClick={() => onPerson(person.id)} className="min-w-0 text-left group" title={`See ${person.name}’s week`}>
                  <span className="block text-sm font-medium text-surface-800 truncate group-hover:text-brand-700 group-hover:underline">{person.name}</span>
                  <span className="block text-2xs text-surface-500 truncate">{total ? `${total}h logged${clock < total ? ` · ${clock}h clock` : ''}` : 'Nothing logged'}</span>
                </button>
              </div>
              <div
                data-day={date}
                data-lane={person.id}
                className={clsx('relative shrink-0', open && 'cursor-crosshair')}
                style={{ width, height: lanes * LANE_PX + 8 + (open ? GUTTER : 0) }}
                onPointerDown={e => { if (open && e.target === e.currentTarget) begin(e, { kind: 'create', date, lane: person.id }) }}
                onClick={e => { if (open && e.target === e.currentTarget) tapped(e, date, person.id) }}
              >
                {hours.map(h => <div key={h} className="absolute inset-y-0 border-l border-surface-200 pointer-events-none" style={{ left: x(h) }} />)}
                {placed.map(({ log, lane }) => {
                  const job = tasks.find(t => t.id === log.taskId)
                  const project = projects.find(p => p.id === log.projectId)
                  const color = projectColor(projects, log.projectId)
                  const editable = !!onChange && !isClosed(project)
                  const grab = kind => e => { e.stopPropagation(); begin(e, { kind, date, lane: person.id, log }) }
                  return (
                    <div key={log.id} className={clsx('absolute group', drag?.log?.id === log.id && 'opacity-40')} style={{ left: x(toMin(log.start)) + 1, width: x(toMin(log.end)) - x(toMin(log.start)) - 2, top: 4 + lane * LANE_PX, height: LANE_PX - 4 }}>
                      <button type="button" data-entry={log.id}
                        onPointerDown={editable ? grab('move') : undefined}
                        onClick={() => { if (clickAllowed()) onEntry(log) }}
                        title={`${job?.title || 'Deleted job'}\n${project?.name || ''}\n${slotLabel(log)} · ${log.hours}h`}
                        aria-label={`${person.name}: ${job?.title || 'Deleted job'}, ${log.start} to ${log.end}`}
                        className={clsx('w-full h-full overflow-hidden rounded-md border px-1.5 flex flex-col items-start justify-center text-left hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600', editable && 'cursor-grab')}
                        style={{ borderColor: color, background: `color-mix(in srgb, ${color} 12%, white)` }}>
                        <span className="w-full truncate text-2xs font-semibold leading-tight text-surface-900">{isClosed(project) && <Lock size={9} className="inline mr-1 -mt-px" />}{job?.title || 'Deleted job'}</span>
                        <span className="w-full truncate text-2xs font-mono leading-tight text-surface-600">{slotLabel(log)}</span>
                      </button>
                      {editable && ['start', 'end'].map(edge => (
                        // drag either side to change when the slot starts or ends
                        <span key={edge} data-resize={edge} aria-hidden="true" onPointerDown={grab(edge)}
                          className={clsx('absolute inset-y-1 w-1.5 max-md:w-2.5 flex items-center justify-center cursor-ew-resize touch-none', edge === 'start' ? 'left-0' : 'right-0')}>
                          <span className="w-0.5 h-3 rounded-full opacity-0 group-hover:opacity-70 max-md:opacity-70" style={{ background: color }} />
                        </span>
                      ))}
                    </div>
                  )
                })}
                {preview && (
                  <div data-preview className="absolute inset-y-1 z-10 flex items-center rounded-md border-2 border-brand-600 bg-brand-100/80 shadow-md pointer-events-none px-1.5 whitespace-nowrap text-2xs font-mono font-semibold text-brand-800" style={{ left: x(preview.start), minWidth: x(preview.end) - x(preview.start), width: x(preview.end) - x(preview.start) }}>
                    {toTime(preview.start)}–{toTime(preview.end)}
                    {preview.end - preview.start >= 120 && <span className="ml-1 font-normal">· {round((preview.end - preview.start) / 60)}h</span>}
                  </div>
                )}
              </div>
            </div>
          )
        })}
        {people.length === 0 && <p className="text-sm text-surface-500 text-center py-8">No team members yet.</p>}
      </div>
    </div>
  )
}
