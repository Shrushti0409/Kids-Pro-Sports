import { useEffect, useState } from 'react'
import {
  Building2,
  ClipboardList,
  Dumbbell,
  GraduationCap,
  Layers3,
  Users,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Link } from 'react-router-dom'
import { api, getApiErrorMessage } from '../services/api'
import { Button, EmptyState, ErrorState, PageHeader, StatusBadge } from '../components/ui'

const cards = [
  { key: 'students', label: 'Total students', icon: GraduationCap, link: '/students', color: 'bg-blue-50 text-blue-700' },
  { key: 'enquiries', label: 'Total enquiries', icon: ClipboardList, link: '/enquiries', color: 'bg-violet-50 text-violet-700' },
  { key: 'sports', label: 'Sports', icon: Dumbbell, link: '/sports', color: 'bg-orange-50 text-orange-700' },
  { key: 'courses', label: 'Courses', icon: Layers3, link: '/courses', color: 'bg-cyan-50 text-cyan-700' },
  { key: 'batches', label: 'Batches', icon: Users, link: '/batches', color: 'bg-emerald-50 text-emerald-700' },
  { key: 'branches', label: 'Branches', icon: Building2, link: '/branches', color: 'bg-amber-50 text-amber-700' },
]

export default function DashboardPage() {
  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    api.get('/dashboard')
      .then((response) => {
        if (!active) return
        setDashboard(response.data.data)
        setError('')
        setLoading(false)
      })
      .catch((requestError) => {
        if (!active) return
        setError(getApiErrorMessage(requestError, 'Could not load dashboard data.'))
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [reloadKey])

  function retry() {
    setLoading(true)
    setReloadKey((key) => key + 1)
  }

  return (
    <>
      <PageHeader
        description="A live overview of students, enquiries, and academy operations."
        title="Dashboard"
      />
      {error ? (
        <ErrorState message={error} onRetry={retry} />
      ) : (
        <>
          <section aria-label="Academy statistics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {cards.map(({ key, label, icon: Icon, link, color }) => (
              <Link
                className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                key={key}
                to={link}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-500">{label}</p>
                    <p className="mt-3 text-3xl font-bold tracking-tight text-slate-950">
                      {loading ? <span className="inline-block h-9 w-12 animate-pulse rounded bg-slate-100" /> : dashboard?.statistics[key] ?? 0}
                    </p>
                  </div>
                  <span className={`flex size-11 items-center justify-center rounded-xl ${color}`}>
                    <Icon aria-hidden="true" className="size-5" />
                  </span>
                </div>
                <p className="mt-5 text-xs font-semibold text-slate-400 group-hover:text-emerald-700">
                  View records <span aria-hidden="true">→</span>
                </p>
              </Link>
            ))}
          </section>

          <section className="mt-6 grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-4">
                <h2 className="font-bold text-slate-900">Students by branch</h2>
                <p className="mt-1 text-sm text-slate-500">Current student records grouped by branch.</p>
              </div>
              {loading ? (
                <div className="h-64 animate-pulse rounded-xl bg-slate-50" />
              ) : dashboard?.students_by_branch?.length ? (
                <div className="h-64 w-full">
                  <ResponsiveContainer height="100%" width="100%">
                    <BarChart data={dashboard.students_by_branch} margin={{ top: 8, right: 12, bottom: 8, left: -18 }}>
                      <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                      <Tooltip />
                      <Bar dataKey="students_count" fill="#059669" name="Students" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <EmptyState description="Branch statistics will appear once student records exist." />
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-bold text-slate-900">Recent students</h2>
                  <p className="mt-1 text-sm text-slate-500">Latest admissions from the database.</p>
                </div>
                <Button as={Link} to="/students" variant="secondary">All students</Button>
              </div>
              {loading ? (
                <div className="space-y-3">
                  {[0, 1, 2].map((item) => <div className="h-14 animate-pulse rounded-xl bg-slate-50" key={item} />)}
                </div>
              ) : dashboard?.recent_students?.length ? (
                <div className="divide-y divide-slate-100">
                  {dashboard.recent_students.map((student) => (
                    <Link className="flex items-center justify-between gap-3 py-3 hover:bg-slate-50" key={student.id} to={`/students/${student.id}`}>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-800">{student.name}</p>
                        <p className="mt-1 truncate text-xs text-slate-500">
                          {student.sport?.name || 'Sport not set'} · {student.branch?.name || 'Branch not set'}
                        </p>
                      </div>
                      <StatusBadge active={student.status} />
                    </Link>
                  ))}
                </div>
              ) : (
                <EmptyState title="No students yet" description="New admissions will appear here." />
              )}
            </div>
          </section>

          <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="font-bold text-slate-900">Recent enquiries</h2>
                <p className="mt-1 text-sm text-slate-500">Latest enquiry records and follow-ups.</p>
              </div>
              <Button as={Link} to="/enquiries" variant="secondary">All enquiries</Button>
            </div>
            {loading ? (
              <div className="h-20 animate-pulse rounded-xl bg-slate-50" />
            ) : dashboard?.recent_enquiries?.length ? (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {dashboard.recent_enquiries.map((enquiry) => (
                  <Link className="rounded-xl border border-slate-100 p-4 hover:border-emerald-200 hover:bg-emerald-50/30" key={enquiry.id} to="/enquiries">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-slate-800">{enquiry.student_name}</p>
                      <StatusBadge active={enquiry.status} />
                    </div>
                    <p className="mt-2 text-xs text-slate-500">
                      {enquiry.sport?.name || 'Sport not selected'} · {enquiry.branch?.name || 'Branch not selected'}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">{enquiry.enquiry_date}</p>
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState title="No enquiries yet" description="New enquiries will appear here." />
            )}
          </section>
        </>
      )}
    </>
  )
}
