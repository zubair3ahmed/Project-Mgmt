import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { UserPlus } from 'lucide-react'
import Avatar from './Avatar'
import { Button, Select } from './FormField'
import useStore from '../store/useStore'
import useToast from '../store/useToast'
import { confirm } from '../store/useConfirm'
import { useAccess, ACCESS_LEVELS } from '../lib/access'

const STATUS = { pending: 'Waiting', accepted: 'Accepted', declined: 'Declined' }

// The team member's project requests, in the top bar: ones to answer (projects they run) and ones they sent.
export default function ProjectRequests() {
  const { isMember, staffId } = useAccess()
  const requests = useStore(s => s.accessRequests)
  const projects = useStore(s => s.projects)
  const staff = useStore(s => s.staff)
  const [open, setOpen] = useState(false)
  const [levels, setLevels] = useState({})
  const box = useRef(null)

  useEffect(() => {
    if (!open) return
    const away = e => { if (!box.current?.contains(e.target) && !e.target.closest?.('[role=listbox],[role=alertdialog],[role=dialog]')) setOpen(false) }
    const esc = e => { if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('[role=listbox],[role=alertdialog]')) setOpen(false) }
    document.addEventListener('mousedown', away)
    window.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', away); window.removeEventListener('keydown', esc) }
  }, [open])

  if (!isMember) return null

  const project = id => projects.find(p => p.id === id)
  const person = id => staff.find(s => s.id === id)
  const incoming = requests.filter(r => r.status === 'pending' && project(r.projectId)?.managerId === staffId)
  const mine = requests.filter(r => r.staffId === staffId && project(r.projectId)).slice().reverse()

  async function answer(request, status) {
    const who = person(request.staffId)?.name
    const name = project(request.projectId)?.name
    const level = levels[request.id] || 'write'
    if (status === 'declined') {
      const ok = await confirm({ title: 'Decline this request?', message: `${who} will not be added to “${name}”. They can ask again later.`, confirmLabel: 'Decline', tone: 'danger' })
      if (!ok) return
    }
    const undo = useStore.getState().decideRequest(request.id, status, level)
    useToast.getState().show({
      title: status === 'accepted' ? `${who} added to the project` : 'Request declined',
      detail: `${name}${status === 'accepted' ? ` · ${ACCESS_LEVELS.find(a => a[0] === level)[1]}` : ''}`,
      actions: [{ label: 'Undo', onClick: undo }],
    })
  }

  return (
    <div className="relative" ref={box}>
      <button type="button" data-tour="requests" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-label={incoming.length ? `Project requests, ${incoming.length} to answer` : 'Project requests'} title="Project requests" className="relative h-9 w-9 flex items-center justify-center rounded-md text-surface-600 hover:bg-surface-100">
        <UserPlus size={18} />
        {incoming.length > 0 && <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-danger text-white text-2xs font-semibold leading-4 text-center">{incoming.length}</span>}
      </button>
      {open && (
        <div role="region" aria-label="Project requests" className="fixed sm:absolute inset-x-3 sm:inset-x-auto sm:right-0 top-14 sm:top-11 z-40 sm:w-96 max-h-[70vh] overflow-y-auto rounded-lg border border-surface-300 bg-surface-0 shadow-lg">
          <section className="p-3 border-b border-surface-200">
            <h2 className="text-sm font-semibold text-surface-900">For your projects</h2>
            {!incoming.length && <p className="mt-1 text-xs text-surface-500">No one is waiting for an answer.</p>}
            <ul className="mt-2 flex flex-col gap-3">
              {incoming.map(r => (
                <li key={r.id} data-request={r.id} className="flex flex-col gap-2 rounded-md border border-surface-200 p-2.5">
                  <div className="flex items-center gap-2">
                    <Avatar name={person(r.staffId)?.name} size="sm" interactive={false} />
                    <p className="text-sm text-surface-700 min-w-0"><b className="text-surface-900">{person(r.staffId)?.name}</b> wants to join <b className="text-surface-900">{project(r.projectId).name}</b></p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Select size="sm" className="w-32" aria-label={`Access to give ${person(r.staffId)?.name}`} value={levels[r.id] || 'write'} onChange={e => setLevels(l => ({ ...l, [r.id]: e.target.value }))}>
                      {ACCESS_LEVELS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
                    </Select>
                    <Button size="sm" className="ml-auto" variant="secondary" onClick={() => answer(r, 'declined')}>Decline</Button>
                    <Button size="sm" onClick={() => answer(r, 'accepted')}>Accept</Button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
          <section className="p-3">
            <h2 className="text-sm font-semibold text-surface-900">Your requests</h2>
            {!mine.length && <p className="mt-1 text-xs text-surface-500">You have not asked to join a project. Use Request access on the Projects page.</p>}
            <ul className="mt-1 divide-y divide-surface-200">
              {mine.map(r => (
                <li key={r.id} className="flex items-center gap-2 py-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-surface-800 truncate">{project(r.projectId).name}</p>
                    <p className="text-xs text-surface-500">Owner: {person(project(r.projectId).managerId)?.name || '—'}</p>
                  </div>
                  <span className={`text-2xs font-semibold px-2 py-0.5 rounded-full border ${r.status === 'accepted' ? 'bg-success-light text-success-dark border-success-border' : r.status === 'declined' ? 'bg-surface-100 text-surface-600 border-surface-300' : 'bg-warning-light text-warning-dark border-warning-border'}`}>{STATUS[r.status]}</span>
                  {r.status === 'pending' && <button type="button" onClick={() => useStore.getState().cancelRequest(r.id)} className="text-xs font-semibold text-brand-700 hover:underline">Cancel</button>}
                  {r.status === 'accepted' && <Link to={`/projects/${r.projectId}`} onClick={() => setOpen(false)} className="text-xs font-semibold text-brand-700 hover:underline">Open</Link>}
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  )
}
