import ResourcePage from '../components/ResourcePage'
import { StatusBadge } from '../components/ui'

const fields = [
  { name: 'name', label: 'Branch name', required: true },
  { name: 'address', label: 'Address', type: 'textarea', fullWidth: true, required: false },
  { name: 'contact_number', label: 'Contact number', type: 'tel', required: false },
  { name: 'email', label: 'Email', type: 'email', required: false },
  { name: 'is_active', label: 'Status', type: 'checkbox', checkboxLabel: 'Branch is active' },
]

const columns = [
  { key: 'name', label: 'Branch' },
  { key: 'address', label: 'Address', render: (branch) => branch.address || '—' },
  { key: 'contact_number', label: 'Contact', render: (branch) => branch.contact_number || '—' },
  { key: 'email', label: 'Email', render: (branch) => branch.email || '—' },
  { key: 'students_count', label: 'Students', render: (branch) => branch.students_count ?? 0 },
  { key: 'is_active', label: 'Status', render: (branch) => <StatusBadge active={branch.is_active} /> },
]

export default function BranchesPage() {
  return (
    <ResourcePage
      columns={columns}
      description="Manage academy locations, contact details, and availability."
      emptyDescription="Add a branch before creating academy records."
      emptyTitle="No branches found"
      endpoint="/branches"
      fields={fields}
      filters={[{
        name: 'is_active',
        label: 'Status',
        options: [{ value: '1', label: 'Active' }, { value: '0', label: 'Inactive' }],
      }]}
      searchPlaceholder="Search branches…"
      title="Branches"
    />
  )
}
