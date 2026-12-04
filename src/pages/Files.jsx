import EmptyState from '../components/EmptyState'
import { useState } from 'react'
import { Upload, FileText, FileSpreadsheet, FileImage, Download, FolderOpen, Trash2 } from 'lucide-react'
import Header from '../components/Header'
import Avatar from '../components/Avatar'
import { CountBadge } from '../components/Badge'
import Modal from '../components/Modal'
import { FormField, Input, Select, Button } from '../components/FormField'
import useStore from '../store/useStore'
import { confirm } from '../store/useConfirm'
import useToast from '../store/useToast'
import { useAccess, isClosed } from '../lib/access'

const FILE_ICONS = {
  pdf: FileText,
  dwg: FileImage,
  xlsx: FileSpreadsheet,
  doc: FileText,
}

const FILE_TYPES = ['pdf', 'dwg', 'xlsx', 'doc', 'dxf', 'rvt', 'png', 'jpg']
const FOLDERS = ['Drawings', 'Reports', 'Estimates', 'Contracts', 'Site Photos', 'Correspondence', 'Specifications']

const emptyForm = { name: '', projectId: '', folder: '', type: 'pdf', size: '', uploadedBy: '' }

export default function FilesPage() {
  const allFiles = useStore(s => s.files)
  const allProjects = useStore(s => s.projects)
  const { isAdmin, staffId, myProjects, myProjectIds, writableProjects, canWrite } = useAccess()
  const projects = isAdmin ? allProjects : myProjects
  const files = isAdmin ? allFiles : allFiles.filter(f => myProjectIds.has(f.projectId))
  const staff = useStore(s => s.staff)
  const addFile = useStore(s => s.addFile)
  const deleteFile = useStore(s => s.deleteFile)

  const [filterProject, setFilterProject] = useState('all')
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(emptyForm)

  const filtered = filterProject === 'all' ? files : files.filter(f => f.projectId === filterProject)
  const folders = [...new Set(filtered.map(f => f.folder))]

  async function handleDelete(f) {
    const project = projects.find(p => p.id === f.projectId)
    const ok = await confirm({
      title: 'Delete this file?',
      message: `“${f.name}” will be removed from ${project?.name || 'the project'}.`,
      confirmLabel: 'Delete file',
      tone: 'danger',
    })
    if (!ok) return
    const snapshot = deleteFile(f.id)
    if (snapshot) {
      useToast.getState().show({
        tone: 'danger',
        title: 'File deleted',
        detail: f.name,
        actions: [{ label: 'Undo', onClick: () => useStore.getState().restoreFile(snapshot) }],
      })
    }
  }

  function handleSubmit(e) {
    e.preventDefault()
    addFile({ ...form, uploadedBy: isAdmin ? form.uploadedBy : staffId })
    setShowForm(false)
    setForm(emptyForm)
  }

  return (
    <div className="flex flex-col h-full">
      <Header
        title="Files"
        subtitle={`${files.length} files across ${projects.length} projects`}
        actions={(isAdmin || writableProjects.length > 0) && <Button onClick={() => setShowForm(true)}><Upload size={14} /> Upload</Button>}
      />

      <div className="px-6 py-3 border-b border-surface-100 bg-surface-0 flex flex-wrap items-center gap-3">
        <Select size="sm" aria-label="Project filter" className="w-auto min-w-40"
          value={filterProject}
          onChange={e => setFilterProject(e.target.value)}
        >
          <option value="all">All Projects</option>
          {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </Select>
        <span className="flex items-center gap-2 text-sm text-surface-500"><CountBadge count={filtered.length} tone="brand" /> files <CountBadge count={folders.length} /> folders</span>
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        {folders.length > 0 && (
          <div className="bg-surface-0 border border-surface-300 rounded-lg shadow-sm overflow-hidden">
            <table className="w-full table-fixed max-md:table-auto text-sm">
              <colgroup>
                <col />
                <col className="md:w-48" />
                <col className="md:w-32" />
                <col className="md:w-24" />
                <col className="md:w-28" />
              </colgroup>
              <thead>
                <tr className="bg-surface-200 text-xs font-semibold text-surface-700">
                  <th className="text-left px-4 py-3">File</th>
                  <th className="text-left px-4 py-3 max-md:hidden">Uploaded by</th>
                  <th className="text-left px-4 py-3 max-md:hidden">Date</th>
                  <th className="text-right px-4 py-3 max-md:hidden">Size</th>
                  <th className="text-right px-4 py-3">Actions</th>
                </tr>
              </thead>
              {folders.map(folder => {
                const folderFiles = filtered.filter(f => f.folder === folder)
                return (
                  <tbody key={folder}>
                    <tr className="bg-surface-50 border-t border-surface-200">
                      <th colSpan={5} scope="rowgroup" className="text-left px-4 py-2">
                        <span className="flex items-center gap-2">
                          <FolderOpen size={16} className="text-brand-500 shrink-0" />
                          <span className="text-sm font-semibold text-surface-800">{folder}</span>
                          <CountBadge count={folderFiles.length} />
                        </span>
                      </th>
                    </tr>
                    {folderFiles.map(f => {
                      const Icon = FILE_ICONS[f.type] || FileText
                      const uploader = staff.find(s => s.id === f.uploadedBy)
                      const project = projects.find(p => p.id === f.projectId)
                      return (
                        <tr key={f.id} className="h-16 border-t border-surface-200 hover:bg-brand-50">
                          <td className="px-4 py-2 align-middle max-md:w-full max-md:max-w-0">
                            <div className="flex items-center gap-3 min-w-0">
                              <Icon size={16} className="text-surface-500 shrink-0" />
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-surface-800 truncate" title={f.name}>{f.name}</p>
                                <p className="text-xs text-surface-500 truncate">{project?.name}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-2 align-middle max-md:hidden">
                            <div className="flex items-center gap-2 min-w-0">
                              {uploader && <Avatar name={uploader.name} size="sm" />}
                              <span className="text-xs text-surface-600 truncate">{uploader?.name || '—'}</span>
                            </div>
                          </td>
                          <td className="px-4 py-2 align-middle text-xs text-surface-600 whitespace-nowrap max-md:hidden">{f.date}</td>
                          <td className="px-4 py-2 align-middle text-xs font-mono text-surface-600 text-right whitespace-nowrap max-md:hidden">{f.size || '—'}</td>
                          <td className="px-4 py-2 align-middle">
                            <div className="flex items-center justify-end gap-1">
                              {f.url ? <a href={f.url} download={f.name} aria-label={`Download ${f.name}`} className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-surface-100 text-surface-500"><Download size={14} /></a> : <span className="w-8 h-8 flex items-center justify-center rounded-md text-surface-300" title="Demo file, no download"><Download size={14} /></span>}
                              {!isClosed(project) && (isAdmin || (f.uploadedBy === staffId && canWrite(f.projectId))) ? (
                                <button onClick={() => handleDelete(f)} aria-label={`Delete ${f.name}`} className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-danger-light text-surface-500 hover:text-danger"><Trash2 size={13} /></button>
                              ) : <span className="w-8 h-8" aria-hidden="true" />}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                )
              })}
            </table>
          </div>
        )}
        {folders.length === 0 && (
          <EmptyState icon={FolderOpen} title={files.length === 0 ? 'No files yet' : 'No files match'}
            description={files.length === 0 ? 'Drawings, calculations and reports are filed under a project and folder. Upload the first one to start the library.' : 'Try another project, or clear the search.'}
            action={files.length === 0 && (isAdmin || writableProjects.length > 0) ? { label: 'Upload a file', icon: Upload, onClick: () => setShowForm(true) } : undefined} />
        )}
      </div>

      <Modal open={showForm} onClose={() => setShowForm(false)} title="Upload File">
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="File name" required hint="Include the ending, such as .dwg or .pdf">
            <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Foundation-Layout-Block-A.dwg" required />
          </FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Project" required>
              <Select value={form.projectId} onChange={e => setForm(f => ({ ...f, projectId: e.target.value }))} required>
                <option value="">Select project</option>
                {(isAdmin ? projects.filter(p => !isClosed(p)) : writableProjects).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </Select>
            </FormField>
            <FormField label="Folder" required>
              <Select value={form.folder} onChange={e => setForm(f => ({ ...f, folder: e.target.value }))} required>
                <option value="">Select folder</option>
                {FOLDERS.map(f => <option key={f} value={f}>{f}</option>)}
              </Select>
            </FormField>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <FormField label="File type" required>
              <Select value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value }))} required>
                {FILE_TYPES.map(t => <option key={t} value={t}>.{t}</option>)}
              </Select>
            </FormField>
            <FormField label="File size" optional>
              <Input value={form.size} onChange={e => setForm(f => ({ ...f, size: e.target.value }))} placeholder="e.g. 2.4 MB" />
            </FormField>
            {isAdmin && (
            <FormField label="Uploaded by" required>
              <Select value={form.uploadedBy} onChange={e => setForm(f => ({ ...f, uploadedBy: e.target.value }))} required>
                <option value="">Select person</option>
                {staff.filter(s => s.status === 'active').map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Select>
            </FormField>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button type="submit">Upload File</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
