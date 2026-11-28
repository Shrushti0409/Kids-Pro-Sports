<?php

namespace Tests\Feature;

// use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ExampleTest extends TestCase
{
    /**
     * A basic test example.
     */
    public function test_the_application_returns_a_successful_response(): void
    {
        $response = $this->get('/');

        $response->assertOk()->assertSee('<div id="root"></div>', false);
    }

    public function test_react_routes_are_served_by_the_laravel_entry_page(): void
    {
        $this->get('/dashboard')
            ->assertOk()
            ->assertSee('<div id="root"></div>', false);
    }

    public function test_unknown_api_routes_are_not_served_as_the_react_app(): void
    {
        $this->get('/api/not-a-real-endpoint')
            ->assertNotFound()
            ->assertDontSee('<div id="root"></div>', false);
    }
}
