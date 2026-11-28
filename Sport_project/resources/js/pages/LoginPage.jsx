import { useState } from 'react'
import { Eye, EyeOff, ShieldCheck } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { roleHome } from '../components/roleHome'
import { getApiErrorMessage } from '../services/api'
import { useAuth } from '../context/useAuth'

export default function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [errors, setErrors] = useState({})
  const [errorMessage, setErrorMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setErrors({})
    setErrorMessage('')
    setIsSubmitting(true)

    try {
      const authenticatedUser = await login({ email, password })
      navigate(roleHome[authenticatedUser.role] || '/dashboard', { replace: true })
    } catch (error) {
      setErrors(error.response?.data?.errors || {})
      setErrorMessage(
        getApiErrorMessage(error, 'Login failed. Check the API connection and try again.'),
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-10 text-slate-100">
      <div className="w-full max-w-md">
        <header className="mb-8 text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-emerald-400 text-slate-950">
            <ShieldCheck aria-hidden="true" className="size-7" />
          </div>
          <p className="mt-5 text-xs font-semibold uppercase tracking-[0.22em] text-emerald-400">
            Kids Pro Sports Academy
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Sign in</h1>
          <p className="mt-2 text-sm text-slate-400">
            Access your Kids Pro Sports Academy portal.
          </p>
        </header>

        <form
          className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl sm:p-8"
          onSubmit={handleSubmit}
        >
          {errorMessage && (
            <p
              className="rounded-lg border border-rose-900 bg-rose-950/60 px-4 py-3 text-sm text-rose-200"
              role="alert"
            >
              {errorMessage}
            </p>
          )}

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-200" htmlFor="email">
              Email address
            </label>
            <input
              autoComplete="username"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/20"
              id="email"
              name="email"
              onChange={(event) => setEmail(event.target.value)}
              placeholder="admin@example.com"
              required
              type="email"
              value={email}
            />
            {errors.email?.map((message) => (
              <p className="mt-1.5 text-sm text-rose-300" key={message}>
                {message}
              </p>
            ))}
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-200" htmlFor="password">
              Password
            </label>
            <div className="relative">
              <input
                autoComplete="current-password"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-3 pr-12 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/20"
                id="password"
                name="password"
                onChange={(event) => setPassword(event.target.value)}
                required
                type={passwordVisible ? 'text' : 'password'}
                value={password}
              />
              <button
                aria-controls="password"
                aria-label={passwordVisible ? 'Hide password' : 'Show password'}
                aria-pressed={passwordVisible}
                className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-slate-400 hover:text-emerald-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                onClick={() => setPasswordVisible((visible) => !visible)}
                type="button"
              >
                {passwordVisible
                  ? <EyeOff aria-hidden="true" className="size-4" />
                  : <Eye aria-hidden="true" className="size-4" />}
              </button>
            </div>
            {errors.password?.map((message) => (
              <p className="mt-1.5 text-sm text-rose-300" key={message}>
                {message}
              </p>
            ))}
          </div>

          <button
            className="w-full rounded-lg bg-emerald-400 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isSubmitting}
            type="submit"
          >
            {isSubmitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-500">
          Secure role-based access · <Link className="text-emerald-400 hover:text-emerald-300" to="/setup">Initial account setup</Link>
        </p>
      </div>
    </main>
  )
}
