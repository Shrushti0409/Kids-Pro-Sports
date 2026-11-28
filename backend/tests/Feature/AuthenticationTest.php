<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Gate;
use Tests\TestCase;

class AuthenticationTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_log_in_view_profile_and_log_out(): void
    {
        $user = User::factory()->create([
            'name' => 'Academy Admin',
            'email' => 'admin@example.com',
            'password' => 'test-password-123',
            'role' => 'admin',
        ]);
        $headers = ['Origin' => 'http://localhost:5173'];

        $this->withHeaders($headers)
            ->postJson('/api/v1/login', [
                'email' => 'admin@example.com',
                'password' => 'test-password-123',
            ])
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.user.id', $user->id)
            ->assertJsonPath('data.user.role', 'admin')
            ->assertJsonMissingPath('data.user.password');

        $this->assertAuthenticatedAs($user, 'web');

        $this->withHeaders($headers)
            ->getJson('/api/v1/me')
            ->assertOk()
            ->assertJsonPath('data.user.email', 'admin@example.com');

        $this->withHeaders($headers)
            ->postJson('/api/v1/logout')
            ->assertOk()
            ->assertJsonPath('success', true);

        $this->assertGuest('web');
    }

    public function test_invalid_or_inactive_accounts_cannot_log_in(): void
    {
        User::factory()->create([
            'email' => 'inactive@example.com',
            'password' => 'test-password-123',
            'is_active' => false,
        ]);

        $this->withHeader('Origin', 'http://localhost:5173')
            ->postJson('/api/v1/login', [
                'email' => 'inactive@example.com',
                'password' => 'test-password-123',
            ])
            ->assertUnauthorized()
            ->assertJsonPath('success', false);

        $this->withHeader('Origin', 'http://localhost:5173')
            ->postJson('/api/v1/login', [
                'email' => 'missing@example.com',
                'password' => 'wrong-password',
            ])
            ->assertUnauthorized()
            ->assertJsonPath('message', 'The provided credentials are invalid.');
    }

    public function test_login_validation_uses_the_api_error_shape(): void
    {
        $this->withHeader('Origin', 'http://localhost:5173')
            ->postJson('/api/v1/login', [])
            ->assertUnprocessable()
            ->assertJsonPath('success', false)
            ->assertJsonPath('message', 'The submitted data is invalid.')
            ->assertJsonStructure(['errors' => ['email', 'password']]);
    }

    public function test_profile_requires_authentication_and_is_available_to_portal_roles(): void
    {
        $this->getJson('/api/v1/me')
            ->assertUnauthorized()
            ->assertJsonPath('success', false);

        $coach = User::factory()->create(['role' => 'coach']);

        $this->actingAs($coach)
            ->getJson('/api/v1/me')
            ->assertOk()
            ->assertJsonPath('data.user.role', 'coach');
    }

    public function test_admin_cannot_create_or_modify_super_admin_accounts(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'is_active' => true]);
        $superAdmin = User::factory()->create(['role' => 'super_admin', 'is_active' => true]);

        $this->assertSame('admin', $admin->role);
        $this->assertTrue($admin->is_active);
        $this->assertFalse(Gate::forUser($admin)->allows('viewAny', User::class));
        $this->assertFalse(Gate::forUser($admin)->allows('create', User::class));
        $this->assertFalse(Gate::forUser($admin)->allows('createSuperAdmin', User::class));
        $this->assertFalse(Gate::forUser($admin)->allows('update', $superAdmin));
        $this->assertFalse(
            Gate::forUser($admin)->allows('assignRole', [$admin, 'super_admin'])
        );
        $this->assertTrue(Gate::forUser($superAdmin)->allows('update', $superAdmin));
    }

    public function test_cors_preflight_allows_only_the_configured_frontend_origin(): void
    {
        $allowed = $this->call('OPTIONS', '/api/v1/login', [], [], [], [
            'HTTP_ORIGIN' => 'http://localhost:5173',
            'HTTP_ACCESS_CONTROL_REQUEST_METHOD' => 'POST',
            'HTTP_ACCESS_CONTROL_REQUEST_HEADERS' => 'content-type,x-xsrf-token',
        ]);

        $allowed->assertNoContent()
            ->assertHeader('access-control-allow-origin', 'http://localhost:5173')
            ->assertHeader('access-control-allow-credentials', 'true');

        $disallowed = $this->call('OPTIONS', '/api/v1/login', [], [], [], [
            'HTTP_ORIGIN' => 'http://example.invalid',
            'HTTP_ACCESS_CONTROL_REQUEST_METHOD' => 'POST',
        ]);

        $this->assertNotSame(
            'http://example.invalid',
            $disallowed->headers->get('access-control-allow-origin')
        );
    }
}
