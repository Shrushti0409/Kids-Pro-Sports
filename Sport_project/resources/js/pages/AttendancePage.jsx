import { useEffect, useMemo, useState } from 'react'
import { CalendarCheck, Check, X } from 'lucide-react'
import { api, getApiErrorMessage } from '../services/api'
import { useToast } from '../context/useToast'
import {
  Button,
  DataTable,
  EmptyState,
  ErrorState,
  PageHeader,
  Pagination,
  StatusBadge,
} from '../components/ui'

function localDate() {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function AttendanceHistory({ branches, batches }) {
  const [records, setRecords] = useState([])
  const [students, setStudents] = useState([])
  const [studentsError, setStudentsError] = useState('')
  const [pagination, setPagination] = useState({ current_page: 1, last_page: 1, total: 0 })
  const [filters, setFilters] = useState({ branch_id: '', batch_id: '', student_id: '', date_from: '', date_to: '', status: '' })
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    api.get('/students', { params: { per_page: 100 } })
      .then((response) => {
        if (active) setStudents(response.data.data.items)
      })
      .catch((requestError) => {
        if (active) setStudentsError(getApiErrorMessage(requestError, 'Could not load student filters.'))
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    api.get('/attendance', {
      params: {
        page,
        per_page: 10,
        ...(filters.branch_id ? { branch_id: filters.branch_id } : {}),
        ...(filters.batch_id ? { batch_id: filters.batch_id } : {}),
        ...(filters.student_id ? { student_id: filters.student_id } : {}),
        ...(filters.date_from ? { date_from: filters.date_from } : {}),
        ...(filters.date_to ? { date_to: filters.date_to } : {}),
        ...(filters.status ? { status: filters.status } : {}),
      },
    }).then((response) => {
      if (!active) return
      setRecords(response.data.data.items)
      setPagination(response.data.data.pagination)
      setError('')
      setLoading(false)
    }).catch((requestError) => {
      if (!active) return
      setError(getApiErrorMessage(requestError, 'Could not load attendance history.'))
      setLoading(false)
    })
    return () => { active = false }
  }, [filters, page, reloadKey])

  function applyFilters(event) {
    event.preventDefault()
    setLoading(true)
    setPage(1)
    setReloadKey((key) => key + 1)
  }

  return (
    <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 p-5">
        <h2 className="font-bold text-slate-900">Attendance history</h2>
        <form className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-6" onSubmit={applyFilters}>
          <label className="text-xs font-medium text-slate-600">Branch
            <select className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-300 px-2.5 text-sm" onChange={(event) => setFilters((current) => ({ ...current, branch_id: event.target.value, batch_id: '' }))} value={filters.branch_id}>
              <option value="">All branches</option>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
            </select>
          </label>
          <label className="text-xs font-medium text-slate-600">Batch
            <select className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-300 px-2.5 text-sm" onChange={(event) => setFilters((current) => ({ ...current, batch_id: event.target.value }))} value={filters.batch_id}>
              <option value="">All batches</option>{batches.filter((batch) => !filters.branch_id || String(batch.branch_id) === String(filters.branch_id)).map((batch) => <option key={batch.id} value={batch.id}>{batch.name}</option>)}
            </select>
          </label>
          <label className="text-xs font-medium text-slate-600">Student
            <select className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-300 px-2.5 text-sm" onChange={(event) => setFilters((current) => ({ ...current, student_id: event.target.value }))} value={filters.student_id}>
              <option value="">All students</option>{students.map((student) => <option key={student.id} value={student.id}>{student.name}</option>)}
            </select>
          </label>
          <label className="text-xs font-medium text-slate-600">From
            <input className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-300 px-2.5 text-sm" onChange={(event) => setFilters((current) => ({ ...current, date_from: event.target.value }))} type="date" value={filters.date_from} />
          </label>
          <label className="text-xs font-medium text-slate-600">To
            <input className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-300 px-2.5 text-sm" onChange={(event) => setFilters((current) => ({ ...current, date_to: event.target.value }))} type="date" value={filters.date_to} />
          </label>
          <label className="text-xs font-medium text-slate-600">Status
            <select className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-300 px-2.5 text-sm" onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))} value={filters.status}>
              <option value="">All statuses</option><option value="present">Present</option><option value="absent">Absent</option>
            </select>
          </label>
          <Button className="sm:col-span-2 lg:col-span-6 lg:justify-self-end" type="submit" variant="secondary">Apply filters</Button>
        </form>
      </div>
      {studentsError && <p className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800">{studentsError}</p>}
      {error ? (
        <div className="p-4"><ErrorState message={error} onRetry={() => { setLoading(true); setReloadKey((key) => key + 1) }} /></div>
      ) : records.length === 0 && !loading ? (
        <EmptyState description="Saved attendance records will appear here." title="No attendance history" />
      ) : (
        <DataTable
          columns={[
            { key: 'attendance_date', label: 'Date', render: (record) => String(record.attendance_date).slice(0, 10) },
            { key: 'student.name', label: 'Student' },
            { key: 'batch.name', label: 'Batch' },
            { key: 'batch.branch_id', label: 'Branch', render: (record) => branches.find((branch) => Number(branch.id) === Number(record.batch?.branch_id))?.name || '—' },
            { key: 'status', label: 'Status', render: (record) => <StatusBadge active={record.status} /> },
          ]}
          loading={loading}
          rows={records}
        />
      )}
      {!error && <Pagination currentPage={pagination.current_page} lastPage={pagination.last_page} onChange={(nextPage) => { setLoading(true); setPage(nextPage) }} total={pagination.total} />}
    </section>
  )
}

export default function AttendancePage() {
  const { notify } = useToast()
  const [branches, setBranches] = useState([])
  const [allBatches, setAllBatches] = useState([])
  const [branchId, setBranchId] = useState('')
  const [batchId, setBatchId] = useState('')
  const [date, setDate] = useState(localDate)
  const [batch, setBatch] = useState(null)
  const [students, setStudents] = useState([])
  const [marks, setMarks] = useState({})
  const [summary, setSummary] = useState(null)
  const [loadingOptions, setLoadingOptions] = useState(true)
  const [loadingStudents, setLoadingStudents] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([
      api.get('/branches', { params: { per_page: 100 } }),
      api.get('/batches', { params: { per_page: 100 } }),
    ]).then(([branchResponse, batchResponse]) => {
      if (!active) return
      setBranches(branchResponse.data.data.items)
      setAllBatches(batchResponse.data.data.items)
      setLoadingOptions(false)
    }).catch((requestError) => {
      if (!active) return
      setError(getApiErrorMessage(requestError, 'Could not load branch and batch options.'))
      setLoadingOptions(false)
    })
    return () => { active = false }
  }, [])

  const batches = useMemo(
    () => allBatches.filter((item) => !branchId || String(item.branch_id) === String(branchId)),
    [allBatches, branchId],
  )

  async function loadStudents(event) {
    event.preventDefault()
    setLoadingStudents(true)
    setError('')
    try {
      const response = await api.get('/attendance/students', {
        params: { branch_id: branchId, batch_id: batchId, date },
      })
      const data = response.data.data
      const initialMarks = {}
      data.students.forEach((student) => {
        const attendance = student.attendances?.[0]
        initialMarks[student.id] = attendance?.status || ''
      })
      setBatch(data.batch)
      setStudents(data.students)
      setMarks(initialMarks)
      setSummary(data.summary)
    } catch (requestError) {
      setBatch(null)
      setStudents([])
      setError(getApiErrorMessage(requestError, 'Could not load students for attendance.'))
    } finally {
      setLoadingStudents(false)
    }
  }

  function markAll(status) {
    setMarks(Object.fromEntries(students.map((student) => [student.id, status])))
  }

  async function saveAttendance() {
    setSaving(true)
    setError('')
    try {
      await api.post('/attendance', {
        branch_id: Number(branchId),
        batch_id: Number(batchId),
        attendance_date: date,
        records: students.map((student) => ({ student_id: student.id, status: marks[student.id] })),
      })
      notify('Attendance saved.')
      await loadStudents({ preventDefault() {} })
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Could not save attendance.'))
    } finally {
      setSaving(false)
    }
  }

  const markedCount = Object.values(marks).filter(Boolean).length
  const presentCount = Object.values(marks).filter((value) => value === 'present').length
  const absentCount = Object.values(marks).filter((value) => value === 'absent').length

  return (
    <>
      <PageHeader
        description="Mark attendance for assigned students and correct saved records when needed."
        title="Attendance"
      />
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <form className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end" onSubmit={loadStudents}>
          <label className="text-sm font-medium text-slate-700">Branch
            <select className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 px-3" onChange={(event) => { setBranchId(event.target.value); setBatchId(''); setBatch(null) }} required value={branchId}>
              <option value="">Select branch</option>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">Batch
            <select className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 px-3" onChange={(event) => { setBatchId(event.target.value); setBatch(null) }} required value={batchId}>
              <option value="">Select batch</option>{batches.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">Attendance date
            <input className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 px-3" onChange={(event) => setDate(event.target.value)} required type="date" value={date} />
          </label>
          <Button disabled={loadingOptions || loadingStudents} type="submit"><CalendarCheck className="size-4" />{loadingStudents ? 'Loading…' : 'Load students'}</Button>
        </form>
        {error && <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800" role="alert">{error}</p>}
      </section>

      {batch && (
        <>
          <section className="my-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-sm text-slate-500">Students</p><p className="mt-1 text-2xl font-bold">{students.length}</p></div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-sm text-slate-500">Present</p><p className="mt-1 text-2xl font-bold text-emerald-700">{presentCount}</p></div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-sm text-slate-500">Absent</p><p className="mt-1 text-2xl font-bold text-rose-700">{absentCount}</p></div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-sm text-slate-500">Saved attendance rate</p><p className="mt-1 text-2xl font-bold">{summary?.attendance_percentage ?? 0}%</p></div>
          </section>
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div><h2 className="font-bold text-slate-900">{batch.name} · {date}</h2><p className="mt-1 text-sm text-slate-500">{summary?.marked || 0} previously marked · {markedCount} selected</p></div>
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => markAll('present')} type="button" variant="secondary"><Check className="size-4" />Mark all present</Button>
                <Button onClick={() => markAll('absent')} type="button" variant="secondary"><X className="size-4" />Mark all absent</Button>
              </div>
            </div>
            {students.length ? (
              <>
                <DataTable
                  columns={[
                    { key: 'name', label: 'Student' },
                    { key: 'parent_name', label: 'Parent', render: (student) => student.parent_name || '—' },
                    { key: 'contact_number', label: 'Contact', render: (student) => student.contact_number || student.parent_contact || '—' },
                    { key: 'attendance', label: 'Mark', render: (student) => (
                      <div className="flex gap-2">
                        {['present', 'absent'].map((status) => (
                          <button
                            aria-pressed={marks[student.id] === status}
                            className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize ${marks[student.id] === status ? (status === 'present' ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white') : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                            key={status}
                            onClick={() => setMarks((current) => ({ ...current, [student.id]: status }))}
                            type="button"
                          >{status}</button>
                        ))}
                      </div>
                    ) },
                  ]}
                  loading={false}
                  rows={students}
                />
                <div className="flex justify-end border-t border-slate-100 p-4">
                  <Button disabled={saving || markedCount !== students.length} onClick={saveAttendance} type="button">
                    {saving ? 'Saving…' : 'Save attendance'}
                  </Button>
                </div>
              </>
            ) : (
              <EmptyState description="Assign students to this batch before taking attendance." title="No assigned students" />
            )}
          </section>
        </>
      )}

      <AttendanceHistory branches={branches} batches={allBatches} />
    </>
  )
}
