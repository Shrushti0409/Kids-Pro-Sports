import { useState } from 'react'
import { LogOut, UserRound } from 'lucide-react'
import { api, getApiErrorMessage } from '../services/api'
import { useAuth } from '../context/useAuth'
import { useToast } from '../context/useToast'
import { Button, PageHeader } from '../components/ui'

const roleLabels = {
  super_admin: 'Super Admin',
  admin: 'Admin / Principal',
}

export default function ProfilePage() {
  const { user, logout, refreshUser } = useAuth()
  const { notify } = useToast()
  const [profile, setProfile] = useState(() => ({ name: user.name, email: user.email }))
  const [password, setPassword] = useState({ current_password: '', password: '', password_confirmation: '' })
  const [profileErrors, setProfileErrors] = useState({})
  const [passwordErrors, setPasswordErrors] = useState({})
  const [profileMessage, setProfileMessage] = useState('')
  const [passwordMessage, setPasswordMessage] = useState('')
  const [savingProfile, setSavingProfile] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  async function saveProfile(event) {
    event.preventDefault()
    setSavingProfile(true)
    setProfileErrors({})
    setProfileMessage('')
    try {
      const response = await api.put('/me', profile)
      setProfile({
        name: response.data.data.user.name,
        email: response.data.data.user.email,
      })
      await refreshUser()
      notify('Profile updated.')
    } catch (error) {
      setProfileErrors(error.response?.data?.errors || {})
      setProfileMessage(getApiErrorMessage(error, 'Could not update your profile.'))
    } finally {
      setSavingProfile(false)
    }
  }

  async function changePassword(event) {
    event.preventDefault()
    setSavingPassword(true)
    setPasswordErrors({})
    setPasswordMessage('')
    try {
      await api.put('/me/password', password)
      setPassword({ current_password: '', password: '', password_confirmation: '' })
      notify('Password changed successfully.')
    } catch (error) {
      setPasswordErrors(error.response?.data?.errors || {})
      setPasswordMessage(getApiErrorMessage(error, 'Could not change your password.'))
    } finally {
      setSavingPassword(false)
    }
  }

  async function handleLogout() {
    setIsLoggingOut(true)
    try {
      await logout()
    } catch (error) {
      notify(getApiErrorMessage(error, 'Unable to sign out. Please try again.'), 'error')
    } finally {
      setIsLoggingOut(false)
    }
  }

  return (
    <>
      <PageHeader
        description="Update your administrator details and account password."
        title="My profile"
      />
      <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
          <div className="flex size-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><UserRound className="size-5" /></div>
          <div><h2 className="font-bold text-slate-900">{user.name}</h2><p className="text-sm text-slate-500">{roleLabels[user.role] || user.role}</p></div>
          <Button className="ml-auto" disabled={isLoggingOut} onClick={handleLogout} type="button" variant="secondary"><LogOut className="size-4" />{isLoggingOut ? 'Signing out…' : 'Sign out'}</Button>
        </div>
        <form className="mt-5 space-y-4" onSubmit={saveProfile}>
          <h3 className="font-semibold text-slate-900">Profile details</h3>
          {profileMessage && <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800" role="alert">{profileMessage}</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              ['name', 'Full name', 'text'],
              ['email', 'Email / username', 'email'],
            ].map(([name, label, type]) => (
              <label className="text-sm font-medium text-slate-700" htmlFor={name} key={name}>
                {label} *
                <input autoComplete={name === 'email' ? 'username' : 'name'} className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5" id={name} onChange={(event) => setProfile((current) => ({ ...current, [name]: event.target.value }))} required type={type} value={profile[name]} />
                {profileErrors[name]?.map((error) => <span className="mt-1 block text-xs text-rose-700" key={error}>{error}</span>)}
              </label>
            ))}
          </div>
          <div className="flex justify-end"><Button disabled={savingProfile} type="submit">{savingProfile ? 'Saving…' : 'Save profile'}</Button></div>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-bold text-slate-900">Change password</h2>
        <p className="mt-1 text-sm text-slate-500">Use at least 12 characters with uppercase, lowercase, a number, and a symbol.</p>
        <form className="mt-5 space-y-4" onSubmit={changePassword}>
          {passwordMessage && <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800" role="alert">{passwordMessage}</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              ['current_password', 'Current password'],
              ['password', 'New password'],
              ['password_confirmation', 'Confirm new password'],
            ].map(([name, label]) => (
              <label className="text-sm font-medium text-slate-700" htmlFor={name} key={name}>
                {label} *
                <input autoComplete={name === 'current_password' ? 'current-password' : 'new-password'} className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5" id={name} minLength={name === 'current_password' ? undefined : 12} onChange={(event) => setPassword((current) => ({ ...current, [name]: event.target.value }))} required type="password" value={password[name]} />
                {passwordErrors[name]?.map((error) => <span className="mt-1 block text-xs text-rose-700" key={error}>{error}</span>)}
              </label>
            ))}
          </div>
          <div className="flex justify-end"><Button disabled={savingPassword} type="submit">{savingPassword ? 'Changing…' : 'Change password'}</Button></div>
        </form>
      </section>
    </>
  )
}
