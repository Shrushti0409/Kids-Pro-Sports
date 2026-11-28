import { CalendarCheck2, RefreshCw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api, getApiErrorMessage } from '../services/api'
import { Button, EmptyState, ErrorState, PageHeader, StatusBadge } from '../components/ui'

function todayLocal() {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export default function CoachAttendancePage() {
  const [searchParams] = useSearchParams()
  const [batches, setBatches] = useState([])
  const [batchId, setBatchId] = useState(searchParams.get('batch_id') || '')
  const [date, setDate] = useState(todayLocal)
  const [students, setStudents] = useState([])
  const [history, setHistory] = useState([])
  const [batchesReady, setBatchesReady] = useState(false)
  const [loadedKey, setLoadedKey] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const selectedBatch = batches.find((batch) => String(batch.id) === String(batchId))
  const queryKey = `${batchId}:${date}:${reloadKey}`
  const loading = !batchesReady || (Boolean(selectedBatch) && loadedKey !== queryKey)

  useEffect(() => {
    let active = true
    api.get('/portal/coach/dashboard').then((response) => {
      if (!active) return
      const batchRecords = response.data.data.batches
      setBatches(batchRecords)
      setBatchId((current) => batchRecords.some((batch) => String(batch.id) === current)
        ? current
        : String(batchRecords[0]?.id || ''))
      setError('')
      setBatchesReady(true)
    }).catch((requestError) => {
      if (!active) return
      setError(getApiErrorMessage(requestError, 'Could not load assigned batches.'))
      setBatchesReady(true)
    })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!selectedBatch || !date) return undefined

    let active = true
    Promise.all([
      api.get('/portal/coach/attendance/students', {
        params: { branch_id: selectedBatch.branch_id, batch_id: selectedBatch.id, date },
      }),
      api.get('/portal/coach/attendance', {
        params: { batch_id: selectedBatch.id, per_page: 15 },
      }),
    ]).then(([rosterResponse, historyResponse]) => {
      if (!active) return
      setStudents(rosterResponse.data.data.students.map((student) => ({
        ...student,
        attendance_status: student.attendances?.[0]?.status || 'present',
      })))
      setHistory(historyResponse.data.data.items)
      setError('')
      setLoadedKey(queryKey)
    }).catch((requestError) => {
      if (!active) return
      setError(getApiErrorMessage(requestError, 'Could not load attendance for this batch.'))
      setLoadedKey(queryKey)
    })
    return () => { active = false }
  }, [selectedBatch, date, reloadKey, queryKey])

  async function saveAttendance(event) {
    event.preventDefault()
    if (!selectedBatch || students.length === 0) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await api.post('/portal/coach/attendance', {
        branch_id: selectedBatch.branch_id,
        batch_id: selectedBatch.id,
        attendance_date: date,
        records: students.map((student) => ({
          student_id: student.id,
          status: student.attendance_status,
        })),
      })
      setNotice('Attendance saved for your assigned batch.')
      setReloadKey((key) => key + 1)
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not save attendance.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <PageHeader description="Attendance access is limited to batches assigned to your coach account." title="Batch attendance" />
      {error && <div className="mb-4"><ErrorState message={error} onRetry={() => setReloadKey((key) => key + 1)} /></div>}
      {notice && <p className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">{notice}</p>}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="grid gap-3 sm:grid-cols-[1fr_200px_auto]">
          <label className="text-xs font-semibold text-slate-600">Assigned batch
            <select className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm" onChange={(event) => setBatchId(event.target.value)} value={batchId}>
              <option value="">Select a batch</option>
              {batches.map((batch) => <option key={batch.id} value={batch.id}>{batch.name} · {batch.branch?.name}</option>)}
            </select>
          </label>
          <label className="text-xs font-semibold text-slate-600">Attendance date
            <input className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm" onChange={(event) => setDate(event.target.value)} type="date" value={date} />
          </label>
          <Button className="self-end" onClick={() => setReloadKey((key) => key + 1)} type="button" variant="secondary"><RefreshCw size={15} />Refresh</Button>
        </div>

        {!selectedBatch && !loading ? (
          <EmptyState title="No assigned batches" description="Attendance tools appear after a batch is assigned to your account." />
        ) : loading ? (
          <div className="mt-5 h-40 animate-pulse rounded-xl bg-slate-50" />
        ) : (
          <form className="mt-5" onSubmit={saveAttendance}>
            <div className="mb-3 flex items-center justify-between gap-3">
              <div><h2 className="font-bold text-slate-900">{selectedBatch?.name}</h2><p className="mt-1 text-xs text-slate-500">{selectedBatch?.branch?.name} · {selectedBatch?.sport?.name}</p></div>
              <span className="inline-flex items-center gap-2 text-xs text-slate-500"><CalendarCheck2 size={15} />{students.length} assigned</span>
            </div>
            {students.length ? (
              <>
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {students.map((student) => (
                    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3" key={student.id}>
                      <div><p className="text-sm font-semibold text-slate-800">{student.name}</p><p className="text-xs text-slate-500">{student.sport?.name || selectedBatch?.sport?.name}</p></div>
                      <select aria-label={`${student.name} attendance`} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" onChange={(event) => setStudents((current) => current.map((item) => item.id === student.id ? { ...item, attendance_status: event.target.value } : item))} value={student.attendance_status}>
                        <option value="present">Present</option><option value="absent">Absent</option>
                      </select>
                    </div>
                  ))}
                </div>
                <Button className="mt-4" disabled={saving} type="submit">{saving ? 'Saving attendance…' : 'Save attendance'}</Button>
              </>
            ) : <EmptyState title="No students in this batch" description="There are no assigned students to mark for this batch." />}
          </form>
        )}
      </section>

      <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-bold text-slate-900">Attendance history</h2>
        {history.length ? (
          <div className="mt-3 divide-y divide-slate-100">
            {history.map((record) => (
              <div className="flex items-center justify-between gap-3 py-3" key={record.id}>
                <div><p className="text-sm font-medium text-slate-800">{record.student?.name}</p><p className="text-xs text-slate-500">{record.attendance_date} · {record.batch?.name}</p></div>
                <StatusBadge active={record.status} />
              </div>
            ))}
          </div>
        ) : <p className="mt-3 text-sm text-slate-500">No recent marks for this batch.</p>}
      </section>
    </>
  )
}
