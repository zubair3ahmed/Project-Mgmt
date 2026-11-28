import { useRef } from 'react'
import { Lock, Plus } from 'lucide-react'
import clsx from 'clsx'
import useStore from '../store/useStore'
import useSlotDrag from '../lib/useSlotDrag'
import { isClosed } from '../lib/access'
import { toMin, toTime, layoutLanes, dayLabel, todayISO, totalHours, slotLabel, projectColor, round } from '../lib/timeSlots'

const HOUR_PX = 52
// a free strip at the right of every day, so a parallel job can always be dragged next to a filled slot
const GUTTER = 14

// One person's time slots across one or more days, handled like meetings in a calendar:
// onSlot adds (click or drag empty time) and onChange saves a slot that was moved or resized.
export default function TimeCalendar({ days, entries, onSlot, onEntry, onChange }) {
  const tasks = useStore(s => s.tasks)
  const projects = useStore(s => s.projects)
  const root = useRef(null)
  const today = todayISO()

  const shown = entries.filter(l => days.includes(l.date) && l.start)
  const from = Math.floor(Math.min(8 * 60, ...shown.map(l => toMin(l.start))) / 60) * 60
  const to = Math.ceil(Math.max(20 * 60, ...shown.map(l => toMin(l.end))) / 60) * 60
  const hours = Array.from({ length: (to - from) / 60 }, (_, i) => from + i * 60)
  const y = min => ((min - from) / 60) * HOUR_PX

  const { drag, begin, tapped, clickAllowed } = useSlotDrag({ root, from, to, hourPx: HOUR_PX, today, onSlot, onChange })

  return (
    <div ref={root} className={clsx('bg-surface-0 border border-surface-300 rounded-lg shadow-sm overflow-hidden select-none [-webkit-touch-callout:none]', drag && (drag.kind === 'move' ? '[&_*]:!cursor-grabbing' : drag.kind === 'create' ? '[&_*]:!cursor-crosshair' : '[&_*]:!cursor-ns-resize'))}>
      <div className="flex border-b border-surface-200 bg-surface-100">
        <div className="w-14 shrink-0" />
        {days.map(date => {
          const total = totalHours(entries.filter(l => l.date === date))
          return (
            <div key={date} className="flex-1 min-w-0 flex items-center justify-between gap-1 px-2 py-2 border-l border-surface-200">
              <div className="min-w-0">
                <p className={clsx('text-xs font-semibold truncate', date === today ? 'text-brand-700' : 'text-surface-900')}>{dayLabel(date, { weekday: 'short', day: 'numeric', month: 'short' })}</p>
                <p className="text-2xs text-surface-500 font-mono">{total ? `${total}h` : 'No time'}</p>
              </div>
              {onSlot && date <= today && (
                <button type="button" onClick={() => onSlot({ date })} aria-label={`Log time on ${dayLabel(date, { weekday: 'long', day: 'numeric', month: 'long' })}`} title="Log time on this day" className="w-7 h-7 shrink-0 flex items-center justify-center rounded-md text-surface-500 hover:bg-surface-0 hover:text-brand-700">
                  <Plus size={14} />
                </button>
              )}
            </div>
          )
        })}
      </div>

      <div className="flex pt-2">
        <div className="w-14 shrink-0 relative" style={{ height: y(to) }}>
          {hours.map(h => <span key={h} className="absolute right-2 -translate-y-1/2 text-2xs font-mono text-surface-400" style={{ top: y(h) }}>{toTime(h)}</span>)}
        </div>
        {days.map(date => {
          const open = !!onSlot && date <= today
          const placed = layoutLanes(shown.filter(l => l.date === date))
          const preview = drag?.date === date ? drag : null
          return (
            <div
              key={date}
              data-day={date}
              className={clsx('relative flex-1 min-w-0 border-l border-surface-200', open && 'cursor-crosshair', date > today && 'bg-surface-50')}
              style={{ height: y(to) }}
              onPointerDown={e => { if (open && e.target === e.currentTarget) begin(e, { kind: 'create', date }) }}
              onClick={e => { if (open && e.target === e.currentTarget) tapped(e, date) }}
            >
              {hours.map(h => <div key={h} className="absolute inset-x-0 border-t border-surface-200 pointer-events-none" style={{ top: y(h) }} />)}
              {placed.map(({ log, lane, lanes }) => {
                const job = tasks.find(t => t.id === log.taskId)
                const project = projects.find(p => p.id === log.projectId)
                const color = projectColor(projects, log.projectId)
                const height = y(toMin(log.end)) - y(toMin(log.start)) - 2
                const width = `calc((100% - ${GUTTER + 2}px) / ${lanes})`
                const editable = !!onChange && !isClosed(project)
                const grab = kind => e => { e.stopPropagation(); begin(e, { kind, date, log }) }
                return (
                  <div key={log.id} className={clsx('absolute group', drag?.log?.id === log.id && 'opacity-40')} style={{ top: y(toMin(log.start)) + 1, height, left: `calc(2px + ${width} * ${lane})`, width }}>
                    <button
                      type="button"
                      data-entry={log.id}
                      onPointerDown={editable ? grab('move') : undefined}
                      onClick={() => { if (clickAllowed()) onEntry(log) }}
                      title={`${job?.title || 'Deleted job'}\n${project?.name || ''}\n${slotLabel(log)} · ${log.hours}h`}
                      aria-label={`${job?.title || 'Deleted job'}, ${dayLabel(log.date, { day: 'numeric', month: 'long' })}, ${log.start} to ${log.end}`}
                      className={clsx('w-full h-full overflow-hidden rounded-md border px-1.5 py-0.5 flex flex-col items-start justify-start text-left hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600', editable && 'cursor-grab')}
                      style={{ borderColor: color, background: `color-mix(in srgb, ${color} 12%, white)`, marginRight: 2 }}
                    >
                      <span className={clsx('text-2xs font-semibold leading-tight text-surface-900 break-words', height < 48 ? 'line-clamp-1' : 'line-clamp-2')}>
                        {isClosed(project) && <Lock size={9} className="inline mr-1 -mt-px" />}{job?.title || 'Deleted job'}
                      </span>
                      {/* side-by-side slots in a week are narrow, so start and end go on their own lines */}
                      {lanes > 1 && days.length > 1
                        ? height >= 48 && <span className="text-2xs font-mono leading-tight text-surface-600">{log.start}<br />{log.end}</span>
                        : height >= 34 && <span className="text-2xs font-mono text-surface-600 truncate max-w-full">{slotLabel(log)}</span>}
                      {height >= 74 && (lanes === 1 || days.length === 1) && <span className="text-2xs text-surface-500 truncate max-w-full">{project?.name}</span>}
                    </button>
                    {editable && (
                      <>
                        {/* drag either edge to change when the slot starts or ends */}
                        <span data-resize="start" aria-hidden="true" onPointerDown={grab('start')} className="absolute inset-x-1 top-0 h-1.5 cursor-ns-resize touch-none" />
                        <span data-resize="end" aria-hidden="true" onPointerDown={grab('end')} className="absolute inset-x-1 bottom-0 h-2 max-md:h-3 flex items-end justify-center pb-px cursor-ns-resize touch-none">
                          <span className="w-6 h-0.5 rounded-full opacity-0 group-hover:opacity-70 max-md:opacity-70" style={{ background: color }} />
                        </span>
                      </>
                    )}
                    {open && (
                      <button type="button" onClick={() => onSlot({ date, start: log.start, end: log.end })} aria-label={`Add a parallel job from ${log.start} to ${log.end}`} title="Add a parallel job in this slot"
                        className="absolute bottom-2 right-1 w-5 h-5 flex items-center justify-center rounded-sm border border-surface-300 bg-surface-0 text-brand-700 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 max-md:opacity-100">
                        <Plus size={12} />
                      </button>
                    )}
                  </div>
                )
              })}
              {preview && (
                <div data-preview className="absolute inset-x-1 z-10 overflow-hidden rounded-md border-2 border-brand-600 bg-brand-100/80 shadow-md pointer-events-none px-1.5 py-0.5 text-2xs font-mono font-semibold leading-tight text-brand-800" style={{ top: y(preview.start), height: y(preview.end) - y(preview.start) }}>
                  {toTime(preview.start)}–{toTime(preview.end)}
                  {preview.end - preview.start >= 60 && <span className="block font-normal">{round((preview.end - preview.start) / 60)}h</span>}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
