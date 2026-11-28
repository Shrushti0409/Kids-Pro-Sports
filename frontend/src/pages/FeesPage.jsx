import { useEffect, useState } from 'react'
import { Search } from 'lucide-react'
import { api, getApiErrorMessage } from '../services/api'
import { useToast } from '../context/useToast'
import ResourcePage from '../components/ResourcePage'
import {
  Button,
  DataTable,
  EmptyState,
  ErrorState,
  Modal,
  Pagination,
  StatusBadge,
} from '../components/ui'

const modes = [
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'bank_transfer', label: 'Bank transfer' },
  { value: 'other', label: 'Other' },
]

const fields = [
  { name: 'student_id', label: 'Student', type: 'select', optionsUrl: '/students?status=active', createOnly: true },
  { name: 'total_fee', label: 'Total fee', type: 'number', min: '0.01', step: '0.01' },
  { name: 'due_date', label: 'Due date', type: 'date', required: false },
  { name: 'description', label: 'Description', type: 'textarea', fullWidth: true, required: false },
]

const columns = [
  { key: 'student.name', label: 'Student' },
  { key: 'student.branch.name', label: 'Branch' },
  { key: 'total_fee', label: 'Total fee', render: (fee) => currency(fee.total_fee) },
  { key: 'amount_paid', label: 'Paid', render: (fee) => currency(fee.amount_paid) },
  { key: 'balance', label: 'Pending', render: (fee) => currency(fee.balance) },
  { key: 'payments_count', label: 'Payments', render: (fee) => fee.payments_count ?? 0 },
  { key: 'due_date', label: 'Due date', render: (fee) => fee.due_date || '—' },
  { key: 'balance_status', label: 'Status', render: (fee) => (
    <StatusBadge active={Number(fee.balance) <= 0} label={Number(fee.balance) <= 0 ? 'Paid' : 'Pending'} />
  ) },
]

function currency(amount) {
  return Number(amount || 0).toLocaleString(undefined, { style: 'currency', currency: 'INR' })
}

