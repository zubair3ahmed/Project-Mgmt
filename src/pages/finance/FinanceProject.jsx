import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import Header from '../../components/Header'
import { StatusBadge } from '../../components/Badge'
import MilestoneProgress from '../../components/MilestoneProgress'
import Payments from './Payments'
import useStore from '../../store/useStore'
import { formatMoney, currencyOf, BASE } from '../../lib/money'

// A project as finance sees it: who it is for, what it is worth, and its payments.
export default function FinanceProject() {
  const { id } = useParams()
  const project = useStore(s => s.projects.find(p => p.id === id))
  const client = useStore(s => s.clients.find(c => c.id === project?.clientId))
  if (!project) return <div className="p-6">Project not found.</div>
  const code = currencyOf(project)
  const facts = [
    ['Status', <StatusBadge status={project.status} />],
    ['Client', client?.name || 'Not added'],
    ['Billing contact', client?.email || 'Not added'],
    ['Contract value', <span className="font-mono font-semibold">{project.contractValue ? formatMoney(project.contractValue, code) : 'Not added'}</span>],
    code !== BASE && ['Exchange rate', project.fxRate ? `1 ${code} = ₹${project.fxRate}` : 'Not added'],
  ].filter(Boolean)
  return (
    <div className="flex flex-col h-full">
      <Header title={project.name} subtitle={`${project.type} · ${project.location}`} />
      <div className="flex-1 overflow-y-auto">
        <div className="px-4 md:px-6 py-4 border-b border-surface-200 bg-surface-0 flex flex-col gap-4">
          <Link to="/projects" className="text-xs text-surface-500 hover:text-surface-800 flex items-center gap-1 w-fit"><ArrowLeft size={12} /> All projects</Link>
          <dl className="flex flex-wrap gap-x-10 gap-y-3">
            {facts.map(([k, v]) => <div key={k}><dt className="text-xs text-surface-500 mb-1">{k}</dt><dd className="text-sm text-surface-700">{v}</dd></div>)}
          </dl>
          <MilestoneProgress project={project} />
        </div>
        <div className="p-4 md:p-6"><Payments projectId={project.id} /></div>
      </div>
    </div>
  )
}
