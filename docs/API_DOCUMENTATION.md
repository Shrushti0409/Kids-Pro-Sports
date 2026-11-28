# API Documentation

## Base URL and authentication

Versioned API base URL: `http://localhost:8000/api/v1`.

The React application uses Laravel Sanctum first-party session cookies, not
personal access tokens. Before login, the browser requests
`GET http://localhost:8000/sanctum/csrf-cookie`, then sends credentialed
requests with Axios `withCredentials` and XSRF support enabled. Configure
`FRONTEND_URL`, CORS, and `SANCTUM_STATEFUL_DOMAINS` for the frontend's exact
origin.

Protected routes require an authenticated, active account. Access is separated
by role and checked in Laravel; public catalog and enquiry endpoints are
available without authentication. Passwords and remember tokens are never
included in API responses.

## Response format

Success responses use:

```json
{
  "success": true,
  "message": "Operation completed successfully.",
  "data": {}
}
```

Paginated list responses put the records in `data.items` and page information
in `data.pagination` (`current_page`, `last_page`, `per_page`, `total`).
Validation errors return HTTP `422` with field-specific `errors`; unauthenticated
requests return `401`; authorization failures return `403`; safe deletion and
business-rule conflicts return `409`.

## Initial setup

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/setup/status` | Returns whether initial setup is available. |
| `POST` | `/setup/initial` | Creates the first Super Admin and optional Admin accounts. |

The request includes `super_admin` (`name`, `email`, `password`,
`password_confirmation`) and optional `admins[]` with the same fields. Passwords
must be at least 12 characters with uppercase, lowercase, a number, and a
symbol. Accounts are created transactionally, email addresses must be unique,
and the endpoint rejects future requests as soon as a Super Admin exists.
There is no public registration route. Initial Admin accounts are linked to all
branches that already exist at setup time; a Super Admin can later change their
branch scope.

## Authentication and profile

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/login` | Authenticate by email/password; inactive and unsupported roles are rejected. |
| `POST` | `/logout` | Invalidate the current session and rotate the CSRF token. |
| `GET` | `/me` | Return the authenticated user's safe profile. |
| `PUT` | `/me` | Update the current user's name/email. |
| `PUT` | `/me/password` | Change password using `current_password`, `password`, and `password_confirmation`. |

Login failures use a generic response that does not distinguish an unknown,
inactive, or wrong-password account.

## Dashboard

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/dashboard` | Live counts, recent students/enquiries, and student counts by branch. |

## Public landing page

These endpoints do not require an authenticated administrator session. Public
catalogs include active records only; public enquiries are rate limited and are
always created with `new` status.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/public/sports` | List active sports for the public website. |
| `GET` | `/public/branches` | List active branches and their public contact details. |
| `POST` | `/public/enquiries` | Save an enquiry from the public website. |

Public enquiry requests use `parent_name`, `contact_number`, `student_name`,
and `enquiry_date`; `email`, `sport_id`, `branch_id`, and `notes` are optional.
Any selected sport or branch must be active. A successful response is HTTP `201`
and confirms the saved enquiry in `data`. New website enquiries are stored with
status `new`, source `website`, and no executive assignment. CRM managers can
assign them from the unassigned queue; the API does not randomly assign leads.

## Academy resource endpoints

Each resource below supports paginated list, create, show, and update. Search
and filters are server-side. `per_page` is bounded to 100. Delete operations
return a conflict response when linked records must be preserved, except fee
records, which intentionally have no delete endpoint.

| Resource | Base path | Search/filter support |
| --- | --- | --- |
| Sports | `/sports` | `search`, `is_active` |
| Branches | `/branches` | `search`, `is_active` |
| Students | `/students` | `search`, `branch_id`, `sport_id`, `status` |
| Enquiries | `/enquiries` | `search`, `status`, `branch_id`, `sport_id`, `date_from`, `date_to` |
| Courses | `/courses` | `search`, `sport_id`, `is_active` |
| Batches | `/batches` | `search`, `branch_id`, `sport_id`, `course_id`, `is_active` |
| Fee records | `/fees` | `search`, `status` (`pending`/`paid`), `branch_id` |
| Users | `/users` | `search`, `role`, `is_active` |

Student detail responses include their branch/sport, batch assignments, fee
records and payments, enquiry conversion link, and latest attendance records.
Enquiry conversion uses `POST /enquiries/{enquiry}/convert` with optional
`branch_id` and `admission_date`; conversion is transactional and cannot be
repeated for the same enquiry.

