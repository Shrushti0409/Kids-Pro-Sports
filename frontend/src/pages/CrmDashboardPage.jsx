import { CalendarClock, CheckCircle2, ChevronLeft, ChevronRight, ClipboardList, Clock3, Phone, UserRound } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { api, getApiErrorMessage } from '../services/api'
import { EmptyState, ErrorState, PageHeader } from '../components/ui'

const cards = [
  { key: 'total', label: 'Total enquiries', icon: ClipboardList },
  { key: 'new', label: 'New enquiries', icon: UserRound, query: 'status=new' },
  { key: 'assigned', label: 'Assigned enquiries', icon: CheckCircle2, query: 'assigned=1' },
  { key: 'follow_up_pending', label: 'Follow-up pending', icon: CalendarClock, query: 'status=follow_up_required' },
  { key: 'follow_ups_due_today', label: 'Follow-ups due today', icon: Clock3, query: 'follow_up_bucket=today' },
  { key: 'converted', label: 'Converted', icon: CheckCircle2, query: 'status=converted' },
  { key: 'closed', label: 'Closed', icon: ClipboardList, query: 'status=closed' },
  { key: 'conversion_rate', label: 'Conversion rate', icon: CheckCircle2, suffix: '%' },
]

const followUpGroups = [
  { key: 'today_follow_ups', label: "Today's follow-ups", bucket: 'today' },
  { key: 'upcoming_follow_ups', label: 'Upcoming', bucket: 'upcoming' },
  { key: 'overdue_follow_ups', label: 'Overdue', bucket: 'overdue' },
]

