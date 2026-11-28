import { Link } from 'react-router-dom'
import ResourcePage from '../components/ResourcePage'
import { StatusBadge } from '../components/ui'

const fields = [
  { name: 'name', label: 'Batch name' },
  { name: 'sport_id', label: 'Sport', type: 'select', optionsUrl: '/sports' },
  { name: 'course_id', label: 'Course', type: 'select', optionsUrl: '/courses' },
  { name: 'branch_id', label: 'Branch', type: 'select', optionsUrl: '/branches' },
  { name: 'coach_name', label: 'Coach name', required: false, help: 'Enter the coach name; coach accounts are not part of this release.' },
  { name: 'start_time', label: 'Start time', type: 'time', required: false },
  { name: 'end_time', label: 'End time', type: 'time', required: false },
  { name: 'maximum_students', label: 'Capacity', type: 'number', min: '1', step: '1' },
  { name: 'is_active', label: 'Status', type: 'checkbox', checkboxLabel: 'Batch is active' },
]

const columns = [
  { key: 'name', label: 'Batch' },
  { key: 'branch.name', label: 'Branch' },
  { key: 'sport.name', label: 'Sport' },
  { key: 'course.name', label: 'Course' },
  { key: 'coach_name', label: 'Coach', render: (batch) => batch.coach_name || '—' },
  { key: 'students_count', label: 'Assigned / capacity', render: (batch) => `${batch.students_count ?? 0} / ${batch.maximum_students}` },
  { key: 'available_seats', label: 'Seats left', render: (batch) => batch.available_seats ?? batch.maximum_students },
  { key: 'is_active', label: 'Status', render: (batch) => <StatusBadge active={batch.is_active} /> },
]

export default function BatchesPage() {
  return (
    <ResourcePage
      columns={columns}
      description="Schedule groups, assign students, and keep each batch within capacity."
      emptyDescription="Add a course and branch before creating a batch."
      emptyTitle="No batches found"
      endpoint="/batches"
      fields={fields}
      filters={[
        { name: 'branch_id', label: 'Branch', optionsUrl: '/branches' },
        { name: 'sport_id', label: 'Sport', optionsUrl: '/sports' },
        { name: 'is_active', label: 'Status', options: [
          { value: '1', label: 'Active' }, { value: '0', label: 'Inactive' },
        ] },
      ]}
      renderRowActions={(batch) => (
        <Link
          className="rounded-lg px-2 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
          to={`/batches/${batch.id}/students`}
        >
          Students
        </Link>
      )}
      searchPlaceholder="Search batches or coaches…"
      title="Batches"
    />
  )
}
