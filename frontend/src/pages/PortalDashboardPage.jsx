import { CalendarCheck2, CircleDollarSign, GraduationCap, MapPin } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { api, getApiErrorMessage } from '../services/api'
import { EmptyState, ErrorState, PageHeader, StatusBadge } from '../components/ui'

function currency(value) {
  return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(value || 0))
}

function attendanceLabel(attendance) {
  return `${attendance?.percentage ?? 0}%`
}

export default function PortalDashboardPage() {
  const { user } = useAuth()
  const [data, setData] = useState(null)
  const [selectedChild, setSelectedChild] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    const endpoint = {
      parent: '/portal/parent/dashboard',
      student: '/portal/student/dashboard',
      coach: '/portal/coach/dashboard',
    }[user.role]
    api.get(endpoint).then((response) => {
      if (!active) return
      setData(response.data.data)
      setSelectedChild((current) => current || String(response.data.data.children?.[0]?.student?.id || ''))
      setError('')
      setLoading(false)
    }).catch((requestError) => {
      if (!active) return
      setError(getApiErrorMessage(requestError, 'Could not load your portal information.'))
      setLoading(false)
    })
    return () => { active = false }
  }, [reloadKey, user.role])

  const currentChild = useMemo(
    () => data?.children?.find((item) => String(item.student.id) === selectedChild) || data?.children?.[0],
    [data, selectedChild],
  )

  if (error) {
    return <ErrorState message={error} onRetry={() => { setLoading(true); setReloadKey((key) => key + 1) }} />
  }

  if (user.role === 'coach') {
    return (
      <>
        <PageHeader description="Only batches and students assigned to your coach account are shown." title="My coaching dashboard" />
        {loading ? <div className="h-52 animate-pulse rounded-2xl bg-white" /> : data?.batches?.length ? (
          <section className="grid gap-4 xl:grid-cols-2">
            {data.batches.map((batch) => (
              <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" key={batch.id}>
                <div className="flex items-start justify-between gap-3">
                  <div><h2 className="text-lg font-bold text-slate-900">{batch.name}</h2><p className="mt-1 text-sm text-slate-500">{batch.sport?.name} · {batch.course?.name}</p></div>
                  <span className="rounded-lg bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">{batch.students_count} students</span>
                </div>
                <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1"><MapPin size={14} />{batch.branch?.name}</span>
                  <span>{batch.start_time ? `${String(batch.start_time).slice(0, 5)}–${String(batch.end_time).slice(0, 5)}` : 'Schedule not set'}</span>
                </div>
                <h3 className="mt-5 text-xs font-bold uppercase tracking-wide text-slate-500">Assigned students</h3>
                {batch.students.length ? (
                  <ul className="mt-2 divide-y divide-slate-100">
                    {batch.students.map((student) => (
                      <li className="flex items-center justify-between py-2.5" key={student.id}>
                        <span className="text-sm font-medium text-slate-800">{student.name}</span>
                        <span className="text-xs text-slate-500">{student.sport?.name || batch.sport?.name}</span>
                      </li>
                    ))}
                  </ul>
                ) : <p className="mt-3 text-sm text-slate-500">No students are assigned to this batch yet.</p>}
                <Link className="mt-4 inline-flex text-sm font-semibold text-emerald-700 hover:text-emerald-800" to={`/coach/attendance?batch_id=${batch.id}`}>
                  Mark attendance <CalendarCheck2 className="ml-2 size-4" />
                </Link>
              </article>
            ))}
          </section>
        ) : <EmptyState title="No batches assigned" description="Your assigned training groups will appear here." />}
      </>
    )
  }

  if (user.role === 'student') {
    const summary = data
    const student = summary?.student
    return (
      <>
        <PageHeader description="Your academy profile, training groups, attendance, and read-only fee information." title="My student dashboard" />
        {loading ? <div className="h-52 animate-pulse rounded-2xl bg-white" /> : student ? (
          <StudentRecord summary={summary} />
        ) : <EmptyState title="Student profile not linked" description="Ask the academy administrator to link this login to your student record." />}
      </>
    )
  }

  return (
    <>
      <PageHeader description="Choose a child to view their academy details, training, attendance, and fee information." title="Parent dashboard" />
      {loading ? <div className="h-52 animate-pulse rounded-2xl bg-white" /> : data?.children?.length ? (
        <>
          <label className="mb-5 block max-w-sm text-sm font-semibold text-slate-700" htmlFor="child-selector">
            Select child
            <select className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm" id="child-selector" onChange={(event) => setSelectedChild(event.target.value)} value={currentChild?.student.id || ''}>
              {data.children.map(({ student }) => <option key={student.id} value={student.id}>{student.name}</option>)}
            </select>
          </label>
          {currentChild && <StudentRecord summary={currentChild} />}
        </>
      ) : <EmptyState title="No linked children" description="Contact the academy to link your parent account to your child’s student record." />}
    </>
  )
}

