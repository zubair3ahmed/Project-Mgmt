import { Fragment, useState } from 'react'
import { Lock, Plus, Pencil, Trash2, CheckCircle, ChevronRight, Milestone, Send } from 'lucide-react'
import clsx from 'clsx'
import Header from '../components/Header'
import Avatar from '../components/Avatar'
import EmptyState from '../components/EmptyState'
import PaymentBadge from '../components/PaymentBadge'
import MilestoneFormModal from '../components/MilestoneFormModal'
import { StatusBadge } from '../components/Badge'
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
      message: `“${project.name}” gets Work Order, Framing Layout, Foundation & Columns, Plinth & Substructure, Floor Beam & Slab and Roof, weighted 5, 10, 25, 20, 30 and 10 percent.`,
      details: ['You can edit the weightage and dates of each one afterwards.'],
      confirmLabel: 'Create milestones',
    })
    if (!ok) return
    const ids = addFromTemplate(project.id)
    useToast.getState().show({ title: `${ids.length} milestones created`, detail: project.name, actions: [{ label: 'Undo', onClick: () => useStore.getState().removeMilestones(ids) }] })
  }

  async function handleDelete(m) {
    const ok = await confirm({
      title: 'Delete this milestone?',
      message: `“${m.name}” (${m.weightage}% of the project) will be removed.`,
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
          {[['Milestones completed', `${completedCount} / ${filtered.length}`], ['Ready to raise', readyCount], ['With finance', requestedCount]].map(([k, v]) => (
            <div key={k} className="bg-surface-0 border border-surface-300 rounded-lg shadow-sm p-4">
              <p className="text-xs text-surface-500">{k}</p>
              <p className="text-2xl font-bold text-surface-900 mt-1">{v}</p>
            </div>
          ))}
        </div>

        {Object.entries(projectGroups).map(([projectId, ms]) => {
          const project = projects.find(p => p.id === projectId)
          const may = canEdit(project)
          const w = allMilestones.filter(x => x.projectId === projectId).reduce((n, x) => n + x.weightage, 0)
          return (
            <div key={projectId}>
              <div className="mb-3">
                <h3 className="text-sm font-semibold text-surface-900">{project?.name}</h3>
                <p className="text-2xs text-surface-500">{project?.type}{w !== 100 && <span className="text-warning-dark font-medium"> · weightage adds up to {w}%, should be 100%</span>}{isClosed(project) && <span className="font-medium text-surface-600"> · Completed project: read-only</span>}</p>
              </div>

              <div data-tour="milestones" className="bg-surface-0 border border-surface-300 rounded-lg shadow-sm overflow-hidden">
                <table data-m-hide="2 4" className="data-table w-full text-sm">
                  <thead>
                    <tr>
                      <th className="text-left px-4 py-3">Milestone</th>
                      <th className="text-left px-4 py-3">Weightage</th>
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
                            <ChevronRight size={14} className={clsx('shrink-0 text-surface-400 transition-transform', open.has(m.id) && 'rotate-90')} />
                            <span>{m.name}</span>
                            {pr.total ? <span className={clsx('text-2xs font-semibold px-1.5 py-0.5 rounded-full border whitespace-nowrap', pr.complete ? 'bg-success-light text-success-dark border-success-border' : 'bg-surface-100 text-surface-600 border-surface-300')}>{pr.done}/{pr.total} jobs</span> : <span className="text-2xs text-surface-400 whitespace-nowrap">no jobs linked</span>}
                          </button>
                          {mayRaise && <Button size="sm" className="mt-2 md:hidden" onClick={() => raiseInvoiceWithConfirm(m)}><Send size={12} /> Raise invoice</Button>}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="w-16 h-1 bg-surface-100 rounded-full overflow-hidden">
                              <div className="h-full bg-brand-400 rounded-full" style={{ width: `${m.weightage}%` }} />
                            </div>
                            <span className="text-xs font-mono text-surface-500">{m.weightage}%</span>
                          </div>
                        </td>
                        <td className="px-4 py-3"><StatusBadge status={m.status} /></td>
                        <td className="px-4 py-3 text-xs text-surface-500">{m.dueDate}</td>
                        <td className="px-4 py-3">
                          {mayRaise ? <Button size="sm" className="max-md:hidden" onClick={() => raiseInvoiceWithConfirm(m)}><Send size={12} /> Raise invoice</Button> : <PaymentBadge status={m.paymentStatus} />}
                          {mayRaise && <span className="md:hidden"><PaymentBadge status={m.paymentStatus} /></span>}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            {isClosed(project) || locked ? <span className="h-8 w-8 flex items-center justify-center text-surface-400" title={locked ? 'With finance: this milestone cannot be changed' : 'Completed project: milestones cannot be changed'}><Lock size={13} /></span> : may && <>
                              {m.status !== 'completed' && pr.total === 0 && (
                                <button onClick={() => handleComplete(m)} title="Mark complete" aria-label={`Mark ${m.name} complete`} className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-green-50 text-surface-400 hover:text-success"><CheckCircle size={14} /></button>
                              )}
                              <button onClick={() => setEditing({ milestone: m })} aria-label={`Edit ${m.name}`} className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-surface-100 text-surface-400 hover:text-surface-600"><Pencil size={13} /></button>
                              <button onClick={() => handleDelete(m)} aria-label={`Delete ${m.name}`} className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-red-50 text-surface-400 hover:text-danger"><Trash2 size={13} /></button>
                            </>}
                          </div>
                        </td>
                      </tr>
                      {open.has(m.id) && <tr><td colSpan={6} className="p-0 bg-surface-25"><ProgressPanel m={m} tasks={tasks} staff={staff} /></td></tr>}
                      </Fragment>
                    )})}
                  </tbody>
                </table>
              </div>
            </div>
          )
        })}
        {(filterProject === 'all' ? editable : editable.filter(p => p.id === filterProject)).filter(p => !allMilestones.some(m => m.projectId === p.id)).map(p => (
          <div key={p.id} className="rounded-lg border border-dashed border-surface-300 bg-surface-0 p-5 flex flex-wrap items-center justify-between gap-4">
            <div><p className="text-sm font-semibold text-surface-900">{p.name} has no milestones</p><p className="text-xs text-surface-500 mt-0.5">Start from the six delivery stages, or add your own. Weightages should add up to 100%.</p></div>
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

const TASK_TONE = { done: 'bg-success-light text-success-dark border-success-border', 'in-progress': 'bg-info-light text-brand-700 border-brand-200', review: 'bg-warning-light text-warning-dark border-warning-border' }

function ProgressPanel({ m, tasks, staff }) {
  const pr = milestoneProgress(m, tasks)
  const note = {
    ready: 'Every job is done. Raise the invoice to send the request to finance.',
    requested: `The invoice request is with finance${m.requestedBy ? `, raised by ${m.requestedBy}` : ''}.`,
    invoiced: 'Finance has sent the invoice to the client.',
    paid: 'The client has paid this milestone.',
  }[m.paymentStatus] || (pr.total ? 'When the last job is marked done, you can raise the invoice.' : 'Link jobs to this milestone when creating them.')
  return (
    <div className="px-6 py-4 flex flex-col gap-4 border-t border-surface-200">
      <div>
        <div className="flex items-baseline justify-between text-xs mb-1.5">
          <span className="font-semibold text-surface-800">Milestone progress · {m.weightage}% of the project</span>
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
                    <td className="px-4 py-2.5"><span className={clsx('text-2xs font-semibold px-2 py-0.5 rounded-full border whitespace-nowrap capitalize', TASK_TONE[t.status] || 'bg-surface-100 text-surface-600 border-surface-300')}>{t.status.replace('-', ' ')}</span></td>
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
