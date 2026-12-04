import EmptyState from '../components/EmptyState'
import { UsersRound } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus, Mail, Phone, Pencil, UserX, UserCheck, Copy } from 'lucide-react'
import Header from '../components/Header'
import Avatar from '../components/Avatar'
import Tabs from '../components/Tabs'
import { StatusBadge, Tag } from '../components/Badge'
import Modal from '../components/Modal'
import { FormField, Input, Select, Button, Textarea } from '../components/FormField'
import useStore from '../store/useStore'
import { DEPARTMENTS } from '../lib/departments'
import { FINANCE_ROLE } from '../lib/roles'
import { passwordFor } from '../store/useAuth'
import { jobLogs, callMinutes, formatMinutes } from '../lib/calls'
import { confirm } from '../store/useConfirm'
import useToast from '../store/useToast'

const ROLES = ['Senior Structural Engineer', 'Structural Engineer', 'Junior Engineer', 'Team Lead', 'Project Manager', 'CAD Technician', FINANCE_ROLE]

const emptyForm = { name: '', email: '', phone: '', role: '', department: '', hourlyRate: '', monthlySalary: '', joinDate: '' }

export default function StaffPage() {
  const staff = useStore(s => s.staff)
  const tasks = useStore(s => s.tasks)
  const timeLogs = useStore(s => s.timeLogs)
  const addStaff = useStore(s => s.addStaff)
  const updateStaff = useStore(s => s.updateStaff)
  const toggleStaffStatus = useStore(s => s.toggleStaffStatus)

  const [selected, setSelected] = useState(null)
  const [params, setParams] = useSearchParams()
  useEffect(() => {
    const id = params.get('person')
    if (id) { setSelected(id); setParams({}, { replace: true }) }
  }, [params, setParams])
  const [showForm, setShowForm] = useState(false)
  const [editId, setEditId] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('all')

  const person = selected ? staff.find(s => s.id === selected) : null
  const filtered = filter === 'all' ? staff : staff.filter(s => s.status === filter)

  function getMetrics(staffId) {
    const t = tasks.filter(t => t.assigneeId === staffId)
    const completed = t.filter(t => t.status === 'done').length
    const inProgress = t.filter(t => t.status === 'in-progress').length
    const totalHours = jobLogs(timeLogs).filter(l => l.staffId === staffId).reduce((s, l) => s + l.hours, 0)
    return { tasks: t.length, completed, inProgress, totalHours }
  }

  function openAddForm() {
    setForm(emptyForm)
    setError('')
    setEditId(null)
    setShowForm(true)
  }

  function openEditForm(person) {
    setForm({
      name: person.name, email: person.email, phone: person.phone,
      role: person.role, department: person.department,
      hourlyRate: String(person.hourlyRate), monthlySalary: String(person.monthlySalary),
      joinDate: person.joinDate,
    })
    setError('')
    setEditId(person.id)
    setSelected(null)
    setShowForm(true)
  }

  function handleSubmit(e) {
    e.preventDefault()
    const finance = form.role === FINANCE_ROLE
    if (!finance && !form.department) { setError('Select the department.'); return }
    const data = { ...form, department: finance ? '' : form.department, hourlyRate: Number(form.hourlyRate), monthlySalary: Number(form.monthlySalary) }
    if (editId) {
      updateStaff(editId, data)
    } else {
      addStaff(data)
    }
    setShowForm(false)
  }

  async function handleToggle(p) {
    const activating = p.status !== 'active'
    const open = tasks.filter(t => t.assigneeId === p.id && t.status !== 'done').length
    const ok = await confirm({
      title: activating ? `Activate ${p.name}?` : `Deactivate ${p.name}?`,
      message: activating
        ? 'They will be able to sign in again and will appear in assignee lists.'
        : 'They will lose access to StructFlow and will no longer appear in assignee lists. Their history is kept.',
      details: !activating && open ? [`${open} open job${open > 1 ? 's' : ''} stay assigned to them until you reassign ${open > 1 ? 'them' : 'it'}.`] : [],
      confirmLabel: activating ? 'Activate' : 'Deactivate',
      tone: activating ? 'primary' : 'danger',
    })
    if (!ok) return
    if (!activating) {
      const sure = await confirm({
        title: 'Are you absolutely sure?',
        message: `${p.name} will be signed out and blocked from signing in right away. You can reactivate them later from the Inactive tab.`,
        confirmLabel: 'Yes, deactivate',
        cancelLabel: 'No, keep active',
        tone: 'danger',
      })
      if (!sure) return
    }
    toggleStaffStatus(p.id)
    setSelected(null)
    useToast.getState().show({
      tone: activating ? 'success' : 'warning',
      title: activating ? `${p.name} activated` : `${p.name} deactivated`,
      detail: activating ? 'Can sign in again' : 'Access removed. History is kept.',
      actions: [{ label: 'Undo', onClick: () => useStore.getState().toggleStaffStatus(p.id) }],
    })
  }

  return (
    <div className="flex flex-col h-full">
      <Header
        title="Staff"
        subtitle={`${staff.length} team member${staff.length === 1 ? '' : 's'}`}
        actions={
          <Button onClick={openAddForm}><Plus size={14} /> Add Member</Button>
        }
      />
      <div className="flex-1 overflow-y-auto p-6">
        <div className="mb-6">
          <Tabs
            active={filter}
            onChange={setFilter}
            tabs={[
              { id: 'all', label: 'All', count: staff.length, tone: 'brand' },
              { id: 'active', label: 'Active', count: staff.filter(s => s.status === 'active').length, tone: 'success' },
              { id: 'inactive', label: 'Inactive', count: staff.filter(s => s.status !== 'active').length, tone: 'gray' },
            ]}
          />
        </div>
        {staff.length <= 1 && (
          <EmptyState compact icon={UsersRound} title="You are the only one here"
            description="Add the engineers, drafters and managers who will be assigned work. Each gets a sign-in and sees only their own projects."
            action={{ label: 'Add a team member', icon: Plus, onClick: openAddForm }} />
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-4">
          {filtered.map(s => {
            const metrics = getMetrics(s.id)
            return (
              <div key={s.id} onClick={() => setSelected(s.id)} className="bg-surface-0 border border-surface-300 rounded-lg shadow-sm p-4 cursor-pointer hover:border-surface-400 transition-colors">
                <div className="flex items-start gap-3">
                  <Avatar name={s.name} size="lg" interactive={false} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-surface-900">{s.name}</p>
                      <StatusBadge status={s.status} />
                    </div>
                    <p className="text-xs text-surface-500 mt-1">{s.role}</p>
                    {s.department && <div className="mt-2"><Tag>{s.department}</Tag></div>}
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-3 mt-4 pt-3 border-t border-surface-50">
                  <div><p className="text-xs text-surface-500">Jobs</p><p className="text-sm font-semibold text-surface-800">{metrics.tasks}</p></div>
                  <div><p className="text-xs text-surface-500">Completed</p><p className="text-sm font-semibold text-success">{metrics.completed}</p></div>
                  <div><p className="text-xs text-surface-500">In Progress</p><p className="text-sm font-semibold text-info">{metrics.inProgress}</p></div>
                  <div><p className="text-xs text-surface-500">Hours</p><p className="text-sm font-semibold text-surface-800 font-mono">{metrics.totalHours}h</p></div>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Detail Modal */}
      <Modal open={!!person} onClose={() => setSelected(null)} title={person?.name || ''} wide>
        {person && (
          <StaffDetail
            person={person}
            tasks={tasks}
            timeLogs={timeLogs}
            staff={staff}
            onEdit={() => openEditForm(person)}
            onToggleStatus={() => handleToggle(person)}
          />
        )}
      </Modal>

      {/* Add/Edit Modal */}
      <Modal open={showForm} onClose={() => setShowForm(false)} title={editId ? 'Edit Staff Member' : 'Add Staff Member'} wide>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Full name" required>
              <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Ravi Sharma" required />
            </FormField>
            <FormField label="Role" required>
              <Select value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))} required>
                <option value="">Select role</option>
                {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
              </Select>
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Work email" required hint="They use this to sign in">
              <Input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="e.g. name@structflow.com" required />
            </FormField>
            <FormField label="Phone" optional>
              <Input value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} placeholder="e.g. +91 98765 43210" />
            </FormField>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <FormField label="Department" required={form.role !== FINANCE_ROLE} hint={form.role === FINANCE_ROLE ? 'Finance is not in a department' : 'Decides which dashboard tab they appear in'}>
              <Select value={form.role === FINANCE_ROLE ? '' : form.department} disabled={form.role === FINANCE_ROLE} onChange={e => { setError(''); setForm(f => ({ ...f, department: e.target.value })) }}>
                <option value="">Select department</option>
                {DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
              </Select>
            </FormField>
            <FormField label="Hourly rate (₹)" required hint="Used for project cost">
              <Input type="number" value={form.hourlyRate} onChange={e => setForm(f => ({ ...f, hourlyRate: e.target.value }))} placeholder="e.g. 1200" required />
            </FormField>
            <FormField label="Monthly salary (₹)" required hint="Amount per month">
              <Input type="number" value={form.monthlySalary} onChange={e => setForm(f => ({ ...f, monthlySalary: e.target.value }))} placeholder="e.g. 85000" required />
            </FormField>
          </div>
          <FormField label="Joining date" optional>
            <Input type="date" value={form.joinDate} onChange={e => setForm(f => ({ ...f, joinDate: e.target.value }))} />
          </FormField>
          {error && <p className="text-xs text-danger" role="alert">{error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button type="submit">{editId ? 'Save Changes' : 'Add Member'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

async function copySignIn(person) {
  const text = `StructFlow sign-in for ${person.name}\nEmail: ${person.email}\nPassword: ${passwordFor(person)}`
  try {
    await navigator.clipboard.writeText(text)
    useToast.getState().show({ title: 'Sign-in copied', detail: person.name })
  } catch {
    useToast.getState().show({ tone: 'warning', title: 'Could not copy', detail: 'Select the text and copy it by hand.' })
  }
}

function StaffDetail({ person, tasks: allTasks, timeLogs, staff, onEdit, onToggleStatus }) {
  const assignedTasks = allTasks.filter(t => t.assigneeId === person.id)
  const completed = assignedTasks.filter(t => t.status === 'done').length
  const totalHours = jobLogs(timeLogs).filter(l => l.staffId === person.id).reduce((s, l) => s + l.hours, 0)
  const onCalls = callMinutes(timeLogs.filter(l => l.staffId === person.id))
  const totalEstimated = assignedTasks.reduce((s, t) => s + (t.estimatedHours || 0), 0)
  const utilization = totalEstimated > 0 ? Math.round((totalHours / totalEstimated) * 100) : 0
  const completionRate = assignedTasks.length > 0 ? Math.round((completed / assignedTasks.length) * 100) : 0
  const projects = useStore(s => s.projects)
  const projectIds = [...new Set(assignedTasks.map(t => t.projectId))]

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-4">
          <Avatar name={person.name} size="lg" interactive={false} />
          <div>
            <p className="text-base font-semibold text-surface-900">{person.name}</p>
            <p className="text-sm text-surface-500">{[person.role, person.department].filter(Boolean).join(' · ')}</p>
            <div className="flex items-center gap-4 mt-2 text-xs text-surface-500">
              <span className="flex items-center gap-1"><Mail size={12} /> {person.email}</span>
              <span className="flex items-center gap-1"><Phone size={12} /> {person.phone}</span>
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={onEdit}><Pencil size={12} /> Edit</Button>
          <Button variant={person.status === 'active' ? 'ghost' : 'secondary'} size="sm" onClick={onToggleStatus}>
            {person.status === 'active' ? <><UserX size={12} /> Deactivate</> : <><UserCheck size={12} /> Activate</>}
          </Button>
        </div>
      </div>

      {person.status === 'active' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-surface-300 bg-surface-50 p-3">
          <div className="min-w-0">
            <p className="text-xs text-surface-500">Their test sign-in</p>
            <p className="text-sm font-mono text-surface-900 break-all" data-signin>{person.email} · {passwordFor(person)}</p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => copySignIn(person)}><Copy size={12} /> Copy</Button>
        </div>
      )}

      <div className="grid grid-cols-4 gap-4">
        {[
          { label: 'Completion Rate', value: `${completionRate}%` },
          { label: 'Total Hours', value: `${totalHours}h` },
          { label: 'Time on Calls', value: formatMinutes(onCalls) },
          { label: 'Utilization', value: `${utilization}%` },
        ].map(({ label, value }) => (
          <div key={label} className="bg-surface-50 border border-surface-300 rounded-lg p-3">
            <p className="text-xs text-surface-500">{label}</p>
            <p className="text-xl font-bold text-surface-900 font-mono">{value}</p>
          </div>
        ))}
      </div>

      <div>
        <p className="text-xs text-surface-500 mb-2">Active Projects</p>
        <div className="space-y-2">
          {projectIds.map(pid => {
            const project = projects.find(p => p.id === pid)
            if (!project) return null
            return (
              <div key={pid} className="flex items-center justify-between py-2">
                <span className="text-sm text-surface-700">{project.name}</span>
                <StatusBadge status={project.status} />
              </div>
            )
          })}
        </div>
      </div>

      <div>
        <p className="text-xs text-surface-500 mb-2">Assigned Jobs</p>
        <div className="space-y-1">
          {assignedTasks.slice(0, 8).map(t => (
            <div key={t.id} className="flex items-center justify-between py-2 border-b border-surface-50 last:border-0">
              <p className="text-sm text-surface-700 truncate flex-1 mr-4">{t.title}</p>
              <StatusBadge status={t.status} />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
