import { useEffect, useState } from 'react'
import { Eye, EyeOff, Plus, ShieldCheck, Trash2 } from 'lucide-react'
import { Navigate, useNavigate } from 'react-router-dom'
import { api, getApiErrorMessage } from '../services/api'
import { Button, ErrorState } from '../components/ui'

const passwordHelp = 'At least 12 characters, including uppercase, lowercase, a number, and a symbol.'

function AccountPasswordInput({ id, label, value, onChange, error }) {
  const [visible, setVisible] = useState(false)

  return (
    <label className="text-sm font-medium text-slate-700" htmlFor={id}>
      {label} *
      <span className="relative mt-1.5 block">
        <input
          autoComplete="new-password"
          className="w-full rounded-xl border border-slate-300 px-3 py-2.5 pr-12"
          id={id}
          minLength={12}
          onChange={onChange}
          required
          type={visible ? 'text' : 'password'}
          value={value}
        />
        <button
          aria-controls={id}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-xl text-slate-500 hover:text-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          onClick={() => setVisible((current) => !current)}
          type="button"
        >
          {visible ? <EyeOff aria-hidden="true" size={17} /> : <Eye aria-hidden="true" size={17} />}
        </button>
      </span>
      <span className="mt-1 block text-xs font-normal text-slate-500">{passwordHelp}</span>
      {error?.map((message) => <span className="mt-1 block text-xs text-rose-700" key={message}>{message}</span>)}
    </label>
  )
}

function AccountFields({ prefix, values, errors, onChange, admin = false }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="text-sm font-medium text-slate-700">Full name *
        <input autoComplete="name" className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5" onChange={(event) => onChange('name', event.target.value)} required value={values.name} />
        {errors[`${prefix}.name`]?.map((error) => <span className="mt-1 block text-xs text-rose-700" key={error}>{error}</span>)}
      </label>
      <label className="text-sm font-medium text-slate-700">Email / username *
        <input autoComplete="username" className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5" onChange={(event) => onChange('email', event.target.value)} required type="email" value={values.email} />
        {errors[`${prefix}.email`]?.map((error) => <span className="mt-1 block text-xs text-rose-700" key={error}>{error}</span>)}
      </label>
      <AccountPasswordInput error={errors[`${prefix}.password`]} id={`${prefix}-password`} label="Password" onChange={(event) => onChange('password', event.target.value)} value={values.password} />
      <AccountPasswordInput error={errors[`${prefix}.password`]} id={`${prefix}-password-confirm`} label="Confirm password" onChange={(event) => onChange('password_confirmation', event.target.value)} value={values.password_confirmation} />
      {admin && <p className="text-xs text-slate-500 sm:col-span-2">Initial Admin accounts are assigned all existing branches. A Super Admin can change branch access later in User Management.</p>}
    </div>
  )
}

const blankAccount = () => ({ name: '', email: '', password: '', password_confirmation: '' })

export default function SetupPage() {
  const navigate = useNavigate()
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [superAdmin, setSuperAdmin] = useState(blankAccount)
  const [admins, setAdmins] = useState([])
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    api.get('/setup/status').then((response) => {
      if (!active) return
      setStatus(response.data.data.available ? 'available' : 'locked')
    }).catch((requestError) => {
      if (!active) return
      setError(getApiErrorMessage(requestError, 'Could not check initial setup availability.'))
      setStatus('error')
    })
    return () => { active = false }
  }, [])

  async function submit(event) {
    event.preventDefault()
    setErrors({})
    setError('')
    setSaving(true)
    try {
      await api.post('/setup/initial', { super_admin: superAdmin, admins })
      navigate('/login', { replace: true, state: { setupComplete: true } })
    } catch (requestError) {
      setErrors(requestError.response?.data?.errors || {})
      setError(getApiErrorMessage(requestError, 'Could not create the initial accounts.'))
      if (requestError.response?.status === 409) setStatus('locked')
    } finally {
      setSaving(false)
    }
  }

  if (status === 'loading') {
    return <main className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-200">Checking initial setup…</main>
  }
  if (status === 'locked') return <Navigate to="/login" replace />
  if (status === 'error') {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4">
        <div className="w-full max-w-lg rounded-2xl bg-white p-6">
          <ErrorState message={error} onRetry={() => { setStatus('loading'); setError(''); api.get('/setup/status').then((response) => setStatus(response.data.data.available ? 'available' : 'locked')).catch((requestError) => { setError(getApiErrorMessage(requestError, 'Could not check setup.')); setStatus('error') }) }} />
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-8 text-slate-100 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <header className="mb-6 text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-emerald-400 text-slate-950"><ShieldCheck className="size-7" /></div>
          <p className="mt-4 text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400">Kids Pro Sports Academy</p>
          <h1 className="mt-2 text-3xl font-bold">Initial account setup</h1>
          <p className="mt-2 text-sm text-slate-400">Create the first Super Admin and optionally add administrators. Setup locks after the Super Admin is created.</p>
        </header>

        <form className="space-y-5" onSubmit={submit}>
          {error && <p className="rounded-xl border border-rose-900 bg-rose-950/60 px-4 py-3 text-sm text-rose-200" role="alert">{error}</p>}
          <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 sm:p-6">
            <h2 className="mb-4 text-lg font-bold">Super Admin account</h2>
            <AccountFields errors={errors} onChange={(name, value) => setSuperAdmin((current) => ({ ...current, [name]: value }))} prefix="super_admin" values={superAdmin} />
          </section>

          <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div><h2 className="text-lg font-bold">Admin / Principal accounts</h2><p className="mt-1 text-sm text-slate-400">Optional. Add multiple accounts in this setup.</p></div>
              <Button onClick={() => setAdmins((current) => [...current, blankAccount()])} type="button" variant="secondary"><Plus className="size-4" />Add admin</Button>
            </div>
            {admins.length === 0 && <p className="rounded-xl border border-dashed border-slate-700 p-5 text-center text-sm text-slate-400">No additional administrators added.</p>}
            <div className="space-y-5">
              {admins.map((admin, index) => (
                <div className="rounded-xl border border-slate-800 p-4" key={index}>
                  <div className="mb-4 flex items-center justify-between">
                    <h3 className="font-semibold">Admin {index + 1}</h3>
                    <button aria-label={`Remove admin ${index + 1}`} className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-rose-300" onClick={() => setAdmins((current) => current.filter((_, itemIndex) => itemIndex !== index))} type="button"><Trash2 className="size-4" /></button>
                  </div>
                  <AccountFields admin errors={errors} onChange={(name, value) => setAdmins((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, [name]: value } : item))} prefix={`admins.${index}`} values={admin} />
                </div>
              ))}
            </div>
          </section>
          <Button className="w-full" disabled={saving} type="submit">{saving ? 'Creating accounts…' : 'Create initial accounts'}</Button>
        </form>
      </div>
    </main>
  )
}
