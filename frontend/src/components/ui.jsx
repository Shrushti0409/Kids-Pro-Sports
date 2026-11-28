import { LoaderCircle, Search, X } from 'lucide-react'

export function PageHeader({ title, description, action }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-700">
          Academy management
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-sm text-slate-500">{description}</p>}
      </div>
      {action}
    </div>
  )
}

export function Button({ children, variant = 'primary', className = '', ...props }) {
  const Component = props.as || 'button'
  const componentProps = { ...props }
  delete componentProps.as
  const variants = {
    primary: 'bg-emerald-600 text-white hover:bg-emerald-700 focus-visible:ring-emerald-500',
    secondary: 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 focus-visible:ring-slate-400',
    danger: 'border border-rose-200 bg-white text-rose-700 hover:bg-rose-50 focus-visible:ring-rose-400',
    quiet: 'text-slate-600 hover:bg-slate-100 focus-visible:ring-slate-400',
  }

  return (
    <Component
      className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}
      {...componentProps}
    >
      {children}
    </Component>
  )
}

export function LoadingState({ label = 'Loading data…' }) {
  return (
    <div className="flex min-h-40 items-center justify-center gap-3 text-sm text-slate-500" role="status">
      <LoaderCircle aria-hidden="true" className="size-5 animate-spin text-emerald-600" />
      {label}
    </div>
  )
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800" role="alert">
      <p className="font-semibold">Unable to load this information</p>
      <p className="mt-1">{message}</p>
      {onRetry && <Button className="mt-4" onClick={onRetry} variant="secondary">Try again</Button>}
    </div>
  )
}

export function EmptyState({ title = 'No records yet', description = 'Add a record to get started.' }) {
  return (
    <div className="px-6 py-14 text-center">
      <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
        <Search aria-hidden="true" className="size-5" />
      </div>
      <h3 className="mt-4 text-sm font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 text-sm text-slate-500">{description}</p>
    </div>
  )
}

export function Modal({ title, description, onClose, children, size = 'max-w-2xl' }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-0 sm:items-center sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        aria-labelledby="modal-title"
        aria-modal="true"
        className={`max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl ${size}`}
        role="dialog"
      >
        <header className="flex items-start justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-lg font-bold text-slate-950" id="modal-title">{title}</h2>
            {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
          </div>
          <button
            aria-label="Close dialog"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
            onClick={onClose}
            type="button"
          >
            <X className="size-5" />
          </button>
        </header>
        {children}
      </section>
    </div>
  )
}

export function DataTable({ columns, rows, loading, emptyTitle, emptyDescription, actions }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[680px] border-collapse text-left text-sm">
        <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
          <tr>
            {columns.map((column) => <th className="px-4 py-3" key={column.key}>{column.label}</th>)}
            {actions && <th className="px-4 py-3 text-right">Actions</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {loading ? (
            <tr><td className="px-4 py-12 text-center text-slate-500" colSpan={columns.length + (actions ? 1 : 0)}>Loading records…</td></tr>
          ) : rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length + (actions ? 1 : 0)}>
                <EmptyState title={emptyTitle} description={emptyDescription} />
              </td>
            </tr>
          ) : rows.map((row) => (
            <tr className="bg-white hover:bg-slate-50/70" key={row.id}>
              {columns.map((column) => {
                const value = column.render
                  ? column.render(row)
                  : column.key.split('.').reduce((result, part) => result?.[part], row)
                return <td className="px-4 py-3.5 text-slate-700" key={column.key}>{value ?? '—'}</td>
              })}
              {actions && <td className="px-4 py-3.5"><div className="flex justify-end gap-1">{actions(row)}</div></td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Pagination({ currentPage, lastPage, total, onChange }) {
  if (lastPage <= 1) return null

  return (
    <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between">
      <span>{total} records · Page {currentPage} of {lastPage}</span>
      <div className="flex gap-2">
        <Button disabled={currentPage <= 1} onClick={() => onChange(currentPage - 1)} variant="secondary">Previous</Button>
        <Button disabled={currentPage >= lastPage} onClick={() => onChange(currentPage + 1)} variant="secondary">Next</Button>
      </div>
    </div>
  )
}

export function StatusBadge({ active, label }) {
  const isActive = active === true || active === 'active' || active === 'present' || active === 'converted' || active === 'paid'
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
      isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
    }`}>
      <span className={`size-1.5 rounded-full ${isActive ? 'bg-emerald-500' : 'bg-slate-400'}`} />
      {label ?? (typeof active === 'boolean' ? (active ? 'Active' : 'Inactive') : active)}
    </span>
  )
}
