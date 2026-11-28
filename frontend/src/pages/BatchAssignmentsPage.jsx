import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, UserMinus, UserPlus } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { api, getApiErrorMessage } from '../services/api'
import { useToast } from '../context/useToast'
import { Button, DataTable, EmptyState, ErrorState, PageHeader, StatusBadge } from '../components/ui'

export default function BatchAssignmentsPage() {
  const { batchId } = useParams()
  const { notify } = useToast()
  const [batch, setBatch] = useState(null)
  const [assigned, setAssigned] = useState([])
  const [available, setAvailable] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [loading, setLoading] = useState(true)
  const [working, setWorking] = useState(false)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const reload = useCallback(() => setReloadKey((key) => key + 1), [])

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const response = await api.get(`/batches/${batchId}/students`)
        if (!active) return
        const data = response.data.data
        setBatch(data.batch)
        setAssigned(data.students)
        const candidateResponse = await api.get('/students', {
          params: {
            branch_id: data.batch.branch_id,
            sport_id: data.batch.sport_id,
            status: 'active',
            per_page: 100,
          },
        })
        if (!active) return
        const assignedIds = new Set(data.students.map((student) => student.id))
        setAvailable(candidateResponse.data.data.items.filter((student) => !assignedIds.has(student.id)))
        setError('')
        setLoading(false)
      } catch (requestError) {
        if (!active) return
        setError(getApiErrorMessage(requestError, 'Could not load batch assignments.'))
        setLoading(false)
      }
    }

    load()
    return () => {
      active = false
    }
  }, [batchId, reloadKey])

  async function assignStudent(event) {
    event.preventDefault()
    if (!selectedId) return
    setWorking(true)
    try {
      await api.post(`/batches/${batchId}/students`, { student_ids: [Number(selectedId)] })
      notify('Student assigned to the batch.')
      setSelectedId('')
      setLoading(true)
      reload()
    } catch (requestError) {
      notify(getApiErrorMessage(requestError, 'Could not assign this student.'), 'error')
    } finally {
      setWorking(false)
    }
  }

  async function removeStudent(student) {
    setWorking(true)
    try {
      await api.delete(`/batches/${batchId}/students/${student.id}`)
      notify(`${student.name} was removed from the batch.`)
      setLoading(true)
      reload()
    } catch (requestError) {
      notify(getApiErrorMessage(requestError, 'Could not remove this student.'), 'error')
    } finally {
      setWorking(false)
    }
  }

  if (loading) {
    return <div className="min-h-64 animate-pulse rounded-2xl bg-white" />
  }

  if (error || !batch) {
    return <ErrorState message={error || 'Batch not found.'} onRetry={() => { setLoading(true); reload() }} />
  }

  const columns = [
    { key: 'name', label: 'Student' },
    { key: 'parent_name', label: 'Parent', render: (student) => student.parent_name || '—' },
    { key: 'contact_number', label: 'Contact', render: (student) => student.contact_number || student.parent_contact || '—' },
    { key: 'status', label: 'Status', render: (student) => <StatusBadge active={student.status} /> },
  ]

  return (
    <>
      <PageHeader
        action={<Button as={Link} to="/batches" variant="secondary"><ArrowLeft className="size-4" />Back to batches</Button>}
        description={`${batch.branch?.name || 'Branch'} · ${batch.sport?.name || 'Sport'} · ${batch.course?.name || 'Course'}`}
        title={`${batch.name} students`}
      />

      <section className="mb-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-sm text-slate-500">Assigned students</p>
          <p className="mt-1 text-2xl font-bold">{assigned.length} / {batch.maximum_students}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-sm text-slate-500">Available seats</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">{batch.available_seats}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-sm text-slate-500">Batch status</p>
          <div className="mt-2"><StatusBadge active={batch.is_active} /></div>
        </div>
      </section>

      <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-bold text-slate-900">Assign a student</h2>
        <p className="mt-1 text-sm text-slate-500">Only active students in this batch’s sport and branch are listed.</p>
        <form className="mt-4 flex flex-col gap-3 sm:flex-row" onSubmit={assignStudent}>
          <select
            className="min-h-11 flex-1 rounded-xl border border-slate-300 px-3 text-sm"
            onChange={(event) => setSelectedId(event.target.value)}
            value={selectedId}
          >
            <option value="">Select an available student</option>
            {available.map((student) => (
              <option key={student.id} value={student.id}>{student.name}</option>
            ))}
          </select>
          <Button disabled={working || !selectedId || batch.available_seats <= 0} type="submit">
            <UserPlus className="size-4" />Assign student
          </Button>
        </form>
        {available.length === 0 && (
          <p className="mt-3 text-sm text-slate-500">No unassigned, compatible students are available.</p>
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="font-bold text-slate-900">Assigned students</h2>
        </div>
        {assigned.length ? (
          <DataTable
            actions={(student) => (
              <button
                aria-label={`Remove ${student.name} from this batch`}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                disabled={working}
                onClick={() => removeStudent(student)}
                type="button"
              >
                <UserMinus className="size-4" />Remove
              </button>
            )}
            columns={columns}
            loading={false}
            rows={assigned}
          />
        ) : (
          <EmptyState description="Assign a compatible student to this batch." title="No students assigned" />
        )}
      </section>
    </>
  )
}
