import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, CornerDownLeft, Plus } from 'lucide-react'
import clsx from 'clsx'
import Modal from './Modal'
import Avatar from './Avatar'
import { FormField, Input, Select, Textarea, Button, Alert, Checkbox } from './FormField'
import useStore from '../store/useStore'
import useToast from '../store/useToast'
import useAuth from '../store/useAuth'
import { confirm } from '../store/useConfirm'
import { AutoTag, SmartSummary, Starters } from './SmartFill'
import { DropZone, AttachmentList } from './Attachments'
import { extOf, folderFor, formatSize } from '../lib/attachments'
import { ACCESS_LEVELS } from '../lib/access'
import LocationInput from './LocationInput'
import Flag from './Flag'
import { BASE, COUNTRIES, currencyForCountry } from '../lib/money'
import { addDays, iso } from '../lib/smartTask'
import { PROJECT_TYPES, TYPE_MONTHS, addMonths, parseProjectText, suggestManager, suggestTeam, clientMatches } from '../lib/smartProject'

const PRIORITIES = ['low', 'medium', 'high', 'urgent']
const STATUSES = [['planning', 'To Do'], ['in-progress', 'In Progress'], ['completed', 'Completed']]
const AUTO_KEYS = ['clientId', 'managerId', 'type', 'location', 'priority', 'startDate', 'endDate']
const DURATION_CHIPS = [3, 6, 12, 18]
const DEFAULTS = {
  raw: '', clientId: '', managerId: '', type: 'Residential', location: '', priority: 'medium', status: 'planning',
  country: 'IN', startDate: '', endDate: '', description: '', teamIds: [], access: {},
}

const fmtDate = d => new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

function Chip({ active, onClick, children, className }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={clsx(
        'h-8 px-3 rounded-md border text-sm font-medium capitalize whitespace-nowrap transition-colors',
        active ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-surface-300 bg-surface-0 text-surface-600 hover:bg-surface-50',
        className
      )}
    >
      {children}
    </button>
  )
}

