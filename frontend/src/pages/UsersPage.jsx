import { Eye, EyeOff, KeyRound, Pencil, Plus, Search, UserRound } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { api, getApiErrorMessage } from '../services/api'
import { useAuth } from '../context/useAuth'
import { Button, DataTable, ErrorState, Modal, PageHeader, Pagination, StatusBadge } from '../components/ui'

const roles = [
  ['super_admin', 'Super Admin'],
  ['admin', 'Admin / Principal'],
  ['parent', 'Parent'],
  ['student', 'Student'],
  ['coach', 'Coach'],
  ['enquiry_executive', 'Enquiry Executive'],
]

const blankUser = () => ({
  name: '',
  email: '',
  mobile_number: '',
  role: 'admin',
  is_active: true,
  password: '',
  password_confirmation: '',
  branch_ids: [],
  student_ids: [],
  student_id: '',
  batch_ids: [],
})

const passwordHelp = 'At least 12 characters with uppercase, lowercase, a number, and a symbol.'

function MultiSelect({ id, label, options, value, onChange, required, hint }) {
  return (
    <label className="block text-sm font-medium text-slate-700" htmlFor={id}>
      {label}{required ? ' *' : ''}
      <select
        className="mt-1.5 min-h-28 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
        id={id}
        multiple
        onChange={(event) => onChange([...event.target.selectedOptions].map((option) => option.value))}
        required={required}
        value={value}
      >
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
      {hint && <span className="mt-1 block text-xs font-normal text-slate-500">{hint}</span>}
    </label>
  )
}

function PasswordInput({ id, label, value, onChange, error, required }) {
  const [visible, setVisible] = useState(false)
  return (
    <label className="block text-sm font-medium text-slate-700" htmlFor={id}>
      {label}{required ? ' *' : ''}
      <span className="relative mt-1.5 block">
        <input
          autoComplete="new-password"
          className="w-full rounded-xl border border-slate-300 px-3 py-2.5 pr-12"
          id={id}
          minLength={12}
          onChange={onChange}
          required={required}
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
      {error?.map((message) => <span className="mt-1 block text-xs text-rose-700" key={message}>{message}</span>)}
    </label>
  )
}

