import { Fragment, useState } from 'react'
import { Lock, Plus, Pencil, Trash2, CheckCircle, ChevronRight, Milestone, Send } from 'lucide-react'
import clsx from 'clsx'
import Header from '../components/Header'
import Avatar from '../components/Avatar'
import EmptyState from '../components/EmptyState'
import PaymentBadge from '../components/PaymentBadge'
import MilestoneFormModal from '../components/MilestoneFormModal'
import Card from '../components/Card'
import IconButton from '../components/IconButton'
import StatCard from '../components/StatCard'
import { Badge, StatusBadge } from '../components/Badge'
import ProgressBar from '../components/ProgressBar'
import { Select, Button } from '../components/FormField'
import useStore from '../store/useStore'
import useToast from '../store/useToast'
import { confirm } from '../store/useConfirm'
import { useAccess, useCanEditProject, isClosed, accessLevel } from '../lib/access'
import { milestoneProgress, isBilled } from '../lib/payments'
import { raiseInvoiceWithConfirm } from '../lib/raiseInvoice'

// Milestones as the admin and the team see them: progress and invoice stage, never amounts.
export default function MilestonesPage() {
  const allMilestones = useStore(s => s.milestones)
  const completeMilestone = useStore(s => s.completeMilestone)
  const deleteMilestone = useStore(s => s.deleteMilestone)
  const tasks = useStore(s => s.tasks)
  const staff = useStore(s => s.staff)
  const addFromTemplate = useStore(s => s.addMilestonesFromTemplate)
  const removeMilestones = useStore(s => s.removeMilestones)
  const { isAdmin, user, myProjects: projects } = useAccess()
  const canEdit = useCanEditProject()
  const [open, setOpen] = useState(() => new Set())
  const toggle = id => setOpen(o => { const n = new Set(o); n.has(id) ? n.delete(id) : n.add(id); return n })

  const [filterProject, setFilterProject] = useState('all')
  const [editing, setEditing] = useState(null) // { milestone?, projectId? }

  const milestones = allMilestones.filter(m => projects.some(p => p.id === m.projectId))
  const filtered = filterProject === 'all' ? milestones : milestones.filter(m => m.projectId === filterProject)
  const completedCount = filtered.filter(m => m.status === 'completed').length
  const readyCount = filtered.filter(m => m.paymentStatus === 'ready').length
  const requestedCount = filtered.filter(m => m.paymentStatus === 'requested').length

  const projectGroups = {}
  filtered.forEach(m => {
    if (!projectGroups[m.projectId]) projectGroups[m.projectId] = []
    projectGroups[m.projectId].push(m)
  })

  async function handleComplete(m) {
    const ok = await confirm({ title: 'Mark milestone complete?', message: `“${m.name}” has no jobs, so it is completed by hand.`, details: ['You can then raise its invoice.'], confirmLabel: 'Mark complete' })
    if (!ok) return
    const before = { status: m.status, completedDate: m.completedDate, paymentStatus: m.paymentStatus }
    completeMilestone(m.id)
    useToast.getState().show({ title: 'Milestone completed', detail: m.name, actions: [{ label: 'Undo', onClick: () => useStore.getState().updateMilestone(m.id, before) }] })
  }

  async function handleTemplate(project) {
    const ok = await confirm({
      title: 'Create the six stage milestones?',
      message: `“${project.name}” gets the six delivery stages as milestones: Work Order, Framing Layout, Foundation & Columns, Plinth & Substructure, Floor Beam & Slab and Roof.`,
      details: ['Finance sets what each one is worth. You can edit the dates afterwards.'],
      confirmLabel: 'Create milestones',
    })
    if (!ok) return
    const ids = addFromTemplate(project.id)
    useToast.getState().show({ title: `${ids.length} milestones created`, detail: project.name, actions: [{ label: 'Undo', onClick: () => useStore.getState().removeMilestones(ids) }] })
  }

  async function handleDelete(m) {
    const ok = await confirm({
      title: 'Delete this milestone?',
      message: `“${m.name}” will be removed from the project.`,
      confirmLabel: 'Delete milestone',
      tone: 'danger',
    })
    if (!ok) return
    const snapshot = deleteMilestone(m.id)
    if (snapshot) {
      useToast.getState().show({
        tone: 'danger',
        title: 'Milestone deleted',
        detail: m.name,
        actions: [{ label: 'Undo', onClick: () => useStore.getState().restoreMilestone(snapshot) }],
      })
    }
  }

  const editable = projects.filter(canEdit)

  return (
    <div className="flex flex-col h-full">
      <Header
        title="Milestones"
        subtitle={`${milestones.length} milestones`}
        actions={editable.length > 0 && <Button onClick={() => setEditing({})}><Plus size={14} /> Add Milestone</Button>}
      />

      <div className="px-4 md:px-6 py-3 border-b border-surface-100 bg-surface-0 flex flex-wrap items-center gap-3">
        <Select size="sm" aria-label="Project filter" className="w-auto min-w-40"
          value={filterProject}
          onChange={e => setFilterProject(e.target.value)}
        >
          <option value="all">All Projects</option>
          {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </Select>
      </div>

      <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6">
        <div className="grid grid-cols-3 gap-4">
          <StatCard label="Milestones completed" value={`${completedCount} / ${filtered.length}`} />
          <StatCard label="Ready to raise" value={readyCount} />
          <StatCard label="With finance" value={requestedCount} />
        </div>

        {Object.entries(projectGroups).map(([projectId, ms]) => {
          const project = projects.find(p => p.id === projectId)
          const may = canEdit(project)
          return (
            <div key={projectId}>
              <div className="mb-3">
                <h3 className="text-sm font-semibold text-surface-900">{project?.name}</h3>
                <p className="text-xs text-surface-500">{project?.type}{isClosed(project) && <span className="font-medium text-surface-600"> · Completed project: read-only</span>}</p>
              </div>

              <Card data-tour="milestones" className="overflow-hidden">
                <table data-m-hide="3" className="data-table w-full text-sm">
                  <thead>
                    <tr>
                      <th className="text-left px-4 py-3">Milestone</th>
                      <th className="text-left px-4 py-3">Status</th>
                      <th className="text-left px-4 py-3">Due Date</th>
                      <th className="text-left px-4 py-3">Invoice</th>
                      <th className="text-right px-4 py-3 w-28">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ms.map(m => {
                      const pr = milestoneProgress(m, tasks)
                      // finance has acted on it, or is about to: it can no longer be changed
                      const locked = isBilled(m) || m.paymentStatus === 'requested'
                      // anyone who can edit the project can ask for its invoice, even after the project is closed
                      const mayRaise = m.paymentStatus === 'ready' && (isAdmin || accessLevel(project, user) === 'write')
                      return (
                      <Fragment key={m.id}>
                      <tr>
                        <td className="px-4 py-3 text-sm font-medium text-surface-800">
                          <button type="button" onClick={() => toggle(m.id)} aria-expanded={open.has(m.id)} className="flex items-center gap-2 text-left hover:text-brand-700">
                            <ChevronRight size={14} className={clsx('shrink-0 text-surface-500 transition-transform', open.has(m.id) && 'rotate-90')} />
                            <span>{m.name}</span>
                            {pr.total ? <Badge tone={pr.complete ? 'success' : 'gray'} size="sm" dot={false}>{pr.done}/{pr.total} jobs</Badge> : <span className="text-xs text-surface-500 whitespace-nowrap">no jobs linked</span>}
                          </button>
                          {mayRaise && <Button size="sm" className="mt-2 md:hidden" onClick={() => raiseInvoiceWithConfirm(m)}><Send size={12} /> Raise invoice</Button>}
                        </td>
                        <td className="px-4 py-3"><StatusBadge status={m.status} /></td>
                        <td className="px-4 py-3 text-xs text-surface-500">{m.dueDate}</td>
                        <td className="px-4 py-3">
                          {mayRaise ? <Button size="sm" className="max-md:hidden" onClick={() => raiseInvoiceWithConfirm(m)}><Send size={12} /> Raise invoice</Button> : <PaymentBadge status={m.paymentStatus} />}
                          {mayRaise && <span className="md:hidden"><PaymentBadge status={m.paymentStatus} /></span>}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            {isClosed(project) || locked ? <span className="h-8 w-8 flex items-center justify-center text-surface-500" title={locked ? 'With finance: this milestone cannot be changed' : 'Completed project: milestones cannot be changed'}><Lock size={13} /></span> : may && <>
                              {m.status !== 'completed' && pr.total === 0 && (
                                <IconButton tone="success" onClick={() => handleComplete(m)} label={`Mark ${m.name} complete`}><CheckCircle size={14} /></IconButton>
                              )}
                              <IconButton onClick={() => setEditing({ milestone: m })} label={`Edit ${m.name}`}><Pencil size={14} /></IconButton>
                              <IconButton tone="danger" onClick={() => handleDelete(m)} label={`Delete ${m.name}`}><Trash2 size={14} /></IconButton>
                            </>}
                          </div>
                        </td>
                      </tr>
                      {open.has(m.id) && <tr><td colSpan={5} className="p-0 bg-surface-25"><ProgressPanel m={m} tasks={tasks} staff={staff} /></td></tr>}
                      </Fragment>
                    )})}
                  </tbody>
                </table>
              </Card>
            </div>
          )
        })}
        {(filterProject === 'all' ? editable : editable.filter(p => p.id === filterProject)).filter(p => !allMilestones.some(m => m.projectId === p.id)).map(p => (
          <div key={p.id} className="rounded-lg border border-dashed border-surface-300 bg-surface-0 p-5 flex flex-wrap items-center justify-between gap-4">
            <div><p className="text-sm font-semibold text-surface-900">{p.name} has no milestones</p><p className="text-xs text-surface-500 mt-0.5">Start from the six delivery stages, or add your own.</p></div>
            <div className="flex gap-2"><Button size="sm" variant="secondary" onClick={() => handleTemplate(p)}>Use stage template</Button><Button size="sm" onClick={() => setEditing({ projectId: p.id })}>Add milestone</Button></div>
          </div>
        ))}
        {Object.keys(projectGroups).length === 0 && !editable.some(p => !allMilestones.some(m => m.projectId === p.id)) && (
          <EmptyState icon={Milestone} title="No milestones yet"
            description="A milestone is a stage of a project. Jobs are linked to it, and when the last one is done you can raise its invoice."
            action={{ label: 'Go to projects', to: '/projects' }} />
        )}
      </div>

      <MilestoneFormModal open={!!editing} milestone={editing?.milestone} projectId={editing?.projectId} projects={editing?.milestone ? projects.filter(p => canEdit(p)) : editable} onClose={() => setEditing(null)} />
    </div>
  )
}