export default function CrmDashboardPage() {
  const { user } = useAuth()
  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [enquiryPage, setEnquiryPage] = useState(1)

  useEffect(() => {
    let active = true
    api.get('/crm/dashboard', { params: { enquiries_page: enquiryPage } }).then((response) => {
      if (!active) return
      setDashboard(response.data.data)
      setError('')
      setLoading(false)
    }).catch((requestError) => {
      if (!active) return
      setError(getApiErrorMessage(requestError, 'Could not load CRM dashboard data.'))
      setLoading(false)
    })
    return () => { active = false }
  }, [enquiryPage, reloadKey])

  return (
    <>
      <PageHeader
        description={`Enquiry activity and follow-up overview${user.role === 'enquiry_executive' ? ' for your assigned leads.' : ' across your authorized branches.'}`}
        title="Enquiry CRM"
        action={user.role !== 'enquiry_executive' && (
          <Link className="inline-flex min-h-10 items-center rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700" to="/crm/enquiries?unassigned=1">
            Unassigned queue
          </Link>
        )}
      />
      {error ? (
        <ErrorState message={error} onRetry={() => { setLoading(true); setReloadKey((key) => key + 1) }} />
      ) : (
        <>
          <section aria-label="CRM statistics" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {cards.map(({ key, label, icon: Icon, query, suffix }) => (
              <Link
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                key={key}
                to={`/crm/enquiries${query ? `?${query}` : ''}`}
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-medium text-slate-500">{label}</p>
                  <span className="grid size-9 place-items-center rounded-xl bg-emerald-50 text-emerald-700"><Icon aria-hidden="true" size={18} /></span>
                </div>
                <p className="mt-4 text-3xl font-bold tracking-tight text-slate-950">
                  {loading ? <span className="inline-block h-9 w-12 animate-pulse rounded bg-slate-100" /> : `${dashboard?.statistics?.[key] ?? 0}${suffix || ''}`}
                </p>
              </Link>
            ))}
          </section>

          <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="font-bold text-slate-900">{user.role === 'enquiry_executive' ? 'Your assigned enquiries' : 'Recent enquiries'}</h2>
                <p className="mt-1 text-xs text-slate-500">{dashboard?.enquiries?.pagination?.total ?? 0} enquiries in your authorized scope</p>
              </div>
              <Link className="text-sm font-semibold text-emerald-700 hover:text-emerald-800" to="/crm/enquiries">View all enquiries</Link>
            </header>
            {loading ? (
              <div className="space-y-3 p-5"><div className="h-14 animate-pulse rounded-xl bg-slate-50" /><div className="h-14 animate-pulse rounded-xl bg-slate-50" /></div>
            ) : dashboard?.enquiries?.items?.length ? (
              <ul className="divide-y divide-slate-100">
                {dashboard.enquiries.items.map((enquiry) => (
                  <li className="flex flex-wrap items-center justify-between gap-3 px-5 py-3" key={enquiry.id}>
                    <div className="min-w-0">
                      <Link className="font-semibold text-slate-800 hover:text-emerald-700" to={`/crm/enquiries?open=${enquiry.id}`}>{enquiry.student_name}</Link>
                      <p className="mt-1 truncate text-xs text-slate-500">{enquiry.parent_name} · {enquiry.branch?.name || 'Branch not selected'} · {enquiry.enquiry_date}</p>
                    </div>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium capitalize text-slate-600">{enquiry.status.replace(/_/g, ' ')}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                title={user.role === 'enquiry_executive' ? 'No enquiries assigned yet' : 'No enquiries found'}
                description={user.role === 'enquiry_executive' ? 'Enquiries assigned to you will appear here.' : 'Enquiries in your authorized scope will appear here.'}
              />
            )}
            <footer className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-sm text-slate-500">
              <span>Page {dashboard?.enquiries?.pagination?.current_page ?? 1} of {dashboard?.enquiries?.pagination?.last_page ?? 1}</span>
              <div className="flex gap-2">
                <button aria-label="Previous enquiries page" className="rounded-lg border border-slate-200 p-2 disabled:cursor-not-allowed disabled:opacity-40" disabled={loading || enquiryPage <= 1} onClick={() => { setLoading(true); setEnquiryPage((page) => page - 1) }} type="button"><ChevronLeft aria-hidden="true" size={16} /></button>
                <button aria-label="Next enquiries page" className="rounded-lg border border-slate-200 p-2 disabled:cursor-not-allowed disabled:opacity-40" disabled={loading || enquiryPage >= (dashboard?.enquiries?.pagination?.last_page ?? 1)} onClick={() => { setLoading(true); setEnquiryPage((page) => page + 1) }} type="button"><ChevronRight aria-hidden="true" size={16} /></button>
              </div>
            </footer>
          </section>

          <div className="mt-6 grid gap-5 xl:grid-cols-3">
            {followUpGroups.map(({ key, label, bucket }) => (
              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" key={key}>
                <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                  <h2 className="font-bold text-slate-900">{label}</h2>
                  <Link className="text-xs font-semibold text-emerald-700 hover:text-emerald-800" to={`/crm/enquiries?follow_up_bucket=${bucket}`}>View list</Link>
                </header>
                {loading ? (
                  <div className="space-y-3 p-5"><div className="h-12 animate-pulse rounded-xl bg-slate-50" /><div className="h-12 animate-pulse rounded-xl bg-slate-50" /></div>
                ) : dashboard?.[key]?.length ? (
                  <ul className="divide-y divide-slate-100">
                    {dashboard[key].map((followUp) => (
                      <li className="flex items-center justify-between gap-3 px-5 py-3" key={followUp.id}>
                        <div className="min-w-0">
                          <Link className="truncate text-sm font-semibold text-slate-800 hover:text-emerald-700" to={`/crm/enquiries?open=${followUp.enquiry.id}`}>
                            {followUp.enquiry.student_name}
                          </Link>
                          <p className="mt-1 truncate text-xs text-slate-500">{followUp.enquiry.parent_name} · {followUp.follow_up_at}</p>
                        </div>
                        <a aria-label={`Call ${followUp.enquiry.parent_name}`} className="grid size-9 flex-shrink-0 place-items-center rounded-lg bg-slate-50 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700" href={`tel:${followUp.enquiry.contact_number}`}>
                          <Phone aria-hidden="true" size={16} />
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState description={`No ${bucket} follow-ups are scheduled.`} />
                )}
              </section>
            ))}
          </div>
        </>
      )}
    </>
  )
}
