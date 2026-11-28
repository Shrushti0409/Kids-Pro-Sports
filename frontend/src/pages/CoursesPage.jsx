import ResourcePage from '../components/ResourcePage'
import { StatusBadge } from '../components/ui'

const fields = [
  { name: 'name', label: 'Course name' },
  { name: 'sport_id', label: 'Sport', type: 'select', optionsUrl: '/sports' },
  { name: 'duration', label: 'Duration', placeholder: 'For example, 8 weeks' },
  { name: 'fees', label: 'Fees', type: 'number', min: '0', step: '0.01' },
  { name: 'description', label: 'Description', type: 'textarea', fullWidth: true, required: false },
  { name: 'is_active', label: 'Status', type: 'checkbox', checkboxLabel: 'Course is active' },
]

const columns = [
  { key: 'name', label: 'Course' },
  { key: 'sport.name', label: 'Sport' },
  { key: 'duration', label: 'Duration' },
  { key: 'fees', label: 'Fees', render: (course) => Number(course.fees).toLocaleString(undefined, { style: 'currency', currency: 'INR' }) },
  { key: 'batches_count', label: 'Batches', render: (course) => course.batches_count ?? 0 },
  { key: 'is_active', label: 'Status', render: (course) => <StatusBadge active={course.is_active} /> },
]

export default function CoursesPage() {
  return (
    <ResourcePage
      columns={columns}
      description="Define academy courses, durations, fees, and associated sports."
      emptyDescription="Add a sport first, then create a course for it."
      emptyTitle="No courses found"
      endpoint="/courses"
      fields={fields}
      filters={[
        { name: 'sport_id', label: 'Sport', optionsUrl: '/sports' },
        { name: 'is_active', label: 'Status', options: [
          { value: '1', label: 'Active' }, { value: '0', label: 'Inactive' },
        ] },
      ]}
      searchPlaceholder="Search courses…"
      title="Courses"
    />
  )
}
