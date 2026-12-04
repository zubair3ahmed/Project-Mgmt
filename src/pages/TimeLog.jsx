import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { PhoneForwarded, CalendarDays, ChevronLeft, ChevronRight, Clock, List, Lock, Plus, Pencil, Trash2 } from 'lucide-react'
import clsx from 'clsx'
import Header from '../components/Header'
import Avatar from '../components/Avatar'
import Modal from '../components/Modal'
import EmptyState from '../components/EmptyState'
import TimeCalendar from '../components/TimeCalendar'
import TeamDayView from '../components/TeamDayView'
import CallLog from '../components/CallLog'
import MissedCallModal from '../components/MissedCallModal'
import { jobLogs, callMinutes, formatMinutes } from '../lib/calls'
import { Button, Select } from '../components/FormField'
import useStore from '../store/useStore'
import useQuickAdd from '../store/useQuickAdd'
import useToast from '../store/useToast'
import { useAccess, useCanLogHours, isClosed } from '../lib/access'
import { deleteTimeLogWithConfirm } from '../lib/deleteTimeLog'
import { notifyBooked } from '../lib/notifyBooked'
import { addDays, weekOf, todayISO, dayLabel, totalHours, slotLabel, projectColor, round, toMin, checkSlot, slotConflicts, slotHours } from '../lib/timeSlots'

const narrow = () => window.matchMedia('(max-width: 767px)')

