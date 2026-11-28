<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Enquiry;
use App\Models\Sport;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PublicAcademyApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_catalogs_only_return_active_sports_and_branches(): void
    {
        $activeSport = Sport::create(['name' => 'Junior Athletics']);
        Sport::create(['name' => 'Inactive Sport', 'is_active' => false]);
        $activeBranch = Branch::create([
            'name' => 'North Branch',
            'address' => '12 Academy Road',
            'contact_number' => '555-0182',
        ]);
        Branch::create(['name' => 'Inactive Branch', 'is_active' => false]);

        $this->getJson('/api/v1/public/sports')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $activeSport->id)
            ->assertJsonPath('data.0.name', 'Junior Athletics');

        $this->getJson('/api/v1/public/branches')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $activeBranch->id)
            ->assertJsonPath('data.0.contact_number', '555-0182');
    }

    public function test_public_enquiry_is_saved_with_new_status_and_active_catalog_selections(): void
    {
        $sport = Sport::create(['name' => 'Junior Athletics']);
        $branch = Branch::create(['name' => 'North Branch']);
        $payload = [
            'parent_name' => 'Avery Parent',
            'contact_number' => '555-0101',
            'email' => 'avery@example.test',
            'student_name' => 'Jordan',
            'sport_id' => $sport->id,
            'branch_id' => $branch->id,
            'enquiry_date' => '2026-11-28',
            'notes' => 'Please share more information.',
            'status' => 'converted',
        ];

        $this->postJson('/api/v1/public/enquiries', $payload)
            ->assertCreated()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.status', 'new')
            ->assertJsonPath('data.sport_id', $sport->id)
            ->assertJsonPath('data.branch_id', $branch->id);

        $this->assertDatabaseCount('enquiries', 1);
        $this->assertDatabaseHas('enquiries', [
            'student_name' => 'Jordan',
            'parent_name' => 'Avery Parent',
            'status' => 'new',
        ]);
    }

    public function test_public_website_enquiry_is_visible_in_authorized_admin_crm_queue(): void
    {
        $branch = Branch::create(['name' => 'North Branch']);
        $admin = User::factory()->create(['role' => 'admin', 'is_active' => true]);
        $admin->branches()->attach($branch->id);

        $this->postJson('/api/v1/public/enquiries', [
            'parent_name' => 'Avery Parent',
            'contact_number' => '555-0101',
            'student_name' => 'Jordan',
            'branch_id' => $branch->id,
            'enquiry_date' => now()->toDateString(),
        ])->assertCreated();

        $this->actingAs($admin)
            ->getJson('/api/v1/crm/enquiries?unassigned=1')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath('data.items.0.student_name', 'Jordan')
            ->assertJsonPath('data.items.0.source', 'website')
            ->assertJsonPath('data.items.0.status', 'new');
    }

    public function test_public_enquiry_requires_parent_student_and_contact_details(): void
    {
        $this->postJson('/api/v1/public/enquiries', [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'parent_name',
                'contact_number',
                'student_name',
                'enquiry_date',
            ]);

        $this->assertDatabaseCount('enquiries', 0);
    }

    public function test_public_enquiry_rejects_inactive_sports_and_branches(): void
    {
        $sport = Sport::create(['name' => 'Inactive Sport', 'is_active' => false]);
        $branch = Branch::create(['name' => 'Inactive Branch', 'is_active' => false]);

        $this->postJson('/api/v1/public/enquiries', [
            'parent_name' => 'Avery Parent',
            'contact_number' => '555-0101',
            'student_name' => 'Jordan',
            'sport_id' => $sport->id,
            'branch_id' => $branch->id,
            'enquiry_date' => '2026-11-28',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['sport_id', 'branch_id']);

        $this->assertDatabaseCount('enquiries', 0);
    }
}
