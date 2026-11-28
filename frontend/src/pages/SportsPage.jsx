import ResourcePage from '../components/ResourcePage'
import { StatusBadge } from '../components/ui'

const fields = [
  { name: 'name', label: 'Sport name', required: true },
  { name: 'description', label: 'Description', type: 'textarea', fullWidth: true, required: false },
  { name: 'is_active', label: 'Status', type: 'checkbox', checkboxLabel: 'Sport is active' },
]

const columns = [
  { key: 'name', label: 'Sport' },
  { key: 'description', label: 'Description', render: (sport) => sport.description || '—' },
  { key: 'courses_count', label: 'Courses', render: (sport) => sport.courses_count ?? 0 },
  { key: 'is_active', label: 'Status', render: (sport) => <StatusBadge active={sport.is_active} /> },
]

export default function SportsPage() {
  return (
    <ResourcePage
      columns={columns}
      description="Manage the sports offered by the academy."
      emptyDescription="Add the academy’s first sport to use it in student and course records."
      emptyTitle="No sports found"
      endpoint="/sports"
      fields={fields}
      filters={[{
        name: 'is_active',
        label: 'Status',
        options: [{ value: '1', label: 'Active' }, { value: '0', label: 'Inactive' }],
      }]}
      searchPlaceholder="Search sports…"
      title="Sports"
    />
  )
}
