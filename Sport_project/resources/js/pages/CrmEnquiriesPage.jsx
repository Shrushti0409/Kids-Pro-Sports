import { ChevronLeft, ChevronRight, Phone, RefreshCw, Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { api, getApiErrorMessage } from '../services/api'
import { Button, EmptyState, ErrorState, Modal, PageHeader } from '../components/ui'

const statuses = [
  ['new', 'New'],
  ['contacted', 'Contacted'],
  ['follow_up_required', 'Follow-up Required'],
  ['follow_up_scheduled', 'Follow-up Scheduled'],
  ['interested', 'Interested'],
  ['not_interested', 'Not Interested'],
  ['converted', 'Converted'],
  ['closed', 'Closed'],
]

const statusClass = {
  new: 'bg-blue-50 text-blue-700',
  contacted: 'bg-violet-50 text-violet-700',
  follow_up_required: 'bg-amber-50 text-amber-800',
  follow_up_scheduled: 'bg-orange-50 text-orange-800',
  interested: 'bg-emerald-50 text-emerald-700',
  not_interested: 'bg-slate-100 text-slate-600',
  converted: 'bg-green-100 text-green-800',
  closed: 'bg-slate-100 text-slate-600',
}

function statusLabel(status) {
  return statuses.find(([value]) => value === status)?.[1] || status
}

function localDateTime() {
  const date = new Date()
  const offset = date.getTimezoneOffset() * 60000
  return new Date(date.getTime() - offset).toISOString().slice(0, 16)
}

function displayDate(value) {
  if (!value) return '—'
  return new Date(value).toLocaleString()
}

function StatusTag({ status }) {
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass[status] || 'bg-slate-100 text-slate-600'}`}>{statusLabel(status)}</span>
}

export default function CrmEnquiriesPage() {
  const { user } = useAuth()
  const isManager = ['super_admin', 'admin'].includes(user.role)
  const [searchParams] = useSearchParams()
  const [rows, setRows] = useState([])
  const [branches, setBranches] = useState([])
  const [executives, setExecutives] = useState([])
  const [pagination, setPagination] = useState({ current_page: 1, last_page: 1, total: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [optionsError, setOptionsError] = useState('')
  const [page, setPage] = useState(1)
  const [reloadKey, setReloadKey] = useState(0)
  const [search, setSearch] = useState(searchParams.get('search') || '')
  const [filters, setFilters] = useState({
    status: searchParams.get('status') || '',
    branch_id: searchParams.get('branch_id') || '',
    assigned_user_id: searchParams.get('assigned_user_id') || '',
    date_from: searchParams.get('date_from') || '',
    date_to: searchParams.get('date_to') || '',
    follow_up_bucket: searchParams.get('follow_up_bucket') || '',
    unassigned: searchParams.get('unassigned') === '1',
  })
  const [appliedSearch, setAppliedSearch] = useState(searchParams.get('search') || '')
  const [selectedId, setSelectedId] = useState('')
  const [detail, setDetail] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')
  const [statusSaving, setStatusSaving] = useState(false)
  const [actionError, setActionError] = useState('')
  const [followUpForm, setFollowUpForm] = useState({ follow_up_at: localDateTime(), status: 'completed', notes: '', result: '', next_follow_up_at: '' })
  const [followUpSaving, setFollowUpSaving] = useState(false)
  const [assignment, setAssignment] = useState({ branch_id: '', assigned_user_id: '' })
  const [assignmentSaving, setAssignmentSaving] = useState(false)
  const [conversion, setConversion] = useState({ branch_id: '', admission_date: '' })
  const [conversionSaving, setConversionSaving] = useState(false)

  useEffect(() => {
    if (!isManager) return undefined
    let active = true
    api.get('/branches', { params: { per_page: 100 } }).then((response) => {
      if (active) setBranches(response.data.data.items)
    }).catch((requestError) => {
      if (active) setOptionsError(getApiErrorMessage(requestError, 'Could not load branch options.'))
    })
    return () => { active = false }
  }, [isManager])

  const executiveBranchId = selectedId ? assignment.branch_id : filters.branch_id

  function applyDetail(enquiryId, enquiry) {
    setSelectedId(String(enquiryId))
    setDetail(enquiry)
    setDetailError('')
    setAssignment({
      branch_id: String(enquiry.branch_id || ''),
      assigned_user_id: String(enquiry.assigned_user_id || ''),
    })
    setConversion({
      branch_id: String(enquiry.branch_id || ''),
      admission_date: new Date().toISOString().slice(0, 10),
    })
    setFollowUpForm({ follow_up_at: localDateTime(), status: 'completed', notes: '', result: '', next_follow_up_at: '' })
  }

  useEffect(() => {
    if (!isManager) return undefined
    let active = true
    api.get('/crm/executives', { params: executiveBranchId ? { branch_id: executiveBranchId } : {} }).then((response) => {
      if (active) setExecutives(response.data.data)
    }).catch((requestError) => {
      if (active) setOptionsError(getApiErrorMessage(requestError, 'Could not load executive options.'))
    })
    return () => { active = false }
  }, [executiveBranchId, isManager, selectedId])

  useEffect(() => {
    let active = true
    const params = { per_page: 15, page }
    if (appliedSearch) params.search = appliedSearch
    Object.entries(filters).forEach(([key, value]) => {
      if (value === '' || value === false) return
      if (key === 'unassigned') params.unassigned = 1
      else params[key] = value
    })
    api.get('/crm/enquiries', { params }).then((response) => {
      if (!active) return
      setRows(response.data.data.items)
      setPagination(response.data.data.pagination)
      setError('')
      setLoading(false)
    }).catch((requestError) => {
      if (!active) return
      setError(getApiErrorMessage(requestError, 'Could not load enquiries.'))
      setLoading(false)
    })
    return () => { active = false }
  }, [appliedSearch, filters, page, reloadKey])

  async function loadDetail(enquiryId) {
    setSelectedId(String(enquiryId))
    setDetail(null)
    setDetailError('')
    setActionError('')
    setDetailLoading(true)
    try {
      const response = await api.get(`/crm/enquiries/${enquiryId}`)
      applyDetail(enquiryId, response.data.data)
    } catch (requestError) {
      setDetailError(getApiErrorMessage(requestError, 'Could not load enquiry details.'))
    } finally {
      setDetailLoading(false)
    }
  }

  useEffect(() => {
    const openId = searchParams.get('open')
    if (!openId) return undefined

    let active = true
    api.get(`/crm/enquiries/${openId}`).then((response) => {
      if (active) applyDetail(openId, response.data.data)
    }).catch((requestError) => {
      if (!active) return
      setSelectedId(openId)
      setDetailError(getApiErrorMessage(requestError, 'Could not load enquiry details.'))
    })

    return () => { active = false }
  }, [searchParams])

  const totalLabel = useMemo(() => `${pagination.total} ${pagination.total === 1 ? 'enquiry' : 'enquiries'}`, [pagination.total])

  function applyFilters(event) {
    event.preventDefault()
    setPage(1)
    setAppliedSearch(search.trim())
    setReloadKey((key) => key + 1)
  }

  function changeFilter(name, value) {
    setFilters((current) => ({ ...current, [name]: value }))
    if (name === 'branch_id') setFilters((current) => ({ ...current, branch_id: value, assigned_user_id: '' }))
  }

  async function updateStatus(event) {
    const status = event.target.value
    setActionError('')
    setStatusSaving(true)
    try {
      const response = await api.patch(`/crm/enquiries/${detail.id}`, { status })
      setDetail((current) => ({ ...current, ...response.data.data }))
      setReloadKey((key) => key + 1)
    } catch (requestError) {
      setActionError(getApiErrorMessage(requestError, 'Could not update this enquiry status.'))
    } finally {
      setStatusSaving(false)
    }
  }

  async function saveFollowUp(event) {
    event.preventDefault()
    setActionError('')
    setFollowUpSaving(true)
    try {
      const nextFollowUp = followUpForm.status === 'scheduled'
        ? (followUpForm.next_follow_up_at || followUpForm.follow_up_at)
        : (followUpForm.next_follow_up_at || null)
      await api.post(`/crm/enquiries/${detail.id}/follow-ups`, {
        ...followUpForm,
        next_follow_up_at: nextFollowUp,
      })
      await loadDetail(detail.id)
      setReloadKey((key) => key + 1)
    } catch (requestError) {
      setActionError(getApiErrorMessage(requestError, 'Could not save this follow-up.'))
    } finally {
      setFollowUpSaving(false)
    }
  }

  async function saveAssignment(event) {
    event.preventDefault()
    setActionError('')
    setAssignmentSaving(true)
    try {
      const response = await api.patch(`/crm/enquiries/${detail.id}/assignment`, {
        branch_id: assignment.branch_id || null,
        assigned_user_id: assignment.assigned_user_id || null,
      })
      setDetail((current) => ({ ...current, ...response.data.data }))
      setReloadKey((key) => key + 1)
    } catch (requestError) {
      setActionError(getApiErrorMessage(requestError, 'Could not update this assignment.'))
    } finally {
      setAssignmentSaving(false)
    }
  }

  async function convertEnquiry(event) {
    event.preventDefault()
    setActionError('')
    setConversionSaving(true)
    try {
      const response = await api.post(`/crm/enquiries/${detail.id}/convert`, conversion)
      setDetail((current) => ({
        ...current,
        status: 'converted',
        converted_student: response.data.data,
        converted_student_id: response.data.data.id,
      }))
      setReloadKey((key) => key + 1)
    } catch (requestError) {
      setActionError(getApiErrorMessage(requestError, 'Could not convert this enquiry to a student admission.'))
    } finally {
      setConversionSaving(false)
    }
  }

  return (
    <>
      <PageHeader
        description="Search, assign, and follow up on enquiries in your authorized scope."
        title="Enquiries"
        action={<Button onClick={() => setReloadKey((key) => key + 1)} variant="secondary"><RefreshCw aria-hidden="true" size={15} />Refresh</Button>}
      />
      {optionsError && <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800" role="alert">{optionsError}</p>}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <form className="grid gap-3 border-b border-slate-100 p-4 xl:grid-cols-[minmax(210px,1.3fr)_repeat(4,minmax(130px,1fr))_auto]" onSubmit={applyFilters}>
          <label className="relative block">
            <span className="sr-only">Search enquiries</span>
            <Search aria-hidden="true" className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3 text-sm" onChange={(event) => setSearch(event.target.value)} placeholder="Search name, parent, phone, email…" value={search} />
          </label>
          <select aria-label="Status" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" onChange={(event) => changeFilter('status', event.target.value)} value={filters.status}>
            <option value="">All statuses</option>
            {statuses.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          {isManager && (
            <select aria-label="Branch" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" onChange={(event) => changeFilter('branch_id', event.target.value)} value={filters.branch_id}>
              <option value="">All authorized branches</option>
              {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
            </select>
          )}
          {isManager && (
            <select aria-label="Assigned executive" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" onChange={(event) => changeFilter('assigned_user_id', event.target.value)} value={filters.assigned_user_id}>
              <option value="">All executives</option>
              {executives.map((executive) => <option key={executive.id} value={executive.id}>{executive.name}</option>)}
            </select>
          )}
          <input aria-label="Enquiry from date" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" onChange={(event) => changeFilter('date_from', event.target.value)} type="date" value={filters.date_from} />
          <input aria-label="Enquiry to date" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" onChange={(event) => changeFilter('date_to', event.target.value)} type="date" value={filters.date_to} />
          <select aria-label="Follow-up schedule" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" onChange={(event) => changeFilter('follow_up_bucket', event.target.value)} value={filters.follow_up_bucket}>
            <option value="">All follow-ups</option>
            <option value="today">Due today</option><option value="upcoming">Upcoming</option><option value="overdue">Overdue</option><option value="completed">Completed</option>
          </select>
          {isManager && (
            <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
              <input checked={filters.unassigned} onChange={(event) => changeFilter('unassigned', event.target.checked)} type="checkbox" />
              Unassigned
            </label>
          )}
          <Button type="submit">Apply filters</Button>
        </form>

        {error ? <div className="p-4"><ErrorState message={error} onRetry={() => setReloadKey((key) => key + 1)} /></div> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1180px] border-collapse text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  {['ID / Student', 'Parent / Contact', 'Sport', 'Branch', 'Enquiry date', 'Source', 'Assigned executive', 'Status', 'Next follow-up', 'Action'].map((heading) => <th className="px-4 py-3" key={heading}>{heading}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr><td className="px-4 py-12 text-center text-slate-500" colSpan="10">Loading enquiries…</td></tr>
                ) : rows.length === 0 ? (
                  <tr><td colSpan="10"><EmptyState title="No enquiries found" description="New website enquiries and assigned leads will appear here." /></td></tr>
                ) : rows.map((enquiry) => (
                  <tr className="hover:bg-slate-50/70" key={enquiry.id}>
                    <td className="px-4 py-3"><span className="block text-xs text-slate-400">#{enquiry.id}</span><span className="font-semibold text-slate-800">{enquiry.student_name}</span></td>
                    <td className="px-4 py-3"><span className="block font-medium text-slate-700">{enquiry.parent_name}</span><a className="text-xs text-slate-500 hover:text-emerald-700" href={`tel:${enquiry.contact_number}`}>{enquiry.contact_number}</a></td>
                    <td className="px-4 py-3 text-slate-600">{enquiry.sport?.name || '—'}</td>
                    <td className="px-4 py-3 text-slate-600">{enquiry.branch?.name || 'Unassigned'}</td>
                    <td className="px-4 py-3 text-slate-600">{enquiry.enquiry_date}</td>
                    <td className="px-4 py-3 text-slate-600">{enquiry.source === 'website' ? 'Website' : enquiry.source || 'Legacy'}</td>
                    <td className="px-4 py-3 text-slate-600">{enquiry.assigned_executive?.name || 'Unassigned'}</td>
                    <td className="px-4 py-3"><StatusTag status={enquiry.status} /></td>
                    <td className="px-4 py-3 text-slate-600">{displayDate(enquiry.next_follow_up_at)}</td>
                    <td className="px-4 py-3"><button className="rounded-lg px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50" onClick={() => loadDetail(enquiry.id)} type="button">Open</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <footer className="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <span>{totalLabel} · Page {pagination.current_page} of {pagination.last_page}</span>
          <div className="flex gap-2">
            <Button disabled={page <= 1} onClick={() => { setPage((current) => current - 1); setLoading(true) }} variant="secondary"><ChevronLeft size={16} />Previous</Button>
            <Button disabled={page >= pagination.last_page} onClick={() => { setPage((current) => current + 1); setLoading(true) }} variant="secondary">Next<ChevronRight size={16} /></Button>
          </div>
        </footer>
      </section>

      {selectedId && (
        <Modal onClose={() => { setSelectedId(''); setDetail(null) }} size="max-w-5xl" title={detail ? `Enquiry #${detail.id} · ${detail.student_name}` : 'Enquiry details'}>
          {detailLoading ? <div className="p-10 text-center text-sm text-slate-500">Loading enquiry…</div> : detailError ? <div className="p-5"><ErrorState message={detailError} onRetry={() => loadDetail(selectedId)} /></div> : detail && (
            <div className="grid gap-6 p-5 lg:grid-cols-[1.1fr_0.9fr] sm:p-6">
              <div className="space-y-5">
                <section className="rounded-xl border border-slate-200 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Student enquiry</p><h3 className="mt-1 text-xl font-bold text-slate-900">{detail.student_name}</h3></div>
                    <StatusTag status={detail.status} />
                  </div>
                  <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                    <div><dt className="text-xs text-slate-500">Parent / guardian</dt><dd className="mt-1 font-medium">{detail.parent_name}</dd></div>
                    <div><dt className="text-xs text-slate-500">Contact</dt><dd className="mt-1 flex items-center gap-2 font-medium"><a className="text-emerald-700" href={`tel:${detail.contact_number}`}>{detail.contact_number}</a><Phone aria-hidden="true" size={14} /></dd></div>
                    <div><dt className="text-xs text-slate-500">Email</dt><dd className="mt-1">{detail.email ? <a className="text-emerald-700" href={`mailto:${detail.email}`}>{detail.email}</a> : '—'}</dd></div>
                    <div><dt className="text-xs text-slate-500">Sport / branch</dt><dd className="mt-1">{detail.sport?.name || '—'} · {detail.branch?.name || 'Branch not selected'}</dd></div>
                    <div><dt className="text-xs text-slate-500">Source / enquiry date</dt><dd className="mt-1">{detail.source === 'website' ? 'Website' : detail.source || 'Legacy'} · {detail.enquiry_date}</dd></div>
                    <div><dt className="text-xs text-slate-500">Assigned executive</dt><dd className="mt-1">{detail.assigned_executive?.name || 'Unassigned'}</dd></div>
                    {detail.notes && <div className="sm:col-span-2"><dt className="text-xs text-slate-500">Visitor message</dt><dd className="mt-1 whitespace-pre-wrap">{detail.notes}</dd></div>}
                    {detail.converted_student && <div className="sm:col-span-2"><dt className="text-xs text-slate-500">Student admission</dt><dd className="mt-1"><Link className="font-semibold text-emerald-700 hover:underline" to={`/students/${detail.converted_student.id}`}>Open {detail.converted_student.name} record</Link></dd></div>}
                  </dl>
                </section>

                <section className="rounded-xl border border-slate-200 p-4">
                  <h3 className="font-bold text-slate-900">Follow-up history</h3>
                  {detail.follow_ups?.length ? (
                    <ol className="mt-4 space-y-3">
                      {detail.follow_ups.map((followUp) => (
                        <li className="border-l-2 border-emerald-300 pl-3" key={followUp.id}>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-800">{displayDate(followUp.follow_up_at)} · {followUp.executive?.name || 'Team'}</span>
                            <StatusTag status={followUp.status} />
                          </div>
                          <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{followUp.notes}</p>
                          {followUp.result && <p className="mt-1 text-xs text-slate-500">Result: {followUp.result}</p>}
                          {followUp.next_follow_up_at && <p className="mt-1 text-xs text-emerald-700">Next: {displayDate(followUp.next_follow_up_at)}</p>}
                        </li>
                      ))}
                    </ol>
                  ) : <p className="mt-3 text-sm text-slate-500">No follow-ups have been recorded.</p>}
                  {detail.status_history?.length > 0 && (
                    <details className="mt-4">
                      <summary className="cursor-pointer text-xs font-semibold text-slate-600">View status history</summary>
                      <ul className="mt-2 space-y-2 text-xs text-slate-500">
                        {detail.status_history.map((item) => <li key={item.id}>{displayDate(item.created_at)} · {statusLabel(item.from_status || 'created')} → {statusLabel(item.to_status)}{item.user?.name ? ` · ${item.user.name}` : ''}</li>)}
                      </ul>
                    </details>
                  )}
                </section>
              </div>

              <div className="space-y-5">
                <section className="rounded-xl border border-slate-200 p-4">
                  <h3 className="font-bold text-slate-900">CRM actions</h3>
                  {actionError && <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-800" role="alert">{actionError}</p>}
                  <label className="mt-4 block text-xs font-semibold text-slate-600" htmlFor="enquiry-status">Update status</label>
                  <select className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-sm" disabled={statusSaving || detail.status === 'converted'} id="enquiry-status" onChange={updateStatus} value={detail.status}>
                    {statuses.map(([value, label]) => <option disabled={value === 'converted' && !detail.converted_student_id} key={value} value={value}>{label}</option>)}
                  </select>
                  <p className="mt-2 text-xs text-slate-500">Status changes and follow-ups are retained in the enquiry history.</p>
                </section>

                <form className="space-y-3 rounded-xl border border-slate-200 p-4" onSubmit={saveFollowUp}>
                  <h3 className="font-bold text-slate-900">Record a follow-up</h3>
                  <label className="block text-xs font-semibold text-slate-600">Call / meeting date &amp; time
                    <input className="mt-1 w-full rounded-lg border border-slate-300 p-2 text-sm" onChange={(event) => setFollowUpForm((current) => ({ ...current, follow_up_at: event.target.value }))} required type="datetime-local" value={followUpForm.follow_up_at} />
                  </label>
                  <label className="block text-xs font-semibold text-slate-600">Activity
                    <select className="mt-1 w-full rounded-lg border border-slate-300 p-2 text-sm" onChange={(event) => setFollowUpForm((current) => ({ ...current, status: event.target.value }))} value={followUpForm.status}>
                      <option value="completed">Completed contact</option><option value="scheduled">Schedule contact</option>
                    </select>
                  </label>
                  <label className="block text-xs font-semibold text-slate-600">Notes *
                    <textarea className="mt-1 w-full rounded-lg border border-slate-300 p-2 text-sm" maxLength="5000" onChange={(event) => setFollowUpForm((current) => ({ ...current, notes: event.target.value }))} required rows="3" value={followUpForm.notes} />
                  </label>
                  <label className="block text-xs font-semibold text-slate-600">Conversation result
                    <input className="mt-1 w-full rounded-lg border border-slate-300 p-2 text-sm" maxLength="1000" onChange={(event) => setFollowUpForm((current) => ({ ...current, result: event.target.value }))} value={followUpForm.result} />
                  </label>
                  <label className="block text-xs font-semibold text-slate-600">Next follow-up (optional)
                    <input className="mt-1 w-full rounded-lg border border-slate-300 p-2 text-sm" onChange={(event) => setFollowUpForm((current) => ({ ...current, next_follow_up_at: event.target.value }))} type="datetime-local" value={followUpForm.next_follow_up_at} />
                  </label>
                  <Button className="w-full" disabled={followUpSaving} type="submit">{followUpSaving ? 'Saving…' : 'Save follow-up'}</Button>
                </form>

                {isManager && (
                  <form className="space-y-3 rounded-xl border border-slate-200 p-4" onSubmit={saveAssignment}>
                    <h3 className="font-bold text-slate-900">Branch &amp; executive assignment</h3>
                    <label className="block text-xs font-semibold text-slate-600">Branch
                      <select className="mt-1 w-full rounded-lg border border-slate-300 p-2 text-sm" onChange={(event) => setAssignment({ branch_id: event.target.value, assigned_user_id: '' })} value={assignment.branch_id}>
                        <option value="">Select a branch</option>
                        {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
                      </select>
                    </label>
                    <label className="block text-xs font-semibold text-slate-600">Assigned executive
                      <select className="mt-1 w-full rounded-lg border border-slate-300 p-2 text-sm" disabled={!assignment.branch_id} onChange={(event) => setAssignment((current) => ({ ...current, assigned_user_id: event.target.value }))} value={assignment.assigned_user_id}>
                        <option value="">Unassigned</option>
                        {executives.map((executive) => <option key={executive.id} value={executive.id}>{executive.name}</option>)}
                      </select>
                    </label>
                    <Button className="w-full" disabled={assignmentSaving} type="submit">{assignmentSaving ? 'Saving…' : 'Save assignment'}</Button>
                  </form>
                )}

                {['super_admin', 'admin', 'enquiry_executive'].includes(user.role) && detail.status !== 'converted' && (
                  <form className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4" onSubmit={convertEnquiry}>
                    <h3 className="font-bold text-slate-900">Convert to student admission</h3>
                    <p className="text-xs text-slate-600">The enquiry will be preserved and linked to the new student record.</p>
                    {isManager ? (
                      <label className="block text-xs font-semibold text-slate-600">Admission branch *
                        <select className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm" onChange={(event) => setConversion((current) => ({ ...current, branch_id: event.target.value }))} required value={conversion.branch_id}>
                          <option value="">Select a branch</option>
                          {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
                        </select>
                      </label>
                    ) : (
                      <p className="text-xs text-slate-600">Admission branch: <strong>{detail.branch?.name || 'Not selected'}</strong></p>
                    )}
                    <label className="block text-xs font-semibold text-slate-600">Admission date *
                      <input className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm" onChange={(event) => setConversion((current) => ({ ...current, admission_date: event.target.value }))} required type="date" value={conversion.admission_date} />
                    </label>
                    <Button className="w-full" disabled={conversionSaving} type="submit">{conversionSaving ? 'Converting…' : 'Convert to student'}</Button>
                  </form>
                )}
              </div>
            </div>
          )}
        </Modal>
      )}
    </>
  )
}
