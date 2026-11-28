import { CalendarCheck2, GraduationCap, LayoutDashboard, LogOut, UserRound, Users } from 'lucide-react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { useToast } from '../context/useToast'
import { getApiErrorMessage } from '../services/api'
import { useState } from 'react'

const portalLinks = {
  parent: [{ to: '/parent', label: 'My children', icon: Users }],
  student: [{ to: '/student', label: 'My profile', icon: GraduationCap }],
  coach: [
    { to: '/coach', label: 'My batches', icon: LayoutDashboard },
    { to: '/coach#attendance', label: 'Attendance', icon: CalendarCheck2 },
  ],
}

export default function PortalLayout() {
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
          <p className="mt-1 text-sm font-semibold">Sports Academy</p>
        </div>
        <div className="flex-1 px-3 py-5">
          <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">
            {user.role.replace('_', ' ')} portal
          </p>
          <nav aria-label="Portal navigation" className="space-y-1">
            {(portalLinks[user.role] || []).map(({ to, label, icon: Icon }) => (
              <NavLink
                className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${isActive ? 'bg-emerald-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'}`}
                end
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
        </div>
        <button
          className="flex items-center gap-3 border-t border-slate-800 px-5 py-4 text-sm text-slate-300 hover:bg-slate-900"
          disabled={loggingOut}
          onClick={handleLogout}
          type="button"
        >
          <LogOut aria-hidden="true" className="size-4" />{loggingOut ? 'Signing out…' : 'Sign out'}
        </button>
      </aside>
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-7">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900">{user.name}</p>
            <p className="text-xs text-slate-500">{user.role.replace('_', ' ')}</p>
          </div>
          <button
            className="rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 lg:hidden"
            disabled={loggingOut}
            onClick={handleLogout}
            type="button"
          >
            {loggingOut ? 'Signing out…' : 'Sign out'}
          </button>
        </header>
        <nav aria-label="Mobile portal navigation" className="flex gap-2 overflow-x-auto border-b border-slate-200 bg-white px-4 py-2 lg:hidden">
          {(portalLinks[user.role] || []).map(({ to, label }) => (
            <NavLink className="whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100" end key={to} to={to}>{label}</NavLink>
          ))}
          <NavLink className="whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100" to="/profile">My profile</NavLink>
        </nav>
        <main className="mx-auto max-w-[1500px] px-4 py-6 sm:px-7 sm:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