function StudentRecord({ summary }) {
  const { student, attendance, fee_summary: feeSummary } = summary
  const feeRecords = feeSummary?.records || []
  return (
    <div className="space-y-5">
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard icon={GraduationCap} label="Student" value={student.name} />
        <SummaryCard icon={MapPin} label="Branch" value={student.branch?.name || 'Not set'} />
        <SummaryCard icon={CalendarCheck2} label="Attendance" value={attendanceLabel(attendance)} />
        <SummaryCard icon={CircleDollarSign} label="Pending fees" value={currency(feeSummary?.pending_amount)} />
      </section>

      <section className="grid gap-5 xl:grid-cols-2">
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-bold text-slate-900">Sports &amp; training</h2>
          <p className="mt-1 text-sm text-slate-500">{student.sport?.name || 'Sport not assigned'} · {student.branch?.name || 'Branch not assigned'}</p>
          <div className="mt-4 space-y-3">
            {student.batches?.length ? student.batches.map((batch) => (
              <div className="rounded-xl border border-slate-100 p-4" key={batch.id}>
                <div className="flex items-center justify-between gap-3"><h3 className="font-semibold text-slate-800">{batch.name}</h3><span className="text-xs text-slate-500">{batch.sport?.name}</span></div>
                <p className="mt-1 text-sm text-slate-600">{batch.course?.name} · {batch.course?.duration}</p>
                <p className="mt-1 text-xs text-slate-500">{batch.branch?.name} · Coach {batch.coaches?.map((coach) => coach.name).join(', ') || batch.coach_name || 'Not assigned'}</p>
                {batch.start_time && <p className="mt-1 text-xs text-slate-500">Training time: {String(batch.start_time).slice(0, 5)}–{String(batch.end_time).slice(0, 5)}</p>}
              </div>
            )) : <p className="text-sm text-slate-500">No training batches are assigned yet.</p>}
          </div>
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-bold text-slate-900">Attendance history</h2>
          <p className="mt-1 text-sm text-slate-500">{attendance?.present || 0} present of {attendance?.marked || 0} marked sessions · {attendanceLabel(attendance)}</p>
          <div className="mt-4 divide-y divide-slate-100">
            {student.attendances?.length ? student.attendances.slice(0, 10).map((mark) => (
              <div className="flex items-center justify-between gap-3 py-2.5" key={mark.id}>
                <div><p className="text-sm font-medium text-slate-800">{mark.batch?.name || 'Training session'}</p><p className="text-xs text-slate-500">{mark.attendance_date}</p></div>
                <StatusBadge active={mark.status} />
              </div>
            )) : <p className="py-2 text-sm text-slate-500">No attendance records yet.</p>}
          </div>
        </article>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-bold text-slate-900">Fee &amp; payment history</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-slate-500"><tr><th className="py-2">Fee record</th><th>Total</th><th>Paid</th><th>Balance</th><th>Payments</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {feeRecords.length ? feeRecords.map((fee) => (
                <tr key={fee.id}>
                  <td className="py-3"><span className="font-medium text-slate-800">{fee.description || `Fee record #${fee.id}`}</span><span className="block text-xs text-slate-500">{fee.due_date || 'No due date'}</span></td>
                  <td>{currency(fee.total_fee)}</td><td>{currency(fee.amount_paid)}</td>
                  <td>{currency(Math.max(0, Number(fee.total_fee) - Number(fee.amount_paid)))}</td>
                  <td>{fee.payments?.length ? fee.payments.map((payment) => `${payment.payment_date} ${currency(payment.amount)}`).join(' · ') : 'No payments'}</td>
                </tr>
              )) : <tr><td className="py-4 text-slate-500" colSpan="5">No fee records are available.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}

function SummaryCard({ icon: Icon, label, value }) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2"><p className="text-xs font-medium text-slate-500">{label}</p><Icon aria-hidden="true" className="size-4 text-emerald-700" /></div>
      <p className="mt-3 truncate text-xl font-bold text-slate-900">{value}</p>
    </article>
  )
}