export default function ProjectFormModal({ open, onClose, project, onAddClient }) {
  const projects = useStore(s => s.projects)
  const staff = useStore(s => s.staff)
  const clients = useStore(s => s.clients)
  const tasks = useStore(s => s.tasks)
  const me = useAuth(s => s.user)
  const isAdmin = me?.role === 'admin'
  const addProject = useStore(s => s.addProject)
  const updateProject = useStore(s => s.updateProject)

  const editing = !!project
  const ctx = useMemo(() => ({ clients, staff, projects, tasks }), [clients, staff, projects, tasks])
  const touched = useRef(new Set())
  const fromText = useRef(new Set())
  const clientCount = useRef(clients.length)
  const [form, setForm] = useState(DEFAULTS)
  const [errors, setErrors] = useState({})
  const [more, setMore] = useState(false)
  const [attachments, setAttachments] = useState([])
  const [stageTemplate, setStageTemplate] = useState(true)

  function autofill(f) {
    const n = { ...f }
    const { found } = parseProjectText(f.raw, ctx)
    for (const k of AUTO_KEYS) {
      if (touched.current.has(k)) continue
      if (found[k] !== undefined) { n[k] = found[k]; fromText.current.add(k) }
      else if (fromText.current.has(k)) { n[k] = DEFAULTS[k]; fromText.current.delete(k) }
    }
    if (!touched.current.has('type') && found.type === undefined) n.type = DEFAULTS.type
    if (!touched.current.has('startDate') && found.startDate === undefined) n.startDate = iso(new Date())
    if (!touched.current.has('endDate') && found.endDate === undefined) {
      const months = found.durationMonths ?? TYPE_MONTHS[n.type]
      const base = n.startDate ? new Date(n.startDate + 'T00:00:00') : new Date()
      n.endDate = addMonths(months, base)
    }
    if (!touched.current.has('managerId')) {
      // someone creating their own project usually runs it; the admin gets the least-loaded manager
      n.managerId = found.managerId ?? (isAdmin ? suggestManager(ctx)[0]?.id : me?.staffId) ?? ''
    }
    if (!touched.current.has('teamIds')) {
      n.teamIds = suggestTeam({ type: n.type, managerId: n.managerId, staff, tasks }, 3).map(s => s.id)
    } else {
      n.teamIds = n.teamIds.filter(id => id !== n.managerId)
    }
    return n
  }

  useEffect(() => {
    if (!open) return
    fromText.current = new Set()
    setErrors({})
    setAttachments([])
    setStageTemplate(true)
    if (project) {
      touched.current = new Set([...Object.keys(DEFAULTS), 'teamIds'])
      setForm({
        raw: project.name, clientId: project.clientId, managerId: project.managerId, type: project.type, location: project.location,
        priority: project.priority, status: project.status, startDate: project.startDate,
        country: project.country || 'IN',
        endDate: project.endDate, description: project.description || '', teamIds: [...project.teamIds], access: { ...(project.access || {}) },
      })
      setMore(true)
    } else {
      touched.current = new Set()
      setMore(false)
      setForm(autofill({ ...DEFAULTS }))
    }
    clientCount.current = clients.length
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, project])

  useEffect(() => {
    if (open && clients.length > clientCount.current) setField('clientId', clients[clients.length - 1].id)
    clientCount.current = clients.length
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clients.length])

  const parsed = useMemo(() => parseProjectText(form.raw, ctx), [form.raw, ctx])
  const managers = useMemo(() => suggestManager(ctx), [ctx])
  const teamPool = useMemo(
    () => staff.filter(s => s.status === 'active' && s.id !== form.managerId && s.department),
    [staff, form.managerId]
  )

  const found = parsed.found
  const isAuto = k => !editing && !touched.current.has(k) && form[k] !== '' && form[k] != null
  const matches = !editing && form.raw ? clientMatches(form.raw, clients) : []
  const clientAmbiguous = matches.length > 1 && !form.clientId
  const words = form.raw.trim().split(/\s+/).filter(Boolean).length
  const nameOf = id => staff.find(s => s.id === id)?.name
  const typeNow = form.type
  const assumed = editing ? [] : [
    isAuto('managerId') && found.managerId === undefined && { key: 'managerId', label: 'Project manager', value: nameOf(form.managerId), why: isAdmin ? 'The project manager or lead with the fewest active projects.' : 'You are creating the project.', onUndo: () => setField('managerId', '') },
    !touched.current.has('teamIds') && form.teamIds.length > 0 && { key: 'teamIds', label: 'Team', value: form.teamIds.map(id => nameOf(id)?.split(' ')[0]).join(', '), why: `The departments ${typeNow.toLowerCase()} work needs, and current workload.`, onUndo: () => { touched.current.add('teamIds'); setForm(f => ({ ...f, teamIds: [] })) } },
    isAuto('endDate') && found.endDate === undefined && { key: 'endDate', label: 'End date', value: form.endDate && fmtDate(form.endDate), why: found.durationMonths ? `Start date plus the ${found.durationMonths} months in your text.` : `Typical ${TYPE_MONTHS[typeNow]}-month duration for ${typeNow.toLowerCase()} projects.`, onUndo: () => setField('endDate', '') },
  ].filter(Boolean)
  const notes = [
    clientAmbiguous && `Several clients match (${matches.map(c => c.name).join(', ')}). Pick one below.`,
    !editing && words >= 3 && !form.location.trim() && "I couldn't find a location. Add one below.",
  ].filter(Boolean)
  const starters = !editing && !form.raw.trim() && clients.length >= 3 ? [
    `${clients[0].name.split(' ')[0]} residential towers Bangalore 12 months`,
    `${clients[1].name.split(' ')[0]} office park Mumbai 9 months${managers[0] ? ' @' + managers[0].name.split(' ')[0] : ''}`,
    `${clients[2].name.split(' ')[0]} warehouse shed Pune 6 months !high`,
  ] : []

  function setField(key, value) {
    touched.current.add(key)
    setForm(f => autofill({ ...f, [key]: value }))
    setErrors(e => ({ ...e, [key]: undefined }))
  }

  function onTitle(e) {
    const raw = e.target.value
    setForm(f => (editing ? { ...f, raw } : autofill({ ...f, raw })))
    setErrors(er => ({ ...er, raw: undefined }))
  }

  function setCountry(country) {
    touched.current.add('country')
    setForm(f => autofill({ ...f, country }))
  }

  function pickLocation({ location, country }) {
    if (country && country !== form.country) setCountry(country)
    setField('location', location)
  }

  function setDuration(months) {
    touched.current.add('endDate')
    setForm(f => ({ ...f, endDate: addMonths(months, new Date((f.startDate || iso(new Date())) + 'T00:00:00')) }))
  }

  function toggleTeam(id) {
    touched.current.add('teamIds')
    setForm(f => ({ ...f, teamIds: f.teamIds.includes(id) ? f.teamIds.filter(t => t !== id) : [...f.teamIds, id] }))
  }

  async function submit(e) {
    e?.preventDefault()
    const name = editing ? form.raw.trim() : (parsed.name || form.raw.trim())
    const errs = {}
    if (!name) errs.raw = 'Give the project a name'
    if (!form.clientId) errs.clientId = 'Pick a client'
    if (!form.managerId) errs.managerId = 'Pick a project manager'
    if (!form.location.trim()) errs.location = 'Add a location'
    if (form.endDate && form.startDate && form.endDate < form.startDate) errs.endDate = 'End date is before the start'
    // a project can only be completed once everything in it is finished
    const completing = editing && form.status === 'completed' && project.status !== 'completed'
    if (completing) {
      const ms = useStore.getState().milestones.filter(m => m.projectId === project.id)
      const openMs = ms.filter(m => m.status !== 'completed')
      const openJobs = tasks.filter(t => t.projectId === project.id && t.status !== 'done')
      if (!ms.length) errs.status = 'This project has no milestones. Add and finish them before completing it.'
      else if (openMs.length || openJobs.length) errs.status = `Not ready to complete: ${[openMs.length && `${openMs.length} milestone${openMs.length > 1 ? 's' : ''} still open`, openJobs.length && `${openJobs.length} job${openJobs.length > 1 ? 's' : ''} not done`].filter(Boolean).join(' and ')}.`
      if (errs.status) setMore(true)
    }
    setErrors(errs)
    if (Object.keys(errs).length) return
    if (completing && !(await confirm({ title: 'Complete this project?', message: `“${name}” will be closed. Its milestones, jobs and hours become read-only.`, details: ['Payments can still be marked paid. You can reopen the project later.'], confirmLabel: 'Complete project' }))) return

    const data = {
      name, clientId: form.clientId, type: form.type, location: form.location.trim(), priority: form.priority,
      status: form.status, startDate: form.startDate, endDate: form.endDate,
      description: form.description, managerId: form.managerId, teamIds: form.teamIds, country: form.country,
      access: Object.fromEntries(form.teamIds.map(id => [id, form.access[id] || 'write'])),
    }
    // a team member never locks themselves out of a project they create or edit
    if (!isAdmin && data.managerId !== me.staffId) {
      if (!data.teamIds.includes(me.staffId)) data.teamIds = [...data.teamIds, me.staffId]
      data.access = { ...data.access, [me.staffId]: 'write' }
    }
    if (editing) {
      updateProject(project.id, data)
      useToast.getState().show({ title: 'Project saved', detail: name })
    }
    else {
      // finance adds the contract value later; the currency starts from the country
      const currency = currencyForCountry(data.country)
      const newId = addProject({ ...data, currency, contractValue: 0, fxRate: currency === BASE ? 1 : '' })
      if (stageTemplate) useStore.getState().addMilestonesFromTemplate(newId)
      attachments.forEach(a => useStore.getState().addFile({
        name: a.name, projectId: newId, folder: folderFor(a), type: extOf(a.name) || 'file',
        size: formatSize(a.size), uploadedBy: me?.staffId || '', url: a.url,
      }))
      useToast.getState().show({
        title: 'Project created',
        detail: `${name} · PM ${nameOf(data.managerId)}${attachments.length ? ` · ${attachments.length} file${attachments.length > 1 ? 's' : ''}` : ''}`,
        actions: [
          { label: 'View', to: `/projects/${newId}` },
          { label: 'Undo', onClick: () => useStore.getState().deleteProject(newId) },
        ],
      })
    }
    onClose()
  }

  const detected = []
  if (!editing && form.raw) {
    const f = parsed.found
    if (f.clientId) detected.push(clients.find(c => c.id === f.clientId)?.name)
    if (f.type) detected.push(f.type)
    if (f.location) detected.push(f.location)
    if (f.managerId) detected.push('PM ' + staff.find(s => s.id === f.managerId)?.name)
    if (f.durationMonths) detected.push(f.durationMonths + ' months')
    if (f.startDate) detected.push('starts ' + fmtDate(f.startDate))
    if (f.endDate) detected.push('ends ' + fmtDate(f.endDate))
    if (f.priority) detected.push(f.priority + ' priority')
  }

  const months = form.startDate && form.endDate
    ? Math.round((new Date(form.endDate) - new Date(form.startDate)) / (30.44 * 86400000))
    : null

  const footer = (
    <>
      <p className="text-sm text-surface-500 truncate">
        {months != null && `${months} months`}
        {form.teamIds.length > 0 && ` · ${form.teamIds.length + 1} people`}
      </p>
      <div className="flex items-center gap-2 shrink-0">
        <span className="hidden sm:flex items-center gap-1 text-xs text-surface-500 mr-1"><kbd className="font-sans">⌘</kbd><CornerDownLeft size={12} /></span>
        <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
        <Button type="submit" form="project-form">{editing ? 'Save Changes' : 'Create Project'}</Button>
      </div>
    </>
  )

  return (
    <Modal open={open} onClose={onClose} title={editing ? 'Edit Project' : 'New Project'} wide footer={footer}>
      <form
        id="project-form"
        onSubmit={submit}
        onKeyDown={e => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') submit(e) }}
        className="flex flex-col gap-5"
      >
        <FormField label="Project name" required hint={editing ? 'The name your team sees on the project.' : 'Type the name. You can add the city, duration, client, @manager and !priority on the same line, and the fields below fill in.'}>
          <Input
            autoFocus
            value={form.raw}
            onChange={onTitle}
            placeholder={editing ? 'e.g. Prestige Tech Park, Block A' : 'e.g. Tech Park Bangalore 12 months'}
            className={clsx('h-12 text-base', errors.raw && 'border-danger')}
          />
          {errors.raw && <p className="text-xs text-danger" role="alert">{errors.raw}</p>}
        </FormField>

        <Starters items={starters} onPick={t => onTitle({ target: { value: t } })} />
        <SmartSummary detected={detected} assumed={assumed} notes={notes} />
        {errors.status && <Alert tone="error">{errors.status}</Alert>}
        <p className="sr-only" aria-live="polite">
          {detected.length ? `Filled ${detected.length} fields from your text: ${detected.join(', ')}` : ''}
        </p>
        <div className="grid grid-cols-2 gap-4">
          <FormField label="Client" required tag={clientAmbiguous ? <AutoTag state="review" why="More than one client matches" /> : isAuto('clientId') ? <AutoTag why="Matched the client name in your text" /> : null}>
            <Select value={form.clientId} onChange={e => setField('clientId', e.target.value)} className={errors.clientId && 'border-danger'}>
              <option value="">Select client</option>
              {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
            {errors.clientId ? <p className="text-xs text-danger" role="alert">{errors.clientId}</p> : onAddClient && (
              <button type="button" onClick={onAddClient} className="flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline w-fit">
                <Plus size={12} /> New client
              </button>
            )}
          </FormField>
          <FormField label="Project manager" required tag={isAuto('managerId') ? <AutoTag why={found.managerId !== undefined ? 'From your @mention' : 'Fewest active projects'} /> : null}>
            <Select value={form.managerId} onChange={e => setField('managerId', e.target.value)} className={errors.managerId && 'border-danger'}>
              <option value="">Select project manager</option>
              {staff.filter(s => s.status === 'active' && (s.department || s.id === form.managerId)).map(s => <option key={s.id} value={s.id}>{s.name}{s.id === me?.staffId ? ' (you)' : ''} — {s.role}</option>)}
            </Select>
            {errors.managerId && <p className="text-xs text-danger">{errors.managerId}</p>}
          </FormField>
        </div>

        <FormField label="Project type" group>
          <div className="flex flex-wrap gap-2">
            {PROJECT_TYPES.map(t => <Chip key={t} active={form.type === t} onClick={() => setField('type', t)}>{t}</Chip>)}
          </div>
        </FormField>

        <div className="grid grid-cols-2 gap-4">
          <FormField label="Country" required hint="Narrows the location search">
            <Select value={form.country} onChange={e => setCountry(e.target.value)}>
              {COUNTRIES.map(c => <option key={c.code} value={c.code}><Flag code={c.code} />{c.name}</option>)}
            </Select>
          </FormField>
          <FormField label="Location" required hint="Type a few letters, then pick the place" tag={isAuto('location') ? <AutoTag why="Recognised in your text" /> : null}>
            <LocationInput value={form.location} country={form.country} onType={v => setField('location', v)} onPick={pickLocation} placeholder="e.g. Bangalore" className={errors.location && 'border-danger'} />
            {errors.location && <p className="text-xs text-danger">{errors.location}</p>}
          </FormField>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <FormField label="Start date">
            <Input type="date" value={form.startDate} onChange={e => setField('startDate', e.target.value)} />
          </FormField>
          <FormField label="End date">
            <Input type="date" min={form.startDate} value={form.endDate} onChange={e => setField('endDate', e.target.value)} className={errors.endDate && 'border-danger'} />
            {errors.endDate && <p className="text-xs text-danger">{errors.endDate}</p>}
          </FormField>
        </div>
        <div className="flex flex-wrap items-center gap-2 -mt-2">
          <span className="text-xs text-surface-500">Duration</span>
          {DURATION_CHIPS.map(m => <Chip key={m} active={months === m} onClick={() => setDuration(m)}>{m} months</Chip>)}
        </div>

        <FormField label="Priority" group>
          <div className="flex gap-2">
            {PRIORITIES.map(p => <Chip key={p} active={form.priority === p} onClick={() => setField('priority', p)}>{p}</Chip>)}
          </div>
        </FormField>

        <FormField label="Team and access" group hint="Only these people (and the manager) see the project. Tap to add or remove, then set what each can do.">
          <div className="flex flex-wrap gap-2">
            {teamPool.map(s => {
              const on = form.teamIds.includes(s.id)
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => toggleTeam(s.id)}
                  className={clsx(
                    'flex items-center gap-2 h-9 pl-1 pr-3 rounded-full border text-sm font-medium transition-colors',
                    on ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-surface-300 text-surface-600 hover:bg-surface-50'
                  )}
                >
                  <Avatar name={s.name} size="sm" interactive={false} />
                  {s.name.split(' ')[0]}
                </button>
              )
            })}
          </div>
          {form.teamIds.length > 0 && (
            <ul className="mt-2 border border-surface-300 rounded-lg divide-y divide-surface-200">
              {form.teamIds.map(id => {
                const person = staff.find(x => x.id === id)
                if (!person) return null
                const level = form.access[id] || 'write'
                return (
                  <li key={id} className="flex items-center gap-3 px-3 py-2">
                    <Avatar name={person.name} size="sm" interactive={false} />
                    <span className="flex-1 min-w-0 text-sm text-surface-800 truncate">{person.name}</span>
                    <Select size="sm" className="w-40" aria-label={`Access for ${person.name}`} value={level} onChange={e => setForm(f => ({ ...f, access: { ...f.access, [id]: e.target.value } }))}>
                      {ACCESS_LEVELS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </Select>
                  </li>
                )
              })}
            </ul>
          )}
        </FormField>

        {!editing && (
          <Checkbox checked={stageTemplate} onChange={e => setStageTemplate(e.target.checked)} label="Start with the six stage milestones" supporting="Work Order through Roof Details. Finance sets what each is worth; you can edit the dates afterwards." />
        )}

        {!editing && (
          <FormField label="Attachments" optional group hint="Work order, contract, drawings or site photos. They are filed in the project's Files.">
            <DropZone compact count={attachments.length} onAdd={atts => setAttachments(a => [...a, ...atts])} />
            <AttachmentList items={attachments} onRemove={a => { URL.revokeObjectURL(a.url); setAttachments(list => list.filter(x => x.id !== a.id)) }} />
          </FormField>
        )}

        <button
          type="button"
          onClick={() => setMore(m => !m)}
          className="flex items-center gap-2 text-sm font-semibold text-surface-600 hover:text-surface-800 w-fit"
        >
          <ChevronDown size={16} className={clsx('transition-transform', more && 'rotate-180')} />
          More options
          <span className="text-xs font-normal text-surface-500">status, description</span>
        </button>

        {more && (
          <div className="flex flex-col gap-4">
            <FormField label="Status">
              <Select value={form.status} onChange={e => setField('status', e.target.value)}>
                {STATUSES.filter(([v]) => (editing && isAdmin) || v !== 'completed').map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </Select>
              {errors.status && <p className="text-xs text-danger" role="alert">{errors.status}</p>}
            </FormField>
            <FormField label="Description" optional>
              <Textarea value={form.description} onChange={e => setField('description', e.target.value)} placeholder="e.g. 2 basements and 18 floors, RCC frame" />
            </FormField>
          </div>
        )}
      </form>
    </Modal>
  )
}
