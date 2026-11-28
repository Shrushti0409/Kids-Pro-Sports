# Database Design

## Database target

- Database: `kids_pro_sports_academy`
- Server: MySQL 8.0.46 at `127.0.0.1:3307`
- Character set/collation: `utf8mb4` / `utf8mb4_unicode_ci`

The database was created after the connection was verified, and its migrations
have been applied. No database named `kids_pro_sports` was created.

## Tables

### `users`

Laravel authentication fields: `id`, `name`, unique `email`, nullable
`email_verified_at`, hashed `password`, `remember_token`, and timestamps.
Application fields: `role` (string, initially `admin`) and `is_active` (boolean,
default true). Role remains a string so future role names do not require a
database enum change.

### `branches`

`id`, unique `name`, nullable `address`, `contact_number`, and `email`,
`is_active` (boolean, default true), timestamps.

### `sports`

`id`, unique `name`, nullable `description`, `is_active` (boolean, default
true), timestamps.

### `students`

`id`, `name`, nullable `date_of_birth`, `gender`, `contact_number`,
`parent_name`, `parent_contact`, `email`, and `address`; nullable `sport_id`;
required `branch_id`; `admission_date`; `status` (string, default `active`);
timestamps. `email` was added with a nullable additive migration to preserve
existing student rows.

### `enquiries`

`id`, `student_name`, `parent_name`, `contact_number`, nullable `email`,
nullable `sport_id` and `branch_id`, required `enquiry_date`,
`status` (string, default `new`), nullable `notes`, timestamps.
`converted_student_id` is a nullable unique foreign key added by an additive
migration; it links a converted enquiry to its student and prevents duplicate
conversion references.

### `courses`

`id`, required `sport_id`, `name`, `duration` (string, preserving the entered
unit/label), `fees` (decimal 10,2), nullable `description`,
`is_active` (boolean, default true), timestamps. Course names are unique within
a sport.

### `batches`

`id`, `name`, required `sport_id`, `course_id`, and `branch_id`, nullable
`coach_name`, nullable `start_time` and `end_time`, required unsigned
`maximum_students`, `is_active` (boolean, default true), timestamps.

### `batch_students`

`id`, `batch_id`, `student_id`, timestamps, and a unique constraint on
`(batch_id, student_id)` to prevent duplicate assignments.

### `fee_records`

`id`, `student_id`, `total_fee` and `amount_paid` (decimal 10,2),
`amount_paid` defaulting to zero, nullable `description` and `due_date`,
timestamps. The API derives paid totals from payment rows and returns
`max(0, total_fee - paid_total)` as the balance. `amount_paid` is maintained as
a summary value in the payment transaction; the payment history is retained as
the source for audit and recomputation.

### `payments`

`id`, `fee_record_id`, `amount` (decimal 10,2), `payment_date`,
`payment_mode` (string, validated by the backend against the requested modes),
nullable `transaction_reference` and `remarks`, timestamps.

### `attendances`

`id`, `student_id`, `batch_id`, `attendance_date`, `status` (present/absent),
timestamps. A unique constraint on `(student_id, batch_id, attendance_date)`
prevents duplicate daily attendance.

### Laravel framework tables

The existing Laravel migrations also provide password-reset tokens, sessions,
cache, and queue tables required by the current framework environment settings.
They are framework support tables, not academy modules. Laravel's
`migrations` table records applied migrations.

## Relationships and delete behavior

- A student belongs to one branch and may reference one sport.
- An enquiry may reference a sport and/or branch.
- A course belongs to one sport.
- A batch belongs to one branch, sport, and course.
- Students and batches have a many-to-many relationship through `batch_students`.
- A student has many fee records; a fee record has many payments.
- A converted enquiry links to its student; API deletion rules preserve the
  conversion and related student history.
- A student and batch each have many attendance records.
- Foreign keys restrict deletion of referenced business records; deleting a
  batch or student cascades only to its batch-assignment pivot row.
- No extra course enrollment, coach account, or parent account relationship is
  introduced. Batch coach remains a name field in this release.
- The current schema does not associate users with branches; Admin / Principal
  access is academy-wide.

## Deliberately flexible fields

The request does not prescribe a unit for course duration or a closed set of
enquiry/student statuses. These are stored as strings rather than imposing
unrequested business rules. Gender is also a nullable string. Payment modes
will be limited by backend validation to Cash, UPI, Bank Transfer, and Other.