function ProgressPanel({ m, tasks, staff }) {
  const pr = milestoneProgress(m, tasks)
  const note = {
    ready: 'Every job is done. Raise the invoice to send the request to finance. Finance works out the amount.',
    requested: `The invoice request is with finance${m.requestedBy ? `, raised by ${m.requestedBy}` : ''}.`,
    invoiced: 'Finance has sent the invoice to the client.',
    paid: 'The client has paid this milestone.',
  }[m.paymentStatus] || (pr.total ? 'When the last job is marked done, you can raise the invoice.' : 'Link jobs to this milestone when creating them.')
  return (
    <div className="px-6 py-4 flex flex-col gap-4 border-t border-surface-200">
      <div>
        <div className="flex items-baseline justify-between text-xs mb-1.5">
          <span className="font-semibold text-surface-800">Milestone progress</span>
          <span className="font-mono font-semibold text-surface-700">{pr.done} of {pr.total} jobs</span>
        </div>
        <ProgressBar value={pr.pct} />
        <p className="text-xs text-surface-500 mt-1.5">{note}</p>
      </div>
      {pr.total === 0 ? (
        <p className="text-sm text-surface-500">No jobs are linked to this milestone yet. When anyone creates a job, they can pick this milestone, and finishing every linked job completes it.</p>
      ) : (
        <div className="border border-surface-300 rounded-lg overflow-hidden bg-surface-0">
          <table className="w-full text-sm">
            <thead><tr className="bg-surface-100 text-xs text-surface-600"><th className="text-left font-semibold px-4 py-2">Job</th><th className="text-left font-semibold px-4 py-2 max-sm:hidden">Assignee</th><th className="text-left font-semibold px-4 py-2">Status</th></tr></thead>
            <tbody>
              {pr.list.map(t => {
                const who = staff.find(x => x.id === t.assigneeId)
                return (
                  <tr key={t.id} className="border-t border-surface-200">
                    <td className="px-4 py-2.5 font-medium text-surface-800">{t.title}</td>
                    <td className="px-4 py-2.5 max-sm:hidden">{who && <span className="flex items-center gap-2"><Avatar name={who.name} size="sm" interactive={false} />{who.name.split(' ')[0]}</span>}</td>
                    <td className="px-4 py-2.5"><StatusBadge status={t.status} /></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
