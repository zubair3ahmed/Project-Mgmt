import { useEffect, useState } from 'react'
import Modal from './Modal'
import { Button, Input } from './FormField'
import useStore from '../store/useStore'
import useToast from '../store/useToast'
import { useAccess, isClosed } from '../lib/access'

// The projects a team member is not on. Asking sends the request to the project's owner (its manager).
export default function RequestAccessModal({ open, onClose }) {
  const { staffId, myProjectIds } = useAccess()
  const projects = useStore(s => s.projects)
  const clients = useStore(s => s.clients)
  const staff = useStore(s => s.staff)
  const requests = useStore(s => s.accessRequests)
  const [term, setTerm] = useState('')
  useEffect(() => { if (open) setTerm('') }, [open])

  const clientName = id => clients.find(c => c.id === id)?.name || ''
  const others = projects.filter(p => !myProjectIds.has(p.id) && !isClosed(p))
  const q = term.trim().toLowerCase()
  const shown = others.filter(p => !q || [p.name, clientName(p.clientId), p.location].some(x => (x || '').toLowerCase().includes(q)))
  const waiting = id => requests.some(r => r.projectId === id && r.staffId === staffId && r.status === 'pending')

  function ask(project) {
    const id = useStore.getState().requestAccess(project.id, staffId)
    const owner = staff.find(s => s.id === project.managerId)?.name || 'the project owner'
    useToast.getState().show({ title: 'Request sent', detail: `${owner} will accept or decline · ${project.name}`, actions: [{ label: 'Undo', onClick: () => useStore.getState().cancelRequest(id) }] })
  }

  return (
    <Modal open={open} onClose={onClose} title="Request access to a project" wide>
      <div className="space-y-3">
        <Input aria-label="Search projects" value={term} onChange={e => setTerm(e.target.value)} placeholder="Search by project, client or city" />
        {!others.length && <p className="text-sm text-surface-500 py-4">You are already on every open project.</p>}
        {others.length > 0 && !shown.length && <p className="text-sm text-surface-500 py-4">No project matches “{term}”.</p>}
        <ul className="divide-y divide-surface-200">
          {shown.map(p => (
            <li key={p.id} className="flex items-center gap-3 py-3">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-surface-900 truncate">{p.name}</p>
                <p className="text-xs text-surface-500 truncate">{[clientName(p.clientId), p.location, `Owner: ${staff.find(s => s.id === p.managerId)?.name || '—'}`].filter(Boolean).join(' · ')}</p>
              </div>
              {waiting(p.id)
                ? <span className="text-xs font-semibold text-warning-dark whitespace-nowrap">Waiting for approval</span>
                : <Button size="sm" onClick={() => ask(p)} aria-label={`Request access to ${p.name}`}>Request</Button>}
            </li>
          ))}
        </ul>
      </div>
    </Modal>
  )
}