function PaymentModal({ fee, onClose, onSaved }) {
  const { notify } = useToast()
  const [values, setValues] = useState({
    amount: '',
    payment_date: '',
    payment_mode: 'cash',
    transaction_reference: '',
    remarks: '',
  })
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setSaving(true)
    setErrors({})
    setMessage('')

    try {
      await api.post(`/fees/${fee.id}/payments`, values)
      notify('Payment recorded successfully.')
      onSaved()
    } catch (error) {
      setErrors(error.response?.data?.errors || {})
      setMessage(getApiErrorMessage(error, 'Could not record this payment.'))
    } finally {
      setSaving(false)
    }
  }

  function setValue(name, value) {
    setValues((current) => ({ ...current, [name]: value }))
    setErrors((current) => ({ ...current, [name]: undefined }))
  }

  return (
    <Modal onClose={onClose} title="Record a payment" size="max-w-xl">
      <form className="space-y-4 px-5 py-5 sm:px-6" onSubmit={submit}>
        <div className="rounded-xl bg-slate-50 p-4 text-sm">
          <p className="font-semibold text-slate-900">{fee.student?.name}</p>
          <p className="mt-1 text-slate-500">Outstanding balance: <strong className="text-slate-800">{currency(fee.balance)}</strong></p>
        </div>
        {message && <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800" role="alert">{message}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium text-slate-700">
            Amount *
            <input className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5" min="0.01" onChange={(event) => setValue('amount', event.target.value)} required step="0.01" type="number" value={values.amount} />
            {errors.amount?.map((error) => <span className="mt-1 block text-xs text-rose-700" key={error}>{error}</span>)}
          </label>
          <label className="text-sm font-medium text-slate-700">
            Payment date *
            <input className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5" onChange={(event) => setValue('payment_date', event.target.value)} required type="date" value={values.payment_date} />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Payment mode *
            <select className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5" onChange={(event) => setValue('payment_mode', event.target.value)} value={values.payment_mode}>
              {modes.map((mode) => <option key={mode.value} value={mode.value}>{mode.label}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">
            Transaction reference
            <input className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5" onChange={(event) => setValue('transaction_reference', event.target.value)} value={values.transaction_reference} />
          </label>
          <label className="text-sm font-medium text-slate-700 sm:col-span-2">
            Notes
            <textarea className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5" onChange={(event) => setValue('remarks', event.target.value)} rows="3" value={values.remarks} />
          </label>
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <Button onClick={onClose} type="button" variant="secondary">Cancel</Button>
          <Button disabled={saving} type="submit">{saving ? 'Saving…' : 'Record payment'}</Button>
        </div>
      </form>
    </Modal>
  )
}

function PaymentHistory() {
  const [payments, setPayments] = useState([])
  const [branches, setBranches] = useState([])
  const [branchesError, setBranchesError] = useState('')
  const [pagination, setPagination] = useState({ current_page: 1, last_page: 1, total: 0 })
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [searchText, setSearchText] = useState('')
  const [filters, setFilters] = useState({ payment_mode: '', date_from: '', date_to: '', branch_id: '' })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    api.get('/branches', { params: { per_page: 100 } })
      .then((response) => {
        if (active) setBranches(response.data.data.items)
      })
      .catch((requestError) => {
        if (active) setBranchesError(getApiErrorMessage(requestError, 'Could not load branch filters.'))
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    api.get('/payments', {
      params: {
        page,
        per_page: 10,
        ...(search ? { search } : {}),
        ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)),
      },
    })
      .then((response) => {
        if (!active) return
        setPayments(response.data.data.items)
        setPagination(response.data.data.pagination)
        setError('')
        setLoading(false)
      })
      .catch((requestError) => {
        if (!active) return
        setError(getApiErrorMessage(requestError, 'Could not load payment history.'))
        setLoading(false)
      })
    return () => {
      active = false
    }
  }, [filters, page, search, reloadKey])

  return (
    <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-bold text-slate-900">Payment history</h2>
          <p className="mt-1 text-sm text-slate-500">Recorded manual payments; transactions are not deleted.</p>
        </div>
        <form className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5" onSubmit={(event) => { event.preventDefault(); setLoading(true); setPage(1); setSearch(searchText.trim()) }}>
          <div className="relative">
            <Search aria-hidden="true" className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input className="min-h-10 w-full rounded-xl border border-slate-300 pl-9 pr-3 text-sm" onChange={(event) => setSearchText(event.target.value)} placeholder="Search payments" value={searchText} />
          </div>
          <select aria-label="Payment mode" className="min-h-10 rounded-xl border border-slate-300 px-3 text-sm" onChange={(event) => { setLoading(true); setPage(1); setFilters((current) => ({ ...current, payment_mode: event.target.value })) }} value={filters.payment_mode}>
            <option value="">All payment modes</option>{modes.map((mode) => <option key={mode.value} value={mode.value}>{mode.label}</option>)}
          </select>
          <select aria-label="Branch" className="min-h-10 rounded-xl border border-slate-300 px-3 text-sm" onChange={(event) => { setLoading(true); setPage(1); setFilters((current) => ({ ...current, branch_id: event.target.value })) }} value={filters.branch_id}>
            <option value="">All branches</option>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
          </select>
          <input aria-label="Payments from date" className="min-h-10 rounded-xl border border-slate-300 px-3 text-sm" onChange={(event) => { setLoading(true); setPage(1); setFilters((current) => ({ ...current, date_from: event.target.value })) }} type="date" value={filters.date_from} />
          <div className="flex gap-2">
            <input aria-label="Payments to date" className="min-h-10 min-w-0 flex-1 rounded-xl border border-slate-300 px-3 text-sm" onChange={(event) => { setLoading(true); setPage(1); setFilters((current) => ({ ...current, date_to: event.target.value })) }} type="date" value={filters.date_to} />
            <Button type="submit" variant="secondary">Search</Button>
          </div>
        </form>
      </div>
      {branchesError && <p className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800">{branchesError}</p>}
      {error ? (
        <div className="p-4"><ErrorState message={error} onRetry={() => { setLoading(true); setReloadKey((key) => key + 1) }} /></div>
      ) : payments.length === 0 && !loading ? (
        <EmptyState description="Payment transactions appear here after they are recorded." title="No payments recorded" />
      ) : (
        <DataTable
          columns={[
            { key: 'fee_record.student.name', label: 'Student' },
            { key: 'amount', label: 'Amount', render: (payment) => currency(payment.amount) },
            { key: 'payment_date', label: 'Date' },
            { key: 'payment_mode', label: 'Mode', render: (payment) => modes.find((mode) => mode.value === payment.payment_mode)?.label || payment.payment_mode },
            { key: 'transaction_reference', label: 'Reference', render: (payment) => payment.transaction_reference || '—' },
            { key: 'remarks', label: 'Notes', render: (payment) => payment.remarks || '—' },
          ]}
          loading={loading}
          rows={payments}
        />
      )}
      {!error && <Pagination currentPage={pagination.current_page} lastPage={pagination.last_page} onChange={(nextPage) => { setLoading(true); setPage(nextPage) }} total={pagination.total} />}
    </section>
  )
}

export default function FeesPage() {
  const [paymentFee, setPaymentFee] = useState(null)

  return (
    <>
      <ResourcePage
        columns={columns}
        createLabel="Add fee record"
        description="Track fee obligations and manual payment transactions."
        emptyDescription="Add a student admission before creating fee records."
        emptyTitle="No fee records found"
        endpoint="/fees"
        fields={fields}
        filters={[
          { name: 'status', label: 'Payment status', options: [
            { value: 'pending', label: 'Pending' }, { value: 'paid', label: 'Paid' },
          ] },
          { name: 'branch_id', label: 'Branch', optionsUrl: '/branches' },
        ]}
        renderRowActions={(fee) => Number(fee.balance) > 0 && (
          <button className="rounded-lg px-2 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50" onClick={() => setPaymentFee(fee)} type="button">
            Record payment
          </button>
        )}
        searchPlaceholder="Search students or contacts…"
        showDelete={false}
        title="Fees"
      >
        {({ reload }) => paymentFee && (
          <PaymentModal
            fee={paymentFee}
            onClose={() => setPaymentFee(null)}
            onSaved={() => {
              setPaymentFee(null)
              reload()
            }}
          />
        )}
      </ResourcePage>
      <PaymentHistory />
    </>
  )
}
