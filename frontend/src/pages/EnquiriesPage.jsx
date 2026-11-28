import { api, getApiErrorMessage } from '../services/api'
import ResourcePage from '../components/ResourcePage'
import { StatusBadge } from '../components/ui'

const statuses = [
  { value: 'new', label: 'New' },
  { value: 'follow_up', label: 'Follow-up' },
  { value: 'converted', label: 'Converted' },
  { value: 'closed', label: 'Closed' },
]

const fields = [
  { name: 'student_name', label: 'Student name' },
  { name: 'parent_name', label: 'Parent name' },
  { name: 'contact_number', label: 'Contact number', type: 'tel' },
  { name: 'email', label: 'Email', type: 'email', required: false },
  { name: 'sport_id', label: 'Interested sport', type: 'select', optionsUrl: '/sports', required: false },
  { name: 'branch_id', label: 'Branch', type: 'select', optionsUrl: '/branches' },
  { name: 'enquiry_date', label: 'Enquiry date', type: 'date' },
  { name: 'status', label: 'Status', type: 'select', options: statuses },
  { name: 'notes', label: 'Notes', type: 'textarea', fullWidth: true, required: false },
]

const columns = [
  { key: 'student_name', label: 'Interested student' },
  { key: 'parent_name', label: 'Parent' },
  { key: 'contact_number', label: 'Contact' },
  { key: 'sport.name', label: 'Sport' },
  { key: 'branch.name', label: 'Branch' },
  { key: 'status', label: 'Status', render: (enquiry) => <StatusBadge active={enquiry.status} label={statuses.find((item) => item.value === enquiry.status)?.label} /> },
]

export default function EnquiriesPage() {
  return (
    <ResourcePage
      columns={columns}
      description="Track new enquiries, follow-ups, conversions, and outcomes."
      emptyDescription="New prospective students will appear here."
      emptyTitle="No enquiries found"
      endpoint="/enquiries"
      fields={fields}
      filters={[
        { name: 'status', label: 'Status', options: statuses },
        { name: 'branch_id', label: 'Branch', optionsUrl: '/branches' },
        { name: 'sport_id', label: 'Sport', optionsUrl: '/sports' },
      ]}
      renderRowActions={(enquiry, { reload, notify }) => enquiry.status !== 'converted' && (
        <button
          className="rounded-lg px-2 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
          onClick={async () => {
            try {
              await api.post(`/enquiries/${enquiry.id}/convert`, {})
              notify('Enquiry converted to a student.')
              reload()
            } catch (error) {
              notify(getApiErrorMessage(error, 'Could not convert this enquiry.'), 'error')
            }
          }}
          type="button"
        >
          Convert
        </button>
      )}
      searchPlaceholder="Search enquiries…"
      title="Enquiries"
    />
  )
}
