import { ClipboardList, LayoutDashboard, LogOut, UserRound } from 'lucide-react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { useAuth } from '../context/useAuth'
import { useToast } from '../context/useToast'
import { getApiErrorMessage } from '../services/api'

const links = [
  { to: '/crm', label: 'CRM overview', icon: LayoutDashboard, end: true },
  { to: '/crm/enquiries', label: 'Enquiries', icon: ClipboardList },
]

export default function CrmLayout() {
  const { user, logout } = useAuth()
  const { notify } = useToast()
  const navigate = useNavigate()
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
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-800 bg-slate-950 text-white lg:flex">
        <div className="border-b border-slate-800 px-5 py-5">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-400">Kids Pro</p>
          <p className="mt-1 text-sm font-semibold">Enquiry CRM</p>
        </div>
        <nav aria-label="CRM navigation" className="flex-1 space-y-1 px-3 py-5">
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${isActive ? 'bg-emerald-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'}`}
              end={end}
              key={to}
              to={to}
            >
              <Icon aria-hidden="true" className="size-[18px]" />{label}
            </NavLink>
          ))}
          <NavLink
            className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${isActive ? 'bg-slate-800 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
            to="/profile"
          >
            <UserRound aria-hidden="true" className="size-[18px]" />My profile
          </NavLink>
        </nav>
        <button className="flex items-center gap-3 border-t border-slate-800 px-5 py-4 text-sm text-slate-300 hover:bg-slate-900" disabled={loggingOut} onClick={handleLogout} type="button">
          <LogOut aria-hidden="true" className="size-4" />{loggingOut ? 'Signing out…' : 'Sign out'}
        </button>
      </aside>
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-7">
          <div>
            <p className="text-sm font-semibold text-slate-900">Enquiry CRM</p>
            <p className="text-xs text-slate-500">{user.name} · {user.role === 'enquiry_executive' ? 'Enquiry Executive' : user.role === 'super_admin' ? 'Super Admin' : 'Admin / Principal'}</p>
          </div>
          <button className="rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 lg:hidden" disabled={loggingOut} onClick={handleLogout} type="button">
            {loggingOut ? 'Signing out…' : 'Sign out'}
          </button>
        </header>
        <nav aria-label="Mobile CRM navigation" className="flex gap-2 border-b border-slate-200 bg-white px-4 py-2 lg:hidden">
          {links.map(({ to, label, end }) => <NavLink className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100" end={end} key={to} to={to}>{label}</NavLink>)}
          <NavLink className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100" to="/profile">Profile</NavLink>
        </nav>
        <main className="mx-auto max-w-[1600px] px-4 py-6 sm:px-7 sm:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
