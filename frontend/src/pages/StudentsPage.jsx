import { Link } from 'react-router-dom'
import ResourcePage from '../components/ResourcePage'
import { StatusBadge } from '../components/ui'

const fields = [
  { name: 'name', label: 'Student name' },
  { name: 'date_of_birth', label: 'Date of birth', type: 'date', required: false },
  { name: 'gender', label: 'Gender', type: 'select', required: false, options: [
    { value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }, { value: 'other', label: 'Other' },
  ] },
  { name: 'contact_number', label: 'Contact number', type: 'tel', required: false },
  { name: 'parent_name', label: 'Parent / guardian name', required: false },
  { name: 'parent_contact', label: 'Parent contact', type: 'tel', required: false },
  { name: 'email', label: 'Email', type: 'email', required: false },
  { name: 'sport_id', label: 'Sport', type: 'select', optionsUrl: '/sports', required: false },
  { name: 'branch_id', label: 'Branch', type: 'select', optionsUrl: '/branches' },
  { name: 'admission_date', label: 'Admission date', type: 'date' },
  { name: 'address', label: 'Address', type: 'textarea', fullWidth: true, required: false },
  { name: 'status', label: 'Status', type: 'select', options: [
    { value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }, { value: 'graduated', label: 'Graduated' },
  ] },
]

const columns = [
  { key: 'name', label: 'Student' },
  { key: 'parent_name', label: 'Parent / guardian', render: (student) => student.parent_name || '—' },
  { key: 'sport.name', label: 'Sport' },
  { key: 'branch.name', label: 'Branch' },
  { key: 'batches_count', label: 'Batches', render: (student) => student.batches_count ?? 0 },
  { key: 'status', label: 'Status', render: (student) => <StatusBadge active={student.status} /> },
]

export default function StudentsPage() {
  return (
    <ResourcePage
      columns={columns}
      description="Manage admissions, contact information, status, and academy placement."
      emptyDescription="Create a student record or convert an enquiry."
      emptyTitle="No students found"
      endpoint="/students"
      fields={fields}
      filters={[
        { name: 'branch_id', label: 'Branch', optionsUrl: '/branches' },
        { name: 'sport_id', label: 'Sport', optionsUrl: '/sports' },
        { name: 'status', label: 'Status', options: [
          { value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }, { value: 'graduated', label: 'Graduated' },
        ] },
      ]}
      renderRowActions={(student) => (
        <Link
          aria-label={`View ${student.name}`}
          className="rounded-lg px-2 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
          to={`/students/${student.id}`}
        >
          Details
        </Link>
      )}
      searchPlaceholder="Search students, parents, or contacts…"
      title="Students"
    />
  )
}
