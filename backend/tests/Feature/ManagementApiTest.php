<?php

namespace Tests\Feature;

use App\Models\Attendance;
use App\Models\Batch;
use App\Models\Branch;
use App\Models\Course;
use App\Models\Enquiry;
use App\Models\FeeRecord;
use App\Models\Sport;
use App\Models\Student;
use App\Models\User;
use Illuminate\Contracts\Cache\Lock;
use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Tests\TestCase;

class ManagementApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_initial_setup_creates_hashed_accounts_and_locks_afterward(): void
    {
        $branch = Branch::create(['name' => 'Initial setup branch']);
        $superPassword = $this->strongPassword();
        $adminPassword = $this->strongPassword();
        $payload = [
            'super_admin' => [
                'name' => 'Initial Super Admin',
                'email' => 'first-super@example.test',
                'password' => $superPassword,
                'password_confirmation' => $superPassword,
            ],
            'admins' => [[
                'name' => 'Initial Admin',
                'email' => 'first-admin@example.test',
                'password' => $adminPassword,
                'password_confirmation' => $adminPassword,
            ]],
        ];

        $this->getJson('/api/v1/setup/status')
            ->assertOk()
            ->assertJsonPath('data.available', true);

        $this->postJson('/api/v1/setup/initial', $payload)
            ->assertCreated()
            ->assertJsonMissing(['password' => $superPassword]);

        $this->assertDatabaseCount('users', 2);
        $admin = User::query()->where('email', 'first-admin@example.test')->firstOrFail();
        $this->assertDatabaseHas('user_branches', [
            'user_id' => $admin->id,
            'branch_id' => $branch->id,
        ]);
        $this->assertTrue(Hash::check(
            $superPassword,
            User::query()->where('email', 'first-super@example.test')->value('password')
        ));
        $this->assertTrue(Hash::check(
            $adminPassword,
            User::query()->where('email', 'first-admin@example.test')->value('password')
        ));

        $this->getJson('/api/v1/setup/status')
            ->assertOk()
            ->assertJsonPath('data.available', false);
        $this->postJson('/api/v1/setup/initial', $payload)
            ->assertConflict();
    }

    public function test_initial_setup_rejects_duplicate_account_emails_without_partial_creation(): void
    {
        $password = $this->strongPassword();
        $this->postJson('/api/v1/setup/initial', [
            'super_admin' => [
                'name' => 'Initial Super Admin',
                'email' => 'same@example.test',
                'password' => $password,
                'password_confirmation' => $password,
            ],
            'admins' => [[
                'name' => 'Initial Admin',
                'email' => 'SAME@example.test',
                'password' => $password,
                'password_confirmation' => $password,
            ]],
        ])->assertUnprocessable();

        $this->assertDatabaseCount('users', 0);
    }

    public function test_initial_setup_rolls_back_accounts_and_preserves_database_error_if_lock_release_fails(): void
    {
        $this->withoutExceptionHandling();
        $branch = Branch::create(['name' => 'Initial setup branch']);
        $superPassword = $this->strongPassword();
        $adminPassword = $this->strongPassword();
        $lock = \Mockery::mock(Lock::class);
        $lock->shouldReceive('get')->once()->andReturn(true);
        $lock->shouldReceive('release')->once()->andThrow(new \RuntimeException('Injected lock release failure.'));
        Cache::shouldReceive('lock')
            ->once()
            ->with('kids-pro-sports-initial-setup', 30)
            ->andReturn($lock);
        $this->failAfterQuery('insert', 'user_branches');
        $transactionLevel = DB::transactionLevel();

        $this->assertInjectedFailure(fn () => $this->postJson('/api/v1/setup/initial', [
            'super_admin' => [
                'name' => 'Initial Super Admin',
                'email' => 'rollback-super@example.test',
                'password' => $superPassword,
                'password_confirmation' => $superPassword,
            ],
            'admins' => [[
                'name' => 'Initial Admin',
                'email' => 'rollback-admin@example.test',
                'password' => $adminPassword,
                'password_confirmation' => $adminPassword,
            ]],
        ]));

        $this->assertSame($transactionLevel, DB::transactionLevel());
        $this->assertDatabaseMissing('users', ['email' => 'rollback-super@example.test']);
        $this->assertDatabaseMissing('users', ['email' => 'rollback-admin@example.test']);
        $this->assertDatabaseMissing('user_branches', ['branch_id' => $branch->id]);
    }

    public function test_sports_are_searchable_and_duplicate_names_are_rejected(): void
    {
        $this->actingAs($this->user('super_admin'));
        Sport::create(['name' => 'Junior Tennis', 'description' => 'Court training']);

        $this->getJson('/api/v1/sports?search=Tennis&per_page=1')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath('data.items.0.name', 'Junior Tennis');

        $this->postJson('/api/v1/sports', ['name' => 'Junior Tennis'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['name']);
    }

    public function test_batches_reject_incompatible_duplicate_and_over_capacity_assignments(): void
    {
        $this->actingAs($this->user('super_admin'));
        [$branch, $sport, $course, $batch] = $this->academyRecords(1);
        $student = $this->student($branch, $sport);

        $this->postJson("/api/v1/batches/{$batch->id}/students", [
            'student_ids' => [$student->id],
        ])->assertOk();

        $this->postJson("/api/v1/batches/{$batch->id}/students", [
            'student_ids' => [$student->id],
        ])->assertUnprocessable();

        $secondStudent = $this->student($branch, $sport);
        $this->postJson("/api/v1/batches/{$batch->id}/students", [
            'student_ids' => [$secondStudent->id],
        ])->assertUnprocessable();

        $otherBranch = Branch::create(['name' => 'Other branch']);
        $incompatibleStudent = $this->student($otherBranch, $sport);
        $this->postJson("/api/v1/batches/{$batch->id}/students", [
            'student_ids' => [$incompatibleStudent->id],
        ])->assertUnprocessable();

        $this->putJson("/api/v1/students/{$student->id}", [
            'name' => $student->name,
            'branch_id' => $otherBranch->id,
            'sport_id' => $sport->id,
            'admission_date' => $student->admission_date->toDateString(),
            'status' => 'active',
        ])->assertConflict();

        $this->assertDatabaseCount('batch_students', 1);
    }

    public function test_enquiry_conversion_creates_one_linked_student_only(): void
    {
        $this->actingAs($this->user('super_admin'));
        [$branch, $sport] = $this->academyRecords();
        $enquiry = Enquiry::create([
            'student_name' => 'Prospective Student',
            'parent_name' => 'Parent Name',
            'contact_number' => '555-0100',
            'email' => 'prospective@example.test',
            'sport_id' => $sport->id,
            'branch_id' => $branch->id,
            'enquiry_date' => now()->toDateString(),
            'status' => 'new',
        ]);

        $this->postJson("/api/v1/enquiries/{$enquiry->id}/convert")
            ->assertCreated()
            ->assertJsonPath('data.name', 'Prospective Student')
            ->assertJsonPath('data.email', 'prospective@example.test');

        $this->postJson("/api/v1/enquiries/{$enquiry->id}/convert")
            ->assertUnprocessable();

        $this->assertDatabaseCount('students', 1);
        $this->assertDatabaseHas('enquiries', [
            'id' => $enquiry->id,
            'status' => 'converted',
            'converted_student_id' => Student::query()->value('id'),
        ]);
    }

    public function test_enquiry_status_and_history_updates_roll_back_together_on_history_failure(): void
    {
        $this->withoutExceptionHandling();
        $actor = $this->user('super_admin');
        $this->actingAs($actor);
        [$branch] = $this->academyRecords();
        $enquiry = Enquiry::create([
            'student_name' => 'Prospective Student',
            'parent_name' => 'Parent Name',
            'contact_number' => '555-0100',
            'branch_id' => $branch->id,
            'enquiry_date' => now()->toDateString(),
            'status' => 'new',
        ]);
        $this->failAfterQuery('insert', 'enquiry_status_histories');
        $transactionLevel = DB::transactionLevel();

        $this->assertInjectedFailure(fn () => $this->putJson("/api/v1/enquiries/{$enquiry->id}", [
            'student_name' => $enquiry->student_name,
            'parent_name' => $enquiry->parent_name,
            'contact_number' => $enquiry->contact_number,
            'branch_id' => $branch->id,
            'enquiry_date' => $enquiry->enquiry_date->toDateString(),
            'status' => 'contacted',
        ]));

        $this->assertSame($transactionLevel, DB::transactionLevel());
        $this->assertDatabaseHas('enquiries', ['id' => $enquiry->id, 'status' => 'new']);
        $this->assertDatabaseCount('enquiry_status_histories', 0);

        $this->assertInjectedFailure(fn () => $this->patchJson("/api/v1/crm/enquiries/{$enquiry->id}", [
            'status' => 'interested',
        ]));

        $this->assertSame($transactionLevel, DB::transactionLevel());
        $this->assertDatabaseHas('enquiries', ['id' => $enquiry->id, 'status' => 'new']);
        $this->assertDatabaseCount('enquiry_status_histories', 0);
    }

    public function test_enquiry_conversion_rolls_back_student_and_link_when_history_creation_fails(): void
    {
        $this->withoutExceptionHandling();
        $this->actingAs($this->user('super_admin'));
        [$branch, $sport] = $this->academyRecords();
        $enquiry = Enquiry::create([
            'student_name' => 'Prospective Student',
            'parent_name' => 'Parent Name',
            'contact_number' => '555-0100',
            'sport_id' => $sport->id,
            'branch_id' => $branch->id,
            'enquiry_date' => now()->toDateString(),
            'status' => 'new',
        ]);
        $this->failAfterQuery('insert', 'enquiry_status_histories');
        $transactionLevel = DB::transactionLevel();

        $this->assertInjectedFailure(fn () => $this->postJson("/api/v1/enquiries/{$enquiry->id}/convert"));

        $this->assertSame($transactionLevel, DB::transactionLevel());
        $this->assertDatabaseCount('students', 0);
        $this->assertDatabaseHas('enquiries', [
            'id' => $enquiry->id,
            'status' => 'new',
            'converted_student_id' => null,
        ]);
        $this->assertDatabaseCount('enquiry_status_histories', 0);
    }

    public function test_follow_up_and_enquiry_changes_roll_back_when_status_history_fails(): void
    {
        $this->withoutExceptionHandling();
        $this->actingAs($this->user('super_admin'));
        [$branch] = $this->academyRecords();
        $enquiry = Enquiry::create([
            'student_name' => 'Prospective Student',
            'parent_name' => 'Parent Name',
            'contact_number' => '555-0100',
            'branch_id' => $branch->id,
            'enquiry_date' => now()->toDateString(),
            'status' => 'new',
        ]);
        $this->failAfterQuery('insert', 'enquiry_status_histories');
        $transactionLevel = DB::transactionLevel();

        $this->assertInjectedFailure(fn () => $this->postJson("/api/v1/crm/enquiries/{$enquiry->id}/follow-ups", [
            'follow_up_at' => now()->toDateTimeString(),
            'next_follow_up_at' => now()->addDay()->toDateTimeString(),
            'notes' => 'Discussed the training schedule.',
        ]));

        $this->assertSame($transactionLevel, DB::transactionLevel());
        $this->assertDatabaseCount('enquiry_follow_ups', 0);
        $this->assertDatabaseCount('enquiry_status_histories', 0);
        $this->assertDatabaseHas('enquiries', [
            'id' => $enquiry->id,
            'status' => 'new',
            'next_follow_up_at' => null,
        ]);
    }

    public function test_payment_and_fee_balance_roll_back_together_when_fee_update_fails(): void
    {
        $this->withoutExceptionHandling();
        $this->actingAs($this->user('super_admin'));
        [$branch, $sport] = $this->academyRecords();
        $student = $this->student($branch, $sport);
        $fee = FeeRecord::create([
            'student_id' => $student->id,
            'total_fee' => 100,
            'amount_paid' => 0,
        ]);
        $this->failAfterQuery('update', 'fee_records');
        $transactionLevel = DB::transactionLevel();

        $this->assertInjectedFailure(fn () => $this->postJson("/api/v1/fees/{$fee->id}/payments", [
            'amount' => 40,
            'payment_date' => now()->toDateString(),
            'payment_mode' => 'cash',
        ]));

        $this->assertSame($transactionLevel, DB::transactionLevel());
        $this->assertDatabaseCount('payments', 0);
        $this->assertDatabaseHas('fee_records', [
            'id' => $fee->id,
            'amount_paid' => '0.00',
        ]);
    }

    public function test_batch_student_assignment_rolls_back_when_pivot_insert_fails(): void
    {
        $this->withoutExceptionHandling();
        $this->actingAs($this->user('super_admin'));
        [$branch, $sport, $course, $batch] = $this->academyRecords();
        $student = $this->student($branch, $sport);
        $this->failAfterQuery('insert', 'batch_students');
        $transactionLevel = DB::transactionLevel();

        $this->assertInjectedFailure(fn () => $this->postJson("/api/v1/batches/{$batch->id}/students", [
            'student_ids' => [$student->id],
        ]));

        $this->assertSame($transactionLevel, DB::transactionLevel());
        $this->assertDatabaseCount('batch_students', 0);
    }

    public function test_bulk_attendance_rolls_back_prior_marks_when_a_later_mark_fails(): void
    {
        $this->withoutExceptionHandling();
        $this->actingAs($this->user('super_admin'));
        [$branch, $sport, $course, $batch] = $this->academyRecords();
        $firstStudent = $this->student($branch, $sport);
        $secondStudent = $this->student($branch, $sport);
        $batch->students()->attach([$firstStudent->id, $secondStudent->id]);
        $this->failAfterQuery('insert', 'attendances');
        $transactionLevel = DB::transactionLevel();

        $this->assertInjectedFailure(fn () => $this->postJson('/api/v1/attendance', [
            'branch_id' => $branch->id,
            'batch_id' => $batch->id,
            'attendance_date' => now()->toDateString(),
            'records' => [
                ['student_id' => $firstStudent->id, 'status' => 'present'],
                ['student_id' => $secondStudent->id, 'status' => 'absent'],
            ],
        ]));

        $this->assertSame($transactionLevel, DB::transactionLevel());
        $this->assertDatabaseCount('attendances', 0);
    }

    public function test_coach_account_and_branch_batch_assignments_roll_back_together(): void
    {
        $this->withoutExceptionHandling();
        $this->actingAs($this->user('super_admin'));
        [$branch, $sport, $course, $batch] = $this->academyRecords();
        $password = $this->strongPassword();
        $this->failAfterQuery('insert', 'batch_coaches');
        $transactionLevel = DB::transactionLevel();

        $this->assertInjectedFailure(fn () => $this->postJson('/api/v1/users', [
            'name' => 'Coach Account',
            'email' => 'coach@example.test',
            'password' => $password,
            'password_confirmation' => $password,
            'role' => 'coach',
            'branch_ids' => [$branch->id],
            'batch_ids' => [$batch->id],
        ]));

        $this->assertSame($transactionLevel, DB::transactionLevel());
        $this->assertDatabaseMissing('users', ['email' => 'coach@example.test']);
        $this->assertDatabaseCount('user_branches', 0);
        $this->assertDatabaseCount('batch_coaches', 0);
    }

    public function test_parent_account_and_student_link_roll_back_together(): void
    {
        $this->withoutExceptionHandling();
        $this->actingAs($this->user('super_admin'));
        [$branch, $sport] = $this->academyRecords();
        $student = $this->student($branch, $sport);
        $password = $this->strongPassword();
        $this->failAfterQuery('insert', 'parent_students');
        $transactionLevel = DB::transactionLevel();

        $this->assertInjectedFailure(fn () => $this->postJson('/api/v1/users', [
            'name' => 'Parent Account',
            'email' => 'parent@example.test',
            'password' => $password,
            'password_confirmation' => $password,
            'role' => 'parent',
            'student_ids' => [$student->id],
        ]));

        $this->assertSame($transactionLevel, DB::transactionLevel());
        $this->assertDatabaseMissing('users', ['email' => 'parent@example.test']);
        $this->assertDatabaseCount('parent_students', 0);
    }

    public function test_fee_payments_are_limited_to_the_outstanding_balance(): void
    {
        $this->actingAs($this->user('super_admin'));
        [$branch, $sport] = $this->academyRecords();
        $student = $this->student($branch, $sport);
        $fee = FeeRecord::create([
            'student_id' => $student->id,
            'total_fee' => 100,
            'amount_paid' => 0,
        ]);
        $payment = [
            'payment_date' => now()->toDateString(),
            'payment_mode' => 'cash',
        ];

        $this->postJson("/api/v1/fees/{$fee->id}/payments", [
            ...$payment,
            'amount' => 40,
        ])->assertCreated();

        $this->postJson("/api/v1/fees/{$fee->id}/payments", [
            ...$payment,
            'amount' => 61,
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['amount']);

        $this->assertDatabaseCount('payments', 1);
        $this->assertDatabaseHas('fee_records', [
            'id' => $fee->id,
            'amount_paid' => '40.00',
        ]);
    }

    public function test_attendance_updates_a_saved_mark_and_rejects_unassigned_students(): void
    {
        $this->actingAs($this->user('super_admin'));
        [$branch, $sport, $course, $batch] = $this->academyRecords(4);
        $assigned = $this->student($branch, $sport);
        $unassigned = $this->student($branch, $sport);
        $batch->students()->attach($assigned->id);
        $date = now()->toDateString();
        $payload = [
            'branch_id' => $branch->id,
            'batch_id' => $batch->id,
            'attendance_date' => $date,
            'records' => [['student_id' => $assigned->id, 'status' => 'present']],
        ];

        $this->postJson('/api/v1/attendance', $payload)->assertOk();
        $payload['records'][0]['status'] = 'absent';
        $this->postJson('/api/v1/attendance', $payload)->assertOk();

        $this->assertDatabaseCount('attendances', 1);
        $this->assertSame('absent', Attendance::query()->firstOrFail()->status);

        $payload['records'][0]['student_id'] = $unassigned->id;
        $this->postJson('/api/v1/attendance', $payload)
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['records']);
    }

    public function test_admin_cannot_manage_super_admin_and_last_super_admin_is_protected(): void
    {
        $admin = $this->user('admin');
        $superAdmin = $this->user('super_admin');

        $this->actingAs($admin);
        $this->getJson("/api/v1/users/{$superAdmin->id}")->assertForbidden();
        $password = $this->strongPassword();
        $this->postJson('/api/v1/users', [
            'name' => 'Attempted Super Admin',
            'email' => 'attempted-super@example.test',
            'password' => $password,
            'password_confirmation' => $password,
            'role' => 'super_admin',
        ])->assertForbidden();
        $this->putJson("/api/v1/users/{$superAdmin->id}", [
            'name' => $superAdmin->name,
            'email' => $superAdmin->email,
            'role' => 'admin',
            'is_active' => true,
        ])->assertForbidden();

        $this->actingAs($superAdmin);
        $this->putJson("/api/v1/users/{$superAdmin->id}", [
            'name' => $superAdmin->name,
            'email' => $superAdmin->email,
            'role' => 'admin',
            'is_active' => true,
        ])->assertConflict();
        $this->putJson("/api/v1/users/{$superAdmin->id}", [
            'name' => $superAdmin->name,
            'email' => $superAdmin->email,
            'role' => 'super_admin',
            'is_active' => false,
        ])->assertConflict();
        $this->deleteJson("/api/v1/users/{$superAdmin->id}")->assertConflict();
    }

    public function test_admin_api_access_is_limited_to_assigned_branches_and_unassigned_crm_queue(): void
    {
        $admin = $this->user('admin');
        $allowedBranch = Branch::create(['name' => 'Allowed branch']);
        $otherBranch = Branch::create(['name' => 'Other branch']);
        $admin->branches()->attach($allowedBranch->id);

        $allowedEnquiry = Enquiry::create([
            'student_name' => 'Allowed student',
            'parent_name' => 'Allowed parent',
            'contact_number' => '555-0101',
            'branch_id' => $allowedBranch->id,
            'enquiry_date' => now()->toDateString(),
            'status' => 'new',
            'source' => 'manual',
        ]);
        $unassignedEnquiry = Enquiry::create([
            'student_name' => 'Unassigned student',
            'parent_name' => 'Unassigned parent',
            'contact_number' => '555-0102',
            'enquiry_date' => now()->toDateString(),
            'status' => 'new',
            'source' => 'website',
        ]);
        Enquiry::create([
            'student_name' => 'Other branch student',
            'parent_name' => 'Other branch parent',
            'contact_number' => '555-0103',
            'branch_id' => $otherBranch->id,
            'enquiry_date' => now()->toDateString(),
            'status' => 'new',
            'source' => 'manual',
        ]);

        $this->actingAs($admin);
        $this->getJson('/api/v1/branches')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath('data.items.0.id', $allowedBranch->id);
        $this->getJson('/api/v1/crm/enquiries')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 2)
            ->assertJsonFragment(['id' => $unassignedEnquiry->id])
            ->assertJsonMissing(['id' => Enquiry::query()->where('branch_id', $otherBranch->id)->value('id')]);
        $this->getJson("/api/v1/crm/enquiries/".Enquiry::query()->where('branch_id', $otherBranch->id)->value('id'))
            ->assertNotFound();
        $this->getJson('/api/v1/users')->assertForbidden();
    }

    private function academyRecords(int $capacity = 10): array
    {
        $branch = Branch::create(['name' => 'Academy branch']);
        $sport = Sport::create(['name' => 'Academy sport']);
        $course = Course::create([
            'sport_id' => $sport->id,
            'name' => 'Academy course',
            'duration' => '8 weeks',
            'fees' => 100,
        ]);
        $batch = Batch::create([
            'name' => 'Academy batch',
            'sport_id' => $sport->id,
            'course_id' => $course->id,
            'branch_id' => $branch->id,
            'maximum_students' => $capacity,
        ]);

        return [$branch, $sport, $course, $batch];
    }

    private function student(Branch $branch, Sport $sport): Student
    {
        return Student::create([
            'name' => 'Academy student',
            'sport_id' => $sport->id,
            'branch_id' => $branch->id,
            'admission_date' => now()->toDateString(),
            'status' => 'active',
        ]);
    }

    private function user(string $role): User
    {
        return User::factory()->create([
            'role' => $role,
            'is_active' => true,
        ]);
    }

    private function strongPassword(): string
    {
        return 'Aca'.Str::random(10).'9!';
    }

    private function failAfterQuery(string $operation, string $table): void
    {
        DB::listen(function (QueryExecuted $query) use ($operation, $table): void {
            $sql = strtolower($query->sql);
            if (str_starts_with($sql, $operation.' ') && str_contains($sql, $table)) {
                throw new \RuntimeException('Injected database failure.');
            }
        });
    }

    private function assertInjectedFailure(callable $operation): void
    {
        try {
            $operation();
            $this->fail('The injected database failure was not raised.');
        } catch (\RuntimeException $exception) {
            $this->assertSame('Injected database failure.', $exception->getMessage());
        }
    }
}
