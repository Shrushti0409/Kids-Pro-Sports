import { LoaderCircle } from 'lucide-react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { roleHome } from './roleHome'

function LoadingState({ message }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-6 text-slate-100">
      <div className="flex items-center gap-3 text-sm text-slate-300" role="status">
        <LoaderCircle aria-hidden="true" className="size-5 animate-spin text-emerald-400" />
        {message}
      </div>
    </main>
  )
}

export function GuestRoute({ children }) {
  const { status, user } = useAuth()

  if (status === 'loading') {
    return <LoadingState message="Checking your session..." />
  }

  if (status === 'authenticated') {
    return <Navigate to={roleHome[user.role] || '/dashboard'} replace />
  }

  return children
}

export function ProtectedRoute() {
  const { status, sessionError, refreshUser } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return <LoadingState message="Checking your session..." />
  }

  if (status === 'error') {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 px-6 text-slate-100">
        <section className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center shadow-xl">
          <h1 className="text-xl font-semibold">Could not verify your session</h1>
          <p className="mt-3 text-sm text-slate-400">{sessionError}</p>
          <button
            className="mt-6 rounded-lg bg-emerald-400 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-300"
            onClick={refreshUser}
            type="button"
          >
            Try again
          </button>
        </section>
      </main>
    )
  }

  if (status !== 'authenticated') {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  return <Outlet />
}
