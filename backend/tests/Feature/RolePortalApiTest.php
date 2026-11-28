<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Enquiry;
use App\Models\Sport;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RolePortalApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_parent_portal_returns_only_linked_children(): void
    {
        $branch = Branch::create(['name' => 'North Branch']);
        $sport = Sport::create(['name' => 'Athletics']);
        $linkedStudent = $this->student($branch, $sport, 'Linked child');
        $otherStudent = $this->student($branch, $sport, 'Other child');
        $parent = User::factory()->create(['role' => 'parent', 'is_active' => true]);
        $parent->children()->attach($linkedStudent->id);

        $this->actingAs($parent)
            ->getJson('/api/v1/portal/parent/dashboard')
            ->assertOk()
            ->assertJsonPath('data.child_count', 1)
            ->assertJsonFragment(['name' => 'Linked child'])
            ->assertJsonMissing(['name' => 'Other child']);

        $this->getJson("/api/v1/portal/parent/children/{$otherStudent->id}")
            ->assertNotFound();
    }

    public function test_executives_can_access_all_website_enquiries_and_share_followup_history(): void
    {
        $branch = Branch::create(['name' => 'North Branch']);
        $executive = User::factory()->create(['role' => 'enquiry_executive', 'is_active' => true]);
        $otherExecutive = User::factory()->create(['role' => 'enquiry_executive', 'is_active' => true]);
        $assignedWebsite = $this->enquiry($branch, $otherExecutive, 'Assigned website student');
        $unassignedWebsite = $this->enquiry($branch, null, 'Unassigned website student');
        $otherManualEnquiry = Enquiry::create([
            'student_name' => 'Other manual student',
            'parent_name' => 'Other parent',
            'contact_number' => '555-0199',
            'branch_id' => $branch->id,
            'enquiry_date' => now()->toDateString(),
            'status' => 'new',
            'source' => 'manual',
            'assigned_user_id' => $otherExecutive->id,
        ]);

        $this->actingAs($executive)
            ->getJson('/api/v1/crm/enquiries')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 2)
            ->assertJsonFragment(['student_name' => 'Assigned website student'])
            ->assertJsonFragment(['student_name' => 'Unassigned website student'])
            ->assertJsonMissing(['student_name' => 'Other manual student']);

        $this->getJson("/api/v1/crm/enquiries/{$unassignedWebsite->id}")
            ->assertOk()
            ->assertJsonPath('data.id', $unassignedWebsite->id);
        $this->getJson("/api/v1/crm/enquiries/{$otherManualEnquiry->id}")
            ->assertNotFound();

        $this->postJson("/api/v1/crm/enquiries/{$unassignedWebsite->id}/follow-ups", [
            'follow_up_at' => now()->addDay()->toDateTimeString(),
            'status' => 'scheduled',
            'notes' => 'Parent requested a call tomorrow.',
            'result' => 'Call scheduled',
            'next_follow_up_at' => now()->addDay()->toDateTimeString(),
        ])
            ->assertCreated()
            ->assertJsonPath('data.status', 'scheduled');

        $this->actingAs($otherExecutive)
            ->getJson('/api/v1/crm/follow-ups?bucket=upcoming')
            ->assertOk()
            ->assertJsonPath('data.items.0.enquiry.id', $unassignedWebsite->id);

        $this->assertDatabaseHas('enquiry_follow_ups', [
            'enquiry_id' => $unassignedWebsite->id,
            'executive_id' => $executive->id,
            'notes' => 'Parent requested a call tomorrow.',
        ]);
        $this->assertDatabaseHas('enquiries', [
            'id' => $unassignedWebsite->id,
            'status' => 'follow_up_scheduled',
        ]);
    }

    public function test_all_executives_and_super_admin_see_the_same_website_enquiries(): void
    {
        $branch = Branch::create(['name' => 'North Branch']);
        $firstExecutive = User::factory()->create(['role' => 'enquiry_executive', 'is_active' => true]);
        $secondExecutive = User::factory()->create(['role' => 'enquiry_executive', 'is_active' => true]);
        $firstWebsiteEnquiry = $this->submitWebsiteEnquiry($branch, 'Website lead one');
        $secondWebsiteEnquiry = $this->submitWebsiteEnquiry($branch, 'Website lead two');
        $firstManualEnquiry = $this->manualEnquiry($branch, $firstExecutive, 'First executive manual lead');
        $secondManualEnquiry = $this->manualEnquiry($branch, $secondExecutive, 'Second executive manual lead');

        $this->actingAs($firstExecutive)
            ->patchJson("/api/v1/crm/enquiries/{$firstWebsiteEnquiry->id}", ['status' => 'contacted'])
            ->assertOk()
            ->assertJsonPath('data.status', 'contacted');

        $this->actingAs($firstExecutive)
            ->getJson('/api/v1/crm/dashboard')
            ->assertOk()
            ->assertJsonPath('data.statistics.total', 3)
            ->assertJsonPath('data.statistics.assigned', 1)
            ->assertJsonPath('data.statistics.unassigned', 2)
            ->assertJsonCount(3, 'data.enquiries.items')
            ->assertJsonFragment(['student_name' => 'Website lead one'])
            ->assertJsonFragment(['student_name' => 'Website lead two'])
            ->assertJsonFragment(['student_name' => 'First executive manual lead'])
            ->assertJsonMissing(['student_name' => 'Second executive manual lead']);
        $this->getJson('/api/v1/crm/enquiries')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 3)
            ->assertJsonFragment(['student_name' => 'Website lead one'])
            ->assertJsonFragment(['student_name' => 'Website lead two'])
            ->assertJsonFragment(['student_name' => 'First executive manual lead'])
            ->assertJsonMissing(['student_name' => 'Second executive manual lead']);

        $this->actingAs($secondExecutive)
            ->getJson("/api/v1/crm/enquiries/{$firstWebsiteEnquiry->id}")
            ->assertOk()
            ->assertJsonPath('data.status', 'contacted');

        $this->actingAs($secondExecutive)
            ->getJson('/api/v1/crm/dashboard')
            ->assertOk()
            ->assertJsonPath('data.statistics.total', 3)
            ->assertJsonPath('data.statistics.assigned', 1)
            ->assertJsonPath('data.statistics.unassigned', 2)
            ->assertJsonCount(3, 'data.enquiries.items')
            ->assertJsonFragment(['student_name' => 'Website lead one'])
            ->assertJsonFragment(['student_name' => 'Website lead two'])
            ->assertJsonFragment(['student_name' => 'Second executive manual lead'])
            ->assertJsonMissing(['student_name' => 'First executive manual lead']);
        $this->getJson('/api/v1/crm/enquiries')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 3)
            ->assertJsonFragment(['student_name' => 'Website lead one'])
            ->assertJsonFragment(['student_name' => 'Website lead two'])
            ->assertJsonFragment(['student_name' => 'Second executive manual lead'])
            ->assertJsonMissing(['student_name' => 'First executive manual lead']);

        $superAdmin = User::factory()->create(['role' => 'super_admin', 'is_active' => true]);
        $this->actingAs($superAdmin)
            ->getJson('/api/v1/crm/dashboard')
            ->assertOk()
            ->assertJsonPath('data.statistics.total', 4)
            ->assertJsonCount(4, 'data.enquiries.items')
            ->assertJsonFragment(['student_name' => 'Website lead one'])
            ->assertJsonFragment(['student_name' => 'Website lead two']);

        $this->actingAs($superAdmin)
            ->getJson('/api/v1/crm/enquiries')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 4)
            ->assertJsonFragment(['student_name' => 'Website lead one'])
            ->assertJsonFragment(['student_name' => 'Website lead two'])
            ->assertJsonFragment(['student_name' => 'First executive manual lead'])
            ->assertJsonFragment(['student_name' => 'Second executive manual lead']);

        $this->assertDatabaseCount('enquiries', 4);
        $this->assertDatabaseHas('enquiries', [
            'id' => $firstWebsiteEnquiry->id,
            'source' => 'website',
            'assigned_user_id' => null,
        ]);
    }

    private function student(Branch $branch, Sport $sport, string $name): Student
    {
        return Student::create([
            'name' => $name,
            'sport_id' => $sport->id,
            'branch_id' => $branch->id,
            'admission_date' => now()->toDateString(),
            'status' => 'active',
        ]);
    }

    private function enquiry(Branch $branch, ?User $executive, string $studentName): Enquiry
    {
        return Enquiry::create([
            'student_name' => $studentName,
            'parent_name' => 'Parent '.$studentName,
            'contact_number' => '555-0101',
            'branch_id' => $branch->id,
            'enquiry_date' => now()->toDateString(),
            'status' => 'new',
            'source' => 'website',
            'assigned_user_id' => $executive?->id,
        ]);
    }

    private function submitWebsiteEnquiry(Branch $branch, string $studentName): Enquiry
    {
        $response = $this->postJson('/api/v1/public/enquiries', [
            'parent_name' => 'Parent '.$studentName,
            'contact_number' => '555-0123',
            'student_name' => $studentName,
            'branch_id' => $branch->id,
            'enquiry_date' => now()->toDateString(),
        ]);
        $response->assertCreated();

        return Enquiry::query()->findOrFail($response->json('data.id'));
    }

    private function manualEnquiry(Branch $branch, User $executive, string $studentName): Enquiry
    {
        return Enquiry::create([
            'student_name' => $studentName,
            'parent_name' => 'Parent '.$studentName,
            'contact_number' => '555-0456',
            'branch_id' => $branch->id,
            'enquiry_date' => now()->toDateString(),
            'status' => 'new',
            'source' => 'manual',
            'assigned_user_id' => $executive->id,
        ]);
    }
}
