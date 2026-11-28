import { useEffect, useMemo, useState } from 'react'
import { Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { api, getApiErrorMessage } from '../services/api'
import { useToast } from '../context/useToast'
import {
  Button,
  DataTable,
  ErrorState,
  Modal,
  PageHeader,
  Pagination,
} from './ui'

const inputClass =
  'w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15'

function initialValues(fields, item) {
  return Object.fromEntries(fields.map((field) => {
    if (field.type === 'checkbox') {
      return [field.name, item ? Boolean(item[field.name]) : field.defaultValue ?? true]
    }

    let value = item?.[field.name] ?? field.defaultValue ?? ''
    if (field.type === 'time' && typeof value === 'string') value = value.slice(0, 5)
    if (field.type === 'date' && typeof value === 'string') value = value.slice(0, 10)
    if (field.type === 'password') value = ''
    return [field.name, value]
  }))
}

function FieldInput({ field, value, options, error, onChange, isCreate }) {
  if (field.createOnly && !isCreate) return null

  const required = field.required !== false && (!field.requiredOnCreateOnly || isCreate)

  return (
    <div className={field.fullWidth ? 'sm:col-span-2' : ''}>
      <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor={field.name}>
        {field.label}{required && field.type !== 'checkbox' ? ' *' : ''}
      </label>
      {field.type === 'textarea' ? (
        <textarea
          className={inputClass}
          id={field.name}
          maxLength={field.maxLength}
          onChange={(event) => onChange(field.name, event.target.value)}
          required={required}
          rows={3}
          value={value ?? ''}
        />
      ) : field.type === 'select' ? (
        <select
          className={inputClass}
          id={field.name}
          onChange={(event) => onChange(field.name, event.target.value)}
          required={required}
          value={value ?? ''}
        >
          <option value="">{field.placeholder || `Select ${field.label.toLowerCase()}`}</option>
          {(field.options || options[field.name] || []).map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      ) : field.type === 'checkbox' ? (
        <label className="flex min-h-11 items-center gap-3 rounded-xl border border-slate-200 px-3">
          <input
            checked={Boolean(value)}
            className="size-4 accent-emerald-600"
            id={field.name}
            onChange={(event) => onChange(field.name, event.target.checked)}
            type="checkbox"
          />
          <span className="text-sm text-slate-700">{field.checkboxLabel || field.label}</span>
        </label>
      ) : (
        <input
          className={inputClass}
          id={field.name}
          max={field.max}
          maxLength={field.maxLength}
          min={field.min}
          minLength={field.minLength}
          onChange={(event) => onChange(field.name, event.target.value)}
          placeholder={field.placeholder}
          required={required}
          step={field.step}
          type={field.type || 'text'}
          value={value ?? ''}
        />
      )}
      {field.help && <p className="mt-1 text-xs text-slate-500">{field.help}</p>}
      {error?.map((message) => (
        <p className="mt-1 text-xs font-medium text-rose-700" key={message}>{message}</p>
      ))}
    </div>
  )
}

export default function ResourcePage({
  title,
  description,
  endpoint,
  columns,
  fields,
  filters = [],
  searchPlaceholder = 'Search records…',
  createLabel = 'Add record',
  showDelete = true,
  emptyTitle,
  emptyDescription,
  renderRowActions,
  children,
}) {
  const { notify } = useToast()
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ current_page: 1, last_page: 1, total: 0 })
  const [searchText, setSearchText] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')
  const [filterValues, setFilterValues] = useState({})
  const [options, setOptions] = useState({})
  const [optionsError, setOptionsError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [formData, setFormData] = useState({})
  const [formErrors, setFormErrors] = useState({})
  const [formMessage, setFormMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(null)

  const optionFields = useMemo(
    () => [...fields, ...filters].filter((field) => field.optionsUrl),
    [fields, filters],
  )

  useEffect(() => {
    let active = true
    const sources = [...new Set(optionFields.map((field) => field.optionsUrl))]
    if (sources.length === 0) return undefined

    Promise.all(sources.map((url) => api.get(url, { params: { per_page: 100 } })))
      .then((responses) => {
        if (!active) return
        const byUrl = Object.fromEntries(sources.map((url, index) => [
          url,
          responses[index].data.data.items.map((item) => ({
            value: item.id,
            label: item.name,
          })),
        ]))
        setOptions(Object.fromEntries(optionFields.map((field) => [
          field.name,
          byUrl[field.optionsUrl],
        ])))
      })
      .catch((error) => {
        if (active) setOptionsError(getApiErrorMessage(error, 'Could not load form options.'))
      })

    return () => {
      active = false
    }
  }, [optionFields])

  useEffect(() => {
    let active = true
    const params = { page, per_page: 15 }
    if (appliedSearch) params.search = appliedSearch
    Object.entries(filterValues).forEach(([key, value]) => {
      if (value !== '' && value !== undefined) params[key] = value
    })

    api.get(endpoint, { params })
      .then((response) => {
        if (!active) return
        setRows(response.data.data.items)
        setPagination(response.data.data.pagination)
        setListError('')
        setLoading(false)
      })
      .catch((error) => {
        if (!active) return
        setListError(getApiErrorMessage(error, 'Could not load records.'))
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [endpoint, page, appliedSearch, filterValues, refreshKey])

  function reload() {
    setLoading(true)
    setRefreshKey((key) => key + 1)
  }

  function openForm(item = null) {
    setFormOpen(true)
    setEditing(item)
    setFormData(initialValues(fields, item))
    setFormErrors({})
    setFormMessage('')
  }

  function changeField(name, value) {
    setFormData((current) => ({ ...current, [name]: value }))
    setFormErrors((current) => ({ ...current, [name]: undefined }))
  }

  async function submitForm(event) {
    event.preventDefault()
    setSaving(true)
    setFormErrors({})
    setFormMessage('')
    const payload = Object.fromEntries(fields
      .filter((field) => !field.createOnly || !editing)
      .map((field) => [field.name, formData[field.name] ?? '']))

    try {
      if (editing) {
        await api.put(`${endpoint}/${editing.id}`, payload)
        notify(`${singularName(title)} updated successfully.`)
      } else {
        await api.post(endpoint, payload)
        notify(`${singularName(title)} added successfully.`)
      }
      setFormOpen(false)
      setEditing(null)
      setLoading(true)
      setRefreshKey((key) => key + 1)
    } catch (error) {
      setFormErrors(error.response?.data?.errors || {})
      setFormMessage(getApiErrorMessage(error, 'Could not save this record.'))
    } finally {
      setSaving(false)
    }
  }

  async function deleteItem() {
    if (!deleting) return
    try {
      await api.delete(`${endpoint}/${deleting.id}`)
      notify('Record deleted successfully.')
      setDeleting(null)
      setLoading(true)
      setRefreshKey((key) => key + 1)
    } catch (error) {
      setDeleting(null)
      notify(getApiErrorMessage(error, 'Could not delete this record.'), 'error')
    }
  }

  async function toggleActive(item) {
    const payload = Object.fromEntries(fields
      .filter((field) => field.name !== 'is_active' && !field.createOnly)
      .map((field) => {
        let value = item[field.name] ?? ''
        if (field.type === 'time' && typeof value === 'string') value = value.slice(0, 5)
        if (field.type === 'date' && typeof value === 'string') value = value.slice(0, 10)
        return [field.name, value]
      }))
    payload.is_active = !item.is_active
    try {
      await api.put(`${endpoint}/${item.id}`, payload)
      notify(`Record ${payload.is_active ? 'activated' : 'deactivated'}.`)
      setLoading(true)
      setRefreshKey((key) => key + 1)
    } catch (error) {
      notify(getApiErrorMessage(error, 'Could not update status.'), 'error')
    }
  }

  function changeSearch(event) {
    event.preventDefault()
    setLoading(true)
    setPage(1)
    setAppliedSearch(searchText.trim())
  }

  function changeFilter(name, value) {
    setLoading(true)
    setPage(1)
    setFilterValues((current) => ({ ...current, [name]: value }))
  }

  const actions = (item) => (
    <>
      {renderRowActions?.(item, { reload, notify })}
      <button
        aria-label={`Edit ${item.name || title.slice(0, -1)}`}
        className="rounded-lg p-2 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700"
        onClick={() => openForm(item)}
        type="button"
      >
        <Pencil className="size-4" />
      </button>
      {Object.hasOwn(item, 'is_active') && (
        <button
          aria-label={`${item.is_active ? 'Deactivate' : 'Activate'} ${item.name || title.slice(0, -1)}`}
          className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
          onClick={() => toggleActive(item)}
          type="button"
        >
          {item.is_active ? 'Deactivate' : 'Activate'}
        </button>
      )}
      {showDelete && (
        <button
          aria-label={`Delete ${item.name || singularName(title)}`}
          className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-700"
          onClick={() => setDeleting(item)}
          type="button"
        >
          <Trash2 className="size-4" />
        </button>
      )}
    </>
  )

  return (
    <>
      <PageHeader
        action={<Button onClick={() => openForm()}><Plus className="size-4" />{createLabel}</Button>}
        description={description}
        title={title}
      />

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center">
          <form className="flex min-w-0 flex-1 gap-2" onSubmit={changeSearch}>
            <div className="relative min-w-0 flex-1">
              <Search aria-hidden="true" className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <input
                className={`${inputClass} pl-9`}
                onChange={(event) => setSearchText(event.target.value)}
                placeholder={searchPlaceholder}
                value={searchText}
              />
            </div>
            <Button type="submit" variant="secondary">Search</Button>
          </form>
          {filters.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {filters.map((filter) => (
                <select
                  aria-label={filter.label}
                  className="min-h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-700"
                  key={filter.name}
                  onChange={(event) => changeFilter(filter.name, event.target.value)}
                  value={filterValues[filter.name] ?? ''}
                >
                  <option value="">{filter.placeholder || `All ${filter.label.toLowerCase()}`}</option>
                  {(filter.options || options[filter.name] || []).map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              ))}
            </div>
          )}
        </div>
        {optionsError && <p className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800">{optionsError}</p>}
        {listError ? (
          <div className="p-4"><ErrorState message={listError} onRetry={reload} /></div>
        ) : (
          <DataTable
            actions={actions}
            columns={columns}
            emptyDescription={emptyDescription}
            emptyTitle={emptyTitle}
            loading={loading}
            rows={rows}
          />
        )}
        <Pagination
          currentPage={pagination.current_page}
          lastPage={pagination.last_page}
          onChange={(nextPage) => {
            setLoading(true)
            setPage(nextPage)
          }}
          total={pagination.total}
        />
      </section>

      {formOpen && (
        <Modal
          description="Fields marked with * are required."
          onClose={() => setFormOpen(false)}
          title={editing ? `Edit ${singularName(title)}` : `Add ${singularName(title)}`}
        >
          <form className="space-y-5 px-5 py-5 sm:px-6" onSubmit={submitForm}>
            {formMessage && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800" role="alert">
                {formMessage}
              </p>
            )}
            {optionsError && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                {optionsError}
              </p>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              {fields.map((field) => (
                <FieldInput
                  error={formErrors[field.name]}
                  field={field}
                  isCreate={!editing}
                  key={field.name}
                  onChange={changeField}
                  options={options}
                  value={formData[field.name]}
                />
              ))}
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
              <Button onClick={() => setFormOpen(false)} type="button" variant="secondary">Cancel</Button>
              <Button disabled={saving} type="submit">{saving ? 'Saving…' : 'Save changes'}</Button>
            </div>
          </form>
        </Modal>
      )}

      {deleting && (
        <Modal onClose={() => setDeleting(null)} title="Delete record" size="max-w-md">
          <div className="space-y-5 px-5 py-5 sm:px-6">
            <p className="text-sm text-slate-600">
              Delete <strong>{deleting.name || deleting.student_name || 'this record'}</strong>? This action cannot be undone. Records with linked history will be protected.
            </p>
            <div className="flex justify-end gap-2">
              <Button onClick={() => setDeleting(null)} variant="secondary">Cancel</Button>
              <Button onClick={deleteItem} variant="danger">Delete</Button>
            </div>
          </div>
        </Modal>
      )}

      {typeof children === 'function' ? children({ reload, notify }) : children}
    </>
  )
}

function singularName(title) {
  if (title.endsWith('ies')) return `${title.slice(0, -3)}y`
  if (title.endsWith('ches')) return title.slice(0, -2)
  if (title.endsWith('s')) return title.slice(0, -1)
  return title
}
