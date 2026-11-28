import { useEffect, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { api, getApiErrorMessage } from '../services/api'
import { Button, DataTable, ErrorState, PageHeader, StatusBadge } from '../components/ui'

function currency(amount) {
  return Number(amount || 0).toLocaleString(undefined, { style: 'currency', currency: 'INR' })
}

export default function StudentDetailsPage() {
  const { studentId } = useParams()
  const [student, setStudent] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    api.get(`/students/${studentId}`).then((response) => {
      if (!active) return
      setStudent(response.data.data)
      setError('')
      setLoading(false)
    }).catch((requestError) => {
      if (!active) return
      setError(getApiErrorMessage(requestError, 'Could not load student details.'))
      setLoading(false)
    })
    return () => { active = false }
  }, [studentId, reloadKey])

  if (loading) return <div className="min-h-64 animate-pulse rounded-2xl bg-white" />
  if (error || !student) return <ErrorState message={error || 'Student not found.'} onRetry={() => { setLoading(true); setReloadKey((key) => key + 1) }} />

  const feeRows = (student.fee_records || []).map((fee) => ({
    ...fee,
    paid: (fee.payments || []).reduce((total, payment) => total + Number(payment.amount), 0),
  }))

  return (
    <>
      <PageHeader
        action={<Button as={Link} to="/students" variant="secondary"><ArrowLeft className="size-4" />Back to students</Button>}
        description="Student profile and linked academy records."
        title={student.name}
      />

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><p className="text-sm text-slate-500">Admission date: {student.admission_date || '—'}</p><p className="mt-1 text-sm text-slate-500">Student ID: {student.id}</p></div>
          <StatusBadge active={student.status} />
        </div>
        <dl className="mt-5 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2 lg:grid-cols-3">
          {[
            ['Date of birth', student.date_of_birth],
            ['Gender', student.gender],
            ['Email', student.email],
            ['Contact number', student.contact_number],
            ['Parent / guardian', student.parent_name],
            ['Parent contact', student.parent_contact],
            ['Sport', student.sport?.name],
            ['Branch', student.branch?.name],
            ['Address', student.address],
          ].map(([label, value]) => (
            <div key={label}><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt><dd className="mt-1.5 break-words text-sm text-slate-900">{value || '—'}</dd></div>
          ))}
        </dl>
      </section>

      <section className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-bold text-slate-900">Batch assignments</h2></div>
        <DataTable
          columns={[
            { key: 'name', label: 'Batch' },
            { key: 'sport.name', label: 'Sport' },
            { key: 'course.name', label: 'Course' },
            { key: 'branch.name', label: 'Branch' },
            { key: 'coach_name', label: 'Coach', render: (batch) => batch.coach_name || '—' },
          ]}
          emptyDescription="Assigned batches will appear here."
          emptyTitle="No batch assignments"
          loading={false}
          rows={student.batches || []}
        />
      </section>

      <section className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-bold text-slate-900">Fee records and payments</h2></div>
        <DataTable
          columns={[
            { key: 'total_amount', label: 'Total fee', render: (fee) => currency(fee.total_fee) },
            { key: 'paid', label: 'Paid', render: (fee) => currency(fee.paid) },
            { key: 'balance', label: 'Pending', render: (fee) => currency(Math.max(0, Number(fee.total_fee) - fee.paid)) },
            { key: 'due_date', label: 'Due date', render: (fee) => fee.due_date || '—' },
            { key: 'payment_history', label: 'Payment history', render: (fee) => (
              <div className="space-y-1">
                {(fee.payments || []).map((payment) => (
                  <p key={payment.id} className="text-xs">{payment.payment_date} · {currency(payment.amount)} · {payment.payment_mode}</p>
                ))}
                {!fee.payments?.length && <span>—</span>}
              </div>
            ) },
          ]}
          emptyDescription="Fee records will appear here when created."
          emptyTitle="No fee records"
          loading={false}
          rows={feeRows}
        />
      </section>

      <section className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-bold text-slate-900">Attendance history</h2><p className="mt-1 text-xs text-slate-500">Showing the latest 100 saved entries.</p></div>
        <DataTable
          columns={[
            { key: 'attendance_date', label: 'Date', render: (record) => String(record.attendance_date).slice(0, 10) },
            { key: 'batch.name', label: 'Batch' },
            { key: 'status', label: 'Status', render: (record) => <StatusBadge active={record.status} /> },
          ]}
          emptyDescription="Attendance records will appear here."
          emptyTitle="No attendance history"
          loading={false}
          rows={student.attendances || []}
        />
      </section>
    </>
  )
}
