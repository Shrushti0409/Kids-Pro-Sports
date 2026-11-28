import {
  Activity,
  Building2,
  CalendarCheck2,
  ChevronDown,
  CircleDollarSign,
  ClipboardList,
  Dumbbell,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  MessageSquareText,
  Menu,
  UserRound,
  Users,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { useToast } from '../context/useToast'
import { getApiErrorMessage } from '../services/api'

const links = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/sports', label: 'Sports', icon: Dumbbell },
  { to: '/branches', label: 'Branches', icon: Building2 },
  { to: '/students', label: 'Students', icon: GraduationCap },
  { to: '/enquiries', label: 'Enquiries', icon: ClipboardList },
  { to: '/crm', label: 'Enquiry CRM', icon: MessageSquareText },
  { to: '/courses', label: 'Courses', icon: Activity },
  { to: '/batches', label: 'Batches', icon: Users },
  { to: '/fees', label: 'Fees & payments', icon: CircleDollarSign },
  { to: '/attendance', label: 'Attendance', icon: CalendarCheck2 },
  { to: '/users', label: 'Users', icon: UserRound },
]

function Navigation({ onNavigate, role }) {
  return (
    <nav aria-label="Main navigation" className="space-y-1">
      {links
        .filter(({ to }) => to !== '/users' || role === 'super_admin')
        .map(({ to, label, icon: Icon }) => (
        <NavLink
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              isActive
                ? 'bg-emerald-400 text-slate-950 shadow-sm'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`
          }
          key={to}
          onClick={onNavigate}
          to={to}
        >
          <Icon aria-hidden="true" className="size-[18px]" />
          {label}
        </NavLink>
        ))}
    </nav>
  )
}

export default function AppLayout() {
  const { user, logout } = useAuth()
  const { notify } = useToast()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)

  async function handleLogout() {
    setLoggingOut(true)
    try {
      await logout()
      navigate('/login', { replace: true })
    } catch (error) {
      notify(getApiErrorMessage(error, 'Could not sign out. Try again.'), 'error')
    } finally {
      setLoggingOut(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      {sidebarOpen && (
        <button
          aria-label="Close navigation overlay"
          className="fixed inset-0 z-30 bg-slate-950/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          type="button"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-800 bg-slate-950 text-white transition-transform lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-20 items-center justify-between border-b border-slate-800 px-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-400">
              Kids Pro
            </p>
            <p className="mt-1 text-sm font-semibold">Sports Academy</p>
          </div>
          <button
            aria-label="Close navigation"
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 lg:hidden"
            onClick={() => setSidebarOpen(false)}
            type="button"
          >
            <X className="size-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-5">
          <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">
            Academy
          </p>
          <Navigation onNavigate={() => setSidebarOpen(false)} role={user.role} />
        </div>
        <div className="border-t border-slate-800 p-3">
          <NavLink
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${
                isActive ? 'bg-slate-800 text-white' : 'text-slate-400 hover:bg-slate-800 hover:text-white'
              }`
            }
            onClick={() => setSidebarOpen(false)}
            to="/profile"
          >
            <UserRound className="size-[18px]" />
            My profile
          </NavLink>
        </div>
      </aside>

      <div className="min-h-screen lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-7">
          <button
            aria-label="Open navigation"
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            onClick={() => setSidebarOpen(true)}
            type="button"
          >
            <Menu className="size-5" />
          </button>
          <div className="hidden text-sm text-slate-500 sm:block">
            Academy management
          </div>
          <div className="relative ml-auto">
            <button
              aria-expanded={profileMenuOpen}
              className="flex items-center gap-3 rounded-xl px-2 py-1.5 text-left hover:bg-slate-50"
              onClick={() => setProfileMenuOpen((open) => !open)}
              type="button"
            >
              <span className="flex size-9 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-800">
                {user.name.slice(0, 1).toUpperCase()}
              </span>
              <span className="hidden sm:block">
                <span className="block max-w-40 truncate text-sm font-semibold">{user.name}</span>
                <span className="block text-xs text-slate-500">
                  {user.role === 'super_admin' ? 'Super Admin' : 'Admin / Principal'}
                </span>
              </span>
              <ChevronDown className="hidden size-4 text-slate-400 sm:block" />
            </button>
            {profileMenuOpen && (
              <div className="absolute right-0 mt-2 w-52 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                <NavLink
                  className="block rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100"
                  onClick={() => setProfileMenuOpen(false)}
                  to="/profile"
                >
                  Profile and password
                </NavLink>
                <button
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                  disabled={loggingOut}
                  onClick={handleLogout}
                  type="button"
                >
                  <LogOut className="size-4" />
                  {loggingOut ? 'Signing out…' : 'Sign out'}
                </button>
              </div>
            )}
          </div>
        </header>
        <main className="mx-auto max-w-[1600px] px-4 py-6 sm:px-7 sm:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