function UserForm({ user, item, options, onClose, onSaved }) {
  const [values, setValues] = useState(() => item ? {
    ...blankUser(),
    ...item,
    branch_ids: (item.branch_ids || []).map(String),
    student_ids: (item.student_ids || []).map(String),
    student_id: item.student_id ? String(item.student_id) : '',
    batch_ids: (item.batch_ids || []).map(String),
    password: '',
    password_confirmation: '',
  } : blankUser())
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const isEditing = Boolean(item)
  const isSelf = item?.id === user.id
  const selectedBranches = useMemo(() => new Set(values.branch_ids.map(Number)), [values.branch_ids])
  const availableBatches = options.batches.filter((batch) => selectedBranches.has(Number(batch.branch_id)))
  const isBranchRole = ['admin', 'coach', 'enquiry_executive'].includes(values.role)
  const linkedStudent = values.role === 'parent' || values.role === 'student'

  function change(name, value) {
    setValues((current) => ({ ...current, [name]: value }))
    setErrors((current) => ({ ...current, [name]: undefined }))
    setMessage('')
  }

  async function submit(event) {
    event.preventDefault()
    setSaving(true)
    setErrors({})
    setMessage('')
    const payload = {
      name: values.name,
      email: values.email,
      mobile_number: values.mobile_number || null,
      role: values.role,
      is_active: values.is_active,
    }

    if (values.password || !isEditing) {
      payload.password = values.password
      payload.password_confirmation = values.password_confirmation
    }
    if (isBranchRole) payload.branch_ids = values.branch_ids.map(Number)
    if (values.role === 'parent') payload.student_ids = values.student_ids.map(Number)
    if (values.role === 'student') payload.student_id = Number(values.student_id)
    if (values.role === 'coach') payload.batch_ids = values.batch_ids.map(Number)

    try {
      if (isEditing) await api.put(`/users/${item.id}`, payload)
      else await api.post('/users', payload)
      onSaved(isEditing ? 'User updated successfully.' : 'User created successfully.')
    } catch (requestError) {
      setErrors(requestError.response?.data?.errors || {})
      setMessage(getApiErrorMessage(requestError, 'Could not save this user.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal onClose={onClose} size="max-w-3xl" title={isEditing ? `Edit user · ${item.name}` : 'Add user account'}>
      <form className="space-y-5 px-5 py-5 sm:px-6" onSubmit={submit}>
        <p className="text-sm text-slate-500">Link accounts to existing academy records; this form does not create duplicate students or parents.</p>
        {message && <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800" role="alert">{message}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700" htmlFor="user-name">Full name *
            <input autoComplete="name" className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5" id="user-name" maxLength="255" onChange={(event) => change('name', event.target.value)} required value={values.name} />
            {errors.name?.map((error) => <span className="mt-1 block text-xs text-rose-700" key={error}>{error}</span>)}
          </label>
          <label className="block text-sm font-medium text-slate-700" htmlFor="user-email">Email / username *
            <input autoComplete="username" className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5" id="user-email" maxLength="255" onChange={(event) => change('email', event.target.value)} required type="email" value={values.email} />
            {errors.email?.map((error) => <span className="mt-1 block text-xs text-rose-700" key={error}>{error}</span>)}
          </label>
          <label className="block text-sm font-medium text-slate-700" htmlFor="user-mobile">Mobile number
            <input autoComplete="tel" className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5" id="user-mobile" maxLength="32" onChange={(event) => change('mobile_number', event.target.value)} type="tel" value={values.mobile_number || ''} />
            {errors.mobile_number?.map((error) => <span className="mt-1 block text-xs text-rose-700" key={error}>{error}</span>)}
          </label>
          <label className="block text-sm font-medium text-slate-700" htmlFor="user-role">Role *
            <select className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5" disabled={isSelf} id="user-role" onChange={(event) => change('role', event.target.value)} required value={values.role}>
              {roles.map(([role, label]) => <option key={role} value={role}>{label}</option>)}
            </select>
            {isSelf && <span className="mt-1 block text-xs font-normal text-slate-500">Your account role cannot be changed here.</span>}
            {errors.role?.map((error) => <span className="mt-1 block text-xs text-rose-700" key={error}>{error}</span>)}
          </label>

          {!isEditing && (
            <>
              <PasswordInput error={errors.password} id="user-password" label="Password" onChange={(event) => change('password', event.target.value)} required value={values.password} />
              <PasswordInput error={errors.password} id="user-password-confirm" label="Confirm password" onChange={(event) => change('password_confirmation', event.target.value)} required value={values.password_confirmation} />
              <p className="text-xs text-slate-500 sm:col-span-2">{passwordHelp}</p>
            </>
          )}

          {isEditing && (
            <label className="flex items-center gap-3 text-sm font-medium text-slate-700">
              <input checked={values.is_active} disabled={isSelf} onChange={(event) => change('is_active', event.target.checked)} type="checkbox" />
              Account is active
              {errors.is_active?.map((error) => <span className="text-xs text-rose-700" key={error}>{error}</span>)}
            </label>
          )}

          {isBranchRole && (
            <div className="sm:col-span-2">
              <MultiSelect
                hint="Hold Ctrl (Windows) or Command (Mac) to select multiple branches."
                id="user-branches"
                label="Branch assignment"
                onChange={(value) => {
                  change('branch_ids', value)
                  change('batch_ids', values.batch_ids.filter((id) => options.batches.some((batch) => String(batch.id) === id && value.includes(String(batch.branch_id)))))
                }}
                options={options.branches.map((branch) => ({ value: String(branch.id), label: branch.name }))}
                required
                value={values.branch_ids}
              />
              {errors.branch_ids?.map((error) => <p className="mt-1 text-xs text-rose-700" key={error}>{error}</p>)}
            </div>
          )}

          {values.role === 'parent' && (
            <div className="sm:col-span-2">
              <MultiSelect
                hint="Only existing student records can be linked."
                id="parent-students"
                label="Linked children / students"
                onChange={(value) => change('student_ids', value)}
                options={options.students.map((student) => ({ value: String(student.id), label: `${student.name} · ${student.branch?.name || 'Branch not set'}` }))}
                required
                value={values.student_ids}
              />
              {errors.student_ids?.map((error) => <p className="mt-1 text-xs text-rose-700" key={error}>{error}</p>)}
              {errors['student_ids.0']?.map((error) => <p className="mt-1 text-xs text-rose-700" key={error}>{error}</p>)}
            </div>
          )}

          {values.role === 'student' && (
            <label className="block text-sm font-medium text-slate-700 sm:col-span-2" htmlFor="student-link">Student profile link *
              <select className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5" id="student-link" onChange={(event) => change('student_id', event.target.value)} required value={values.student_id}>
                <option value="">Select an unlinked student profile</option>
                {options.students.filter((student) => !student.user_id || String(student.user_id) === String(item?.id)).map((student) => <option key={student.id} value={student.id}>{student.name} · {student.branch?.name || 'Branch not set'}</option>)}
              </select>
              {errors.student_id?.map((error) => <span className="mt-1 block text-xs text-rose-700" key={error}>{error}</span>)}
            </label>
          )}

          {values.role === 'coach' && (
            <div className="sm:col-span-2">
              <MultiSelect
                hint="Only batches in the selected branches can be assigned."
                id="coach-batches"
                label="Assigned batches"
                onChange={(value) => change('batch_ids', value)}
                options={availableBatches.map((batch) => ({ value: String(batch.id), label: `${batch.name} · ${batch.branch?.name || 'Branch'}` }))}
                required
                value={values.batch_ids.filter((id) => availableBatches.some((batch) => String(batch.id) === id))}
              />
              {errors.batch_ids?.map((error) => <p className="mt-1 text-xs text-rose-700" key={error}>{error}</p>)}
              {errors['batch_ids.0']?.map((error) => <p className="mt-1 text-xs text-rose-700" key={error}>{error}</p>)}
            </div>
          )}

          {!linkedStudent && errors.branch_ids && !isBranchRole && (
            <p className="text-xs text-rose-700 sm:col-span-2">{errors.branch_ids[0]}</p>
          )}
        </div>
        {!isEditing && (
          <label className="flex items-center gap-3 text-sm font-medium text-slate-700">
            <input checked={values.is_active} onChange={(event) => change('is_active', event.target.checked)} type="checkbox" />
            Account is active
          </label>
        )}
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <Button onClick={onClose} type="button" variant="secondary">Cancel</Button>
          <Button disabled={saving} type="submit">{saving ? 'Saving…' : isEditing ? 'Save user' : 'Create user'}</Button>
        </div>
      </form>
    </Modal>
  )
}

function PasswordResetModal({ user, onClose, onSaved }) {
  const [values, setValues] = useState({ password: '', password_confirmation: '' })
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setSaving(true)
    setErrors({})
    setMessage('')
    try {
      await api.post(`/users/${user.id}/reset-password`, values)
      onSaved()
    } catch (requestError) {
      setErrors(requestError.response?.data?.errors || {})
      setMessage(getApiErrorMessage(requestError, 'Could not reset this password.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal onClose={onClose} title={`Reset password · ${user.name}`} size="max-w-xl">
      <form className="space-y-4 px-5 py-5 sm:px-6" onSubmit={submit}>
        {message && <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800" role="alert">{message}</p>}
        <PasswordInput error={errors.password} id="reset-password" label="New password" onChange={(event) => setValues((current) => ({ ...current, password: event.target.value }))} required value={values.password} />
        <PasswordInput error={errors.password} id="reset-password-confirm" label="Confirm new password" onChange={(event) => setValues((current) => ({ ...current, password_confirmation: event.target.value }))} required value={values.password_confirmation} />
        <p className="text-xs text-slate-500">{passwordHelp}</p>
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4"><Button onClick={onClose} type="button" variant="secondary">Cancel</Button><Button disabled={saving} type="submit">{saving ? 'Saving…' : 'Reset password'}</Button></div>
      </form>
    </Modal>
  )
}

export default function UsersPage() {
  const { user: currentUser } = useAuth()
  const [users, setUsers] = useState([])
  const [branches, setBranches] = useState([])
  const [students, setStudents] = useState([])
  const [batches, setBatches] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [optionsError, setOptionsError] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ current_page: 1, last_page: 1, total: 0 })
  const [search, setSearch] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [resetUser, setResetUser] = useState(null)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([
      api.get('/branches', { params: { per_page: 100 } }),
      api.get('/students', { params: { per_page: 100 } }),
      api.get('/batches', { params: { per_page: 100 } }),
    ]).then(([branchResponse, studentResponse, batchResponse]) => {
      if (!active) return
      setBranches(branchResponse.data.data.items)
      setStudents(studentResponse.data.data.items)
      setBatches(batchResponse.data.data.items)
    }).catch((requestError) => {
      if (active) setOptionsError(getApiErrorMessage(requestError, 'Could not load assignment options.'))
    })
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    const params = { per_page: 15, page }
    if (appliedSearch) params.search = appliedSearch
    if (roleFilter) params.role = roleFilter
    if (statusFilter !== '') params.is_active = statusFilter
    api.get('/users', { params }).then((response) => {
      if (!active) return
      setUsers(response.data.data.items)
      setPagination(response.data.data.pagination)
      setError('')
      setLoading(false)
    }).catch((requestError) => {
      if (!active) return
      setError(getApiErrorMessage(requestError, 'Could not load users.'))
      setLoading(false)
    })
    return () => { active = false }
  }, [appliedSearch, page, reloadKey, roleFilter, statusFilter])

  function refresh() {
    setLoading(true)
    setReloadKey((key) => key + 1)
  }

  function saveComplete(message) {
    setFormOpen(false)
    setEditing(null)
    setNotice(message)
    refresh()
  }

  const columns = [
    { key: 'name', label: 'User', render: (item) => <span className="inline-flex items-center gap-2 font-semibold"><span className="grid size-8 place-items-center rounded-full bg-slate-100 text-slate-500"><UserRound size={15} /></span>{item.name}</span> },
    { key: 'email', label: 'Email / username' },
    { key: 'mobile_number', label: 'Mobile' },
    { key: 'role', label: 'Role', render: (item) => roles.find(([role]) => role === item.role)?.[1] || item.role },
    { key: 'branch_ids', label: 'Assignments', render: (item) => item.role === 'parent' ? `${item.student_ids?.length || 0} linked students` : item.role === 'student' ? (item.student_id ? 'Student profile linked' : 'No student link') : item.role === 'coach' ? `${item.batch_ids?.length || 0} batches` : `${item.branch_ids?.length || 0} branches` },
    { key: 'is_active', label: 'Status', render: (item) => <StatusBadge active={item.is_active} /> },
  ]

  return (
    <>
      <PageHeader
        action={<Button onClick={() => { setEditing(null); setFormOpen(true) }}><Plus className="size-4" />Add user</Button>}
        description="Create role-specific logins and link them to existing academy records. Passwords are never returned by the API."
        title="User management"
      />
      {notice && <p className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">{notice}</p>}
      {optionsError && <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800" role="alert">{optionsError}</p>}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <form className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row" onSubmit={(event) => { event.preventDefault(); setPage(1); setAppliedSearch(search.trim()) }}>
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Search users</span><Search aria-hidden="true" className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3 text-sm" onChange={(event) => setSearch(event.target.value)} placeholder="Search name, email or mobile…" value={search} />
          </label>
          <select aria-label="Filter by role" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" onChange={(event) => { setRoleFilter(event.target.value); setPage(1) }} value={roleFilter}>
            <option value="">All roles</option>{roles.map(([role, label]) => <option key={role} value={role}>{label}</option>)}
          </select>
          <select aria-label="Filter by account status" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" onChange={(event) => { setStatusFilter(event.target.value); setPage(1) }} value={statusFilter}>
            <option value="">All statuses</option><option value="1">Active</option><option value="0">Inactive</option>
          </select>
          <Button type="submit">Search</Button>
        </form>
        {error ? <div className="p-4"><ErrorState message={error} onRetry={refresh} /></div> : (
          <DataTable
            actions={(item) => (
              <>
                <button aria-label={`Edit ${item.name}`} className="rounded-lg p-2 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700" onClick={() => { setEditing(item); setFormOpen(true) }} type="button"><Pencil size={16} /></button>
                <button aria-label={`Reset password for ${item.name}`} className="inline-flex items-center gap-1 rounded-lg px-2 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100" onClick={() => setResetUser(item)} type="button"><KeyRound size={15} />Reset</button>
              </>
            )}
            columns={columns}
            emptyDescription="Add a role-specific login and link it to existing student, branch, or batch records."
            emptyTitle="No users found"
            loading={loading}
            rows={users}
          />
        )}
        <Pagination currentPage={pagination.current_page} lastPage={pagination.last_page} onChange={(nextPage) => { setPage(nextPage); setLoading(true) }} total={pagination.total} />
      </section>

      {formOpen && (
        <UserForm
          item={editing}
          onClose={() => { setFormOpen(false); setEditing(null) }}
          onSaved={saveComplete}
          options={{ branches, students, batches }}
          user={currentUser}
        />
      )}
      {resetUser && (
        <PasswordResetModal
          onClose={() => setResetUser(null)}
          onSaved={() => { setResetUser(null); setNotice(`Password reset for ${resetUser.name}.`); refresh() }}
          user={resetUser}
        />
      )}
    </>
  )
}