## Batch assignments

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/batches/{batch}/students` | Read assigned students and current capacity. |
| `POST` | `/batches/{batch}/students` | Assign `student_ids[]`. |
| `DELETE` | `/batches/{batch}/students/{student}` | Remove an assignment. |

Assignments require active students with the batch's branch and sport, reject
duplicates, and enforce batch capacity inside a database transaction. A course
must belong to the batch's selected sport.

## Fees and payments

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/fees` | List fee records with amount paid and outstanding balance. |
| `POST` | `/fees` | Create a fee record for a student. |
| `GET` / `PUT` | `/fees/{feeRecord}` | Read/update a fee record without reducing it below paid amounts. |
| `GET` | `/fees/{feeRecord}/payments` | Read one fee record's payment history. |
| `POST` | `/fees/{feeRecord}/payments` | Record a manual payment. |
| `GET` | `/payments` | Paginated payment history. |

Payments require positive amounts, a date, and one of `cash`, `upi`,
`bank_transfer`, or `other`. The backend prevents overpayment using a database
transaction and keeps payment rows append-only. Payment history supports
`search`, `payment_mode`, `date_from`, `date_to`, and `branch_id`. Payment
deletion and payment gateways are not provided.

## Attendance

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/attendance/students?branch_id=…&batch_id=…&date=…` | Get assigned students, existing marks, and daily summary. |
| `POST` | `/attendance` | Save/correct attendance for the assigned students. |
| `GET` | `/attendance` | Paginated history filtered by `branch_id`, `batch_id`, `student_id`, `date_from`, `date_to`, and `status`. |

Each submitted record contains a `student_id` and `present`/`absent` status.
Only students assigned to the selected batch can be marked. The unique
student/batch/date constraint prevents duplicate daily entries; subsequent
authorized saves update the existing mark.

## User administration and roles

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` / `POST` | `/users` | Super Admin only: list/create role accounts and link existing records. |
| `GET` / `PUT` / `DELETE` | `/users/{user}` | Super Admin only: read, update, or remove an account. |
| `POST` | `/users/{user}/reset-password` | Super Admin only: reset a user's password. |

The supported roles are `super_admin`, `admin`, `parent`, `student`, `coach`,
and `enquiry_executive`. Account creation links parents to existing students,
students to one existing student profile, and coaches to existing branches and
batches; it does not create duplicate parent or student records. Accounts
cannot change their own role, and the final Super Admin cannot be demoted,
deactivated, or deleted.

Admin / Principal users have branch-scoped access to academy resources and may
manage enquiries in their scope, including the unassigned queue. They cannot
use User Management. Enquiry Executives are limited to enquiries assigned to
their account and cannot use financial or User Management endpoints. Super
Admins can manage all users, branches, and enquiries.

## Role portals

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/portal/parent/dashboard` | Return only the authenticated parent's linked children and their read-only academy information. |
| `GET` | `/portal/parent/children/{student}` | Read one linked child; unrelated student IDs return not found. |
| `GET` | `/portal/student/dashboard` | Return the authenticated student's linked profile and read-only information. |
| `GET` | `/portal/coach/dashboard` | Return only the coach's assigned batches and batch students. |
| `GET` | `/portal/coach/attendance/students` | List students and current marks for an assigned batch. |
| `GET` / `POST` | `/portal/coach/attendance` | Read attendance history or mark attendance for assigned batches. |

`GET /me`, `PUT /me`, and `PUT /me/password` are available to all authenticated
roles. Portal users cannot edit official student, fee, payment, batch, or
attendance records through the parent or student portal endpoints.

## Enquiry CRM

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/crm/dashboard` | Return live scoped CRM totals, conversion rate, and follow-up buckets. |
| `GET` | `/crm/enquiries` | Search/filter and paginate enquiries visible to the current role. |
| `GET` | `/crm/enquiries/{enquiry}` | Read enquiry details, assignment, status history, and follow-ups. |
| `PATCH` | `/crm/enquiries/{enquiry}` | Update an authorized CRM status or next follow-up date. |
| `POST` | `/crm/enquiries/{enquiry}/follow-ups` | Append a follow-up record without overwriting earlier notes. |
| `GET` | `/crm/follow-ups?bucket=today\|upcoming\|overdue\|completed` | List scoped follow-up records. |
| `GET` | `/crm/executives?branch_id=…` | Super Admin/Admin: list active executives eligible for assignment. |
| `PATCH` | `/crm/enquiries/{enquiry}/assignment` | Super Admin/Admin: assign/reassign an executive and optionally set branch. |
| `POST` | `/crm/enquiries/{enquiry}/convert` | Convert once into a student record transactionally. |

CRM statuses are `new`, `contacted`, `follow_up_required`,
`follow_up_scheduled`, `interested`, `not_interested`, `converted`, and `closed`.
Executives can access only their assigned enquiries. Admins are limited to
assigned branches plus unassigned leads without a branch; Super Admins can view
all enquiries. Follow-up rows and status transitions are retained as history.
Conversion preserves the enquiry, links the new student, and rejects repeated
conversion.

The current frontend includes role dashboards, CRM enquiry list/details,
assignment, follow-up, and conversion actions. A separate reporting module,
notification/announcement infrastructure, and a conversation/call integration
are not present.