function useIsNarrow() {
  const [is, setIs] = useState(() => narrow().matches)
  useEffect(() => {
    const mq = narrow()
    const on = () => setIs(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return is
}

function Segmented({ label, value, onChange, options }) {
  return (
    <div className="flex items-center border border-surface-300 rounded-md overflow-hidden bg-surface-0" role="group" aria-label={label}>
      {options.map(([id, text, Icon]) => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}
          className={clsx('h-8 px-3 flex items-center gap-1.5 text-xs font-semibold', value === id ? 'bg-surface-200 text-surface-900' : 'text-surface-500 hover:text-surface-800')}>
          {Icon && <Icon size={14} />}{text}
        </button>
      ))}
    </div>
  )
}

export default function TimeLog() {
  const allLogs = useStore(s => s.timeLogs)
  const tasks = useStore(s => s.tasks)
  const staff = useStore(s => s.staff)
  const projects = useStore(s => s.projects)
  const logHours = useQuickAdd(s => s.logHours)
  const { isAdmin, staffId, myProjects } = useAccess()
  const canLogAny = useCanLogHours()
  const isNarrow = useIsNarrow()
  const [view, setView] = useState('calendar')
  const [span, setSpan] = useState('week')
  const [date, setDate] = useState(todayISO)
  const [who, setWho] = useState('all')
  const [which, setWhich] = useState('all')
  const [viewing, setViewing] = useState(null)
  const [missed, setMissed] = useState(false)

  const own = isAdmin ? allLogs.filter(l => who === 'all' || l.staffId === who) : allLogs.filter(l => l.staffId === staffId)
  // job time slots fill the calendar; calls are counted on their own
  const mine = jobLogs(own)
  const logs = mine.filter(l => which === 'all' || l.projectId === which)
  const usedProjects = projects.filter(p => mine.some(l => l.projectId === p.id))
  const colorOf = id => projectColor(projects, id)
  const nameOf = id => projects.find(p => p.id === id)?.name || 'Unknown project'
  const closedEntry = log => isClosed(projects.find(p => p.id === log.projectId))
  const hasProject = myProjects.some(p => !isClosed(p))

  // an admin looking at everyone sees one day across the team; one person's calendar shows days of that person
  const teamView = isAdmin && who === 'all'
  const oneDay = teamView || isNarrow || span === 'day'
  const days = oneDay ? [date] : weekOf(date)
  const inRange = logs.filter(l => days.includes(l.date))
  const calls = own.filter(l => l.type === 'call')
  const callsInRange = calls.filter(l => days.includes(l.date))
  const total = totalHours(inRange)
  const latest = logs.map(l => l.date).filter(d => d <= todayISO()).sort().at(-1)
  const range = oneDay
    ? dayLabel(date, { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })
    : `${dayLabel(days[0], { day: 'numeric', month: 'short' })} – ${dayLabel(days[6], { day: 'numeric', month: 'short', year: 'numeric' })}`
  const move = n => setDate(d => addDays(d, n * (oneDay ? 1 : 7)))
  const people = staff.filter(s => s.status === 'active' && (s.department || logs.some(l => l.staffId === s.id && l.date === date)))

  // team members add and edit their own slots; the admin's time log is view only
  const canEdit = canLogAny
  const canAdd = canLogAny
  const openEntry = log => (!isAdmin && !closedEntry(log) ? logHours({ entry: log }) : setViewing(log))
  // whose time it is: the slot's owner, the row dragged on, the person picked, or yourself
  const bookings = (slot, rowId, log) => slotConflicts({ ...slot, staffId: log?.staffId || rowId || staffId }, allLogs, log?.id)
  const taken = (slot, rowId, log) => bookings(slot, rowId, log).length > 0
  function addSlot(slot) {
    const booked = slot.start ? bookings(slot, slot.staffId) : []
    if (booked.length) { notifyBooked(booked); return }
    logHours(slot)
  }

  // a slot dragged to a new time, day or length is saved at once, with Undo, when the new time is allowed
  function changeSlot(log, next) {
    const moved = { ...log, ...next }
    const { error, conflicts } = checkSlot(moved, allLogs, log.id)
    const toast = useToast.getState().show
    if (conflicts.length) { notifyBooked(conflicts); return }
    if (error) { toast({ tone: 'danger', title: 'Slot not changed', detail: error }); return }
    const hours = slotHours(next.start, next.end)
    useStore.getState().updateTimeLog(log.id, { ...next, hours })
    const owner = isAdmin ? staff.find(s => s.id === log.staffId)?.name : null
    toast({
      title: hours === log.hours ? 'Slot moved' : 'Slot resized',
      detail: `${owner ? `${owner} · ` : ''}${dayLabel(next.date, { weekday: 'short', day: 'numeric', month: 'short' })} · ${next.start}–${next.end} · ${hours}h`,
      actions: [{ label: 'Undo', onClick: () => {
        // the old time may have been booked since
        const since = slotConflicts(log, useStore.getState().timeLogs, log.id)
        if (since.length) { notifyBooked(since, 'Could not undo'); return }
        useStore.getState().updateTimeLog(log.id, { date: log.date, start: log.start, end: log.end, hours: log.hours })
      } }],
    })
  }

  const listDays = [...new Set(logs.map(l => l.date))].sort((a, b) => b.localeCompare(a)).map(d => {
    const entries = logs.filter(l => l.date === d).sort((a, b) => toMin(a.start || '00:00') - toMin(b.start || '00:00'))
    const byProject = [...new Set(entries.map(l => l.projectId))].map(id => ({ id, hours: totalHours(entries.filter(l => l.projectId === id)) }))
    return { date: d, entries, byProject, total: totalHours(entries) }
  })
  const chart = listDays.slice(0, 10).reverse()
  const peak = Math.max(1, ...chart.map(d => d.total))
  const listTotal = totalHours(logs)

  const job = viewing && tasks.find(t => t.id === viewing.taskId)

  return (
    <div className="flex flex-col h-full">
      <Header
        title="Time Log"
        subtitle={isAdmin ? 'See which job each person has in every time slot, and their time on calls' : 'Your time slots and calls'}
        actions={!isAdmin && <>
          <Button variant="secondary" onClick={() => setMissed(true)}><PhoneForwarded size={14} /> Add a call</Button>
          {canLogAny && <Button onClick={() => logHours()}><Clock size={14} /> Log hours</Button>}
        </>}
      />
      <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4">
        {!isAdmin && !hasProject && mine.length === 0 && calls.length === 0 ? (
          <EmptyState icon={Clock} title="No project allocated yet" description="Once you are on a project with a job, you can log your time slots here. Calls can be logged at any time with Start call." />
        ) : (
          <>
            {!isAdmin && !canLogAny && (
              <p className="rounded-lg border border-brand-200 bg-brand-50 px-3 py-2.5 text-sm text-surface-700">{hasProject ? 'No open job is assigned to you, so there is nothing to log time against.' : 'You are not on an open project, so you cannot log new time. Past entries are shown below.'}</p>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <Segmented label="View" value={view} onChange={setView} options={[['calendar', 'Calendar', CalendarDays], ['list', 'List', List]]} />
              {isAdmin && (
                <Select size="sm" aria-label="Staff filter" className="w-auto min-w-40" value={who} onChange={e => setWho(e.target.value)}>
                  <option value="all">All staff</option>
                  {staff.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </Select>
              )}
              <Select size="sm" aria-label="Project filter" className="w-auto min-w-44" value={which} onChange={e => setWhich(e.target.value)}>
                <option value="all">All Projects</option>
                {usedProjects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </Select>
              {view === 'list' && <p className="md:ml-auto text-sm text-surface-500"><b className="text-surface-900 font-mono">{listTotal}h</b> over {listDays.length} day{listDays.length === 1 ? '' : 's'} · average <b className="text-surface-900 font-mono">{listDays.length ? round(listTotal / listDays.length) : 0}h</b> a day</p>}
            </div>

            {view === 'calendar' ? (
              <>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => move(-1)} aria-label={oneDay ? 'Previous day' : 'Previous week'} className="w-8 h-8 flex items-center justify-center rounded-md border border-surface-300 bg-surface-0 text-surface-600 hover:bg-surface-100"><ChevronLeft size={16} /></button>
                    <Button variant="secondary" size="sm" onClick={() => setDate(todayISO())}>Today</Button>
                    <button type="button" onClick={() => move(1)} aria-label={oneDay ? 'Next day' : 'Next week'} className="w-8 h-8 flex items-center justify-center rounded-md border border-surface-300 bg-surface-0 text-surface-600 hover:bg-surface-100"><ChevronRight size={16} /></button>
                  </div>
                  <h2 className="text-sm font-semibold text-surface-900" aria-live="polite">{range}</h2>
                  {!teamView && !isNarrow && <Segmented label="Calendar range" value={span} onChange={setSpan} options={[['day', 'Day'], ['week', 'Week']]} />}
                  <p className="md:ml-auto text-sm text-surface-500"><b className="text-surface-900 font-mono">{total}h</b> on jobs · <b className="text-surface-900 font-mono">{formatMinutes(callMinutes(callsInRange))}</b> on calls</p>
                </div>

                {inRange.length === 0 && latest && !days.includes(latest) && (
                  <p className="text-sm text-surface-500">Nothing logged {oneDay ? 'on this day' : 'this week'}. <button type="button" onClick={() => setDate(latest)} className="font-semibold text-brand-700 hover:underline">Go to the last day with time, {dayLabel(latest, { day: 'numeric', month: 'short' })}</button></p>
                )}

                {teamView ? (
                  <TeamDayView date={date} people={people} entries={logs} onPerson={setWho} onEntry={openEntry} onSlot={canAdd ? addSlot : undefined} onChange={canEdit ? changeSlot : undefined} taken={taken} />
                ) : (
                  <TimeCalendar days={days} entries={logs} onSlot={canAdd ? addSlot : undefined} onChange={canEdit ? changeSlot : undefined} onEntry={openEntry} taken={taken} />
                )}
                <CallLog entries={callsInRange} staff={staff} perPerson={isAdmin} period={range} editable={!isAdmin} />
                <p className="text-xs text-surface-500">
                  {isAdmin ? teamView ? 'View only. Select a name to see that person’s week, or a slot for its details.' : 'View only. Select a slot for its details.'
                    : !canAdd ? ''
                    : isNarrow
                        ? 'Tap an empty time to log it, or press and hold, then drag. Press and hold a slot to move it; drag its bottom edge to resize. One job per time slot.'
                        : 'Drag across empty time to log it. Drag a slot to move it, or its top or bottom edge to resize. One job per time slot. Esc cancels a drag.'}
                </p>
              </>
            ) : logs.length === 0 && calls.length === 0 ? (
              <EmptyState icon={Clock} title="No time logged yet" description="Time logged on the calendar or inside a job appears here, grouped by day." action={canLogAny ? { label: 'Log hours', icon: Plus, onClick: () => logHours() } : undefined} />
            ) : (
              <>
                <CallLog entries={calls} staff={staff} perPerson={isAdmin} period="All dates" editable={!isAdmin} />
                <section className="bg-surface-0 border border-surface-300 rounded-lg shadow-sm p-4" aria-label="Hours per day by project">
                  <h2 className="text-sm font-semibold text-surface-900">Hours per day</h2>
                  <p className="text-xs text-surface-500">Last {chart.length} days with time logged, split by project</p>
                  <div className="mt-4 flex items-end gap-2 h-44 overflow-x-auto">
                    {chart.map(d => (
                      <a key={d.date} href={`#day-${d.date}`} onClick={e => { e.preventDefault(); document.getElementById(`day-${d.date}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }} className="flex-1 min-w-12 h-full flex flex-col items-center justify-end gap-1 group">
                        <span className="text-xs font-mono font-semibold text-surface-700">{d.total}h</span>
                        <span className="w-full max-w-14 flex flex-col-reverse gap-px rounded-t-md overflow-hidden group-hover:opacity-80" style={{ height: `${(d.total / peak) * 70}%` }}>
                          {d.byProject.map(p => <span key={p.id} title={`${nameOf(p.id)}: ${p.hours}h`} style={{ flexGrow: p.hours, background: colorOf(p.id) }} />)}
                        </span>
                        <span className="text-xs text-surface-500 whitespace-nowrap">{dayLabel(d.date, { day: 'numeric', month: 'short' })}</span>
                      </a>
                    ))}
                  </div>
                  <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
                    {usedProjects.map(p => <li key={p.id} className="flex items-center gap-1.5 text-xs text-surface-600"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: colorOf(p.id) }} />{p.name}</li>)}
                  </ul>
                </section>

                {listDays.map(d => (
                  <section key={d.date} id={`day-${d.date}`} className="bg-surface-0 border border-surface-300 rounded-lg shadow-sm overflow-hidden scroll-mt-4">
                    <header className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-surface-100 border-b border-surface-200">
                      <div>
                        <h3 className="text-sm font-semibold text-surface-900">{dayLabel(d.date, { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })}</h3>
                        <p className="text-xs text-surface-500">{d.byProject.map(p => `${nameOf(p.id)} ${p.hours}h`).join(' · ')}</p>
                      </div>
                      <p className="text-sm text-surface-500"><b className="text-lg font-mono text-surface-900">{d.total}h</b> across {d.byProject.length} project{d.byProject.length === 1 ? '' : 's'}</p>
                    </header>
                    <ul className="divide-y divide-surface-200">
                      {d.entries.map(log => {
                        const entryJob = tasks.find(t => t.id === log.taskId)
                        const member = staff.find(s => s.id === log.staffId)
                        return (
                          <li key={log.id} className="flex items-center gap-3 px-4 py-3">
                            <span className="w-1 self-stretch rounded-full shrink-0" style={{ background: colorOf(log.projectId) }} />
                            {isAdmin && member && <Avatar name={member.name} size="sm" />}
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-surface-800 truncate">{entryJob?.title || 'Deleted job'}</p>
                              <p className="text-xs text-surface-500 truncate"><span className="font-mono">{slotLabel(log)}</span> · {nameOf(log.projectId)}{isAdmin && member ? ` · ${member.name}` : ''}{log.description ? ` · ${log.description}` : ''}</p>
                            </div>
                            <span className="text-sm font-mono font-semibold text-surface-800 w-12 text-right shrink-0">{log.hours}h</span>
                            {isAdmin ? null : closedEntry(log) ? (
                              <span className="w-[4.25rem] shrink-0 flex justify-end pr-2 text-surface-500" title="Completed project: this entry cannot be changed"><Lock size={13} /></span>
                            ) : (
                              <div className="flex gap-1 shrink-0">
                                <button onClick={() => logHours({ entry: log })} aria-label="Edit entry" className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-surface-100 text-surface-500"><Pencil size={13} /></button>
                                <button onClick={() => deleteTimeLogWithConfirm(log)} aria-label="Delete entry" className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-danger-light text-surface-500 hover:text-danger"><Trash2 size={13} /></button>
                              </div>
                            )}
                          </li>
                        )
                      })}
                    </ul>
                  </section>
                ))}
              </>
            )}
          </>
        )}
      </div>

      <MissedCallModal open={missed} onClose={() => setMissed(false)} />
      <Modal open={!!viewing} onClose={() => setViewing(null)} title="Time slot">
        {viewing && (
          <div className="space-y-4">
            <div>
              <p className="text-base font-semibold text-surface-900">{job?.title || 'Deleted job'}</p>
              <p className="text-sm text-surface-500">{nameOf(viewing.projectId)}</p>
            </div>
            <dl className="grid grid-cols-2 gap-4 text-sm">
              {[
                ['Staff member', staff.find(s => s.id === viewing.staffId)?.name || '—'],
                ['Date', dayLabel(viewing.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })],
                ['Time slot', slotLabel(viewing)],
                ['Duration', `${viewing.hours}h`],
              ].map(([k, v]) => <div key={k}><dt className="text-xs text-surface-500 mb-1">{k}</dt><dd className="text-surface-800">{v}</dd></div>)}
              <div className="col-span-2"><dt className="text-xs text-surface-500 mb-1">Note</dt><dd className="text-surface-800">{viewing.description || '—'}</dd></div>
            </dl>
            {closedEntry(viewing) && <p className="flex items-center gap-2 text-xs text-surface-500"><Lock size={12} /> Completed project: this entry cannot be changed.</p>}
            {job && <div className="flex justify-end"><Link to={`/jobs?task=${job.id}`} onClick={() => setViewing(null)} className="text-sm font-semibold text-brand-700 hover:underline">Open job</Link></div>}
          </div>
        )}
      </Modal>
    </div>
  )
}
