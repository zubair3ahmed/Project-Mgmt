import { Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom'
import Sidebar from './components/Sidebar'
import Dashboard from './pages/Dashboard'
import Projects from './pages/Projects'
import ProjectDetail from './pages/ProjectDetail'
import Tasks from './pages/Tasks'
import Staff from './pages/Staff'
import TimeLog from './pages/TimeLog'
import Files from './pages/Files'
import Milestones from './pages/Milestones'
import Reports from './pages/Reports'
import Settings from './pages/Settings'
import Login from './pages/Login'
import FinanceHome from './pages/finance/FinanceHome'
import Payments from './pages/finance/Payments'
import FinanceProject from './pages/finance/FinanceProject'
import useStore from './store/useStore'
import useAuth from './store/useAuth'
import Toast from './components/Toast'
import CommandPalette from './components/CommandPalette'
import PersonDialog from './components/PersonDialog'
import ConfirmDialog from './components/ConfirmDialog'
import Tour from './components/Tour'
import GlobalModals from './components/GlobalModals'
import LiveSync from './components/LiveSync'

function Shell() {
  const user = useAuth(s => s.user)
  const collapsed = useStore(s => s.sidebarCollapsed)
  if (!user) return <Navigate to="/login" replace />
  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />
      <main
        className={`flex-1 flex flex-col overflow-hidden transition-[margin-left] duration-200 ${
          collapsed ? 'md:ml-[72px]' : 'md:ml-[240px]'
        }`}
      >
        <Outlet />
      </main>
      <Toast />
      <CommandPalette />
      <GlobalModals />
      <PersonDialog />
      <ConfirmDialog />
      <Tour />
      <LiveSync />
    </div>
  )
}

// old /tasks links keep working
function OldTasksLink() {
  const { search } = useLocation()
  return <Navigate to={`/jobs${search}`} replace />
}

// each role gets its own screens; anything else goes back to the start page
function Only({ roles, children }) {
  const role = useAuth(s => s.user?.role)
  return roles.includes(role) ? children : <Navigate to="/" replace />
}

// the same address shows finance its money view
function ByRole({ finance, others }) {
  return useAuth(s => s.user?.role) === 'finance' ? finance : others
}

const WORK = ['admin', 'member']

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<Shell />}>
        <Route path="/" element={<ByRole finance={<FinanceHome />} others={<Dashboard />} />} />
        <Route path="/projects" element={<Projects />} />
        <Route path="/projects/:id" element={<ByRole finance={<FinanceProject />} others={<ProjectDetail />} />} />
        <Route path="/jobs" element={<Only roles={WORK}><Tasks /></Only>} />
        <Route path="/tasks" element={<OldTasksLink />} />
        <Route path="/time-log" element={<Only roles={WORK}><TimeLog /></Only>} />
        <Route path="/files" element={<Only roles={WORK}><Files /></Only>} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/staff" element={<Only roles={['admin']}><Staff /></Only>} />
        <Route path="/milestones" element={<ByRole finance={<Payments />} others={<Milestones />} />} />
        <Route path="/reports" element={<Only roles={['admin', 'finance']}><Reports /></Only>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
