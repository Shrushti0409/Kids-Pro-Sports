<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use InvalidArgumentException;

class SuperAdminSeeder extends Seeder
{
    public function run(): void
    {
        $name = trim((string) env('SUPER_ADMIN_NAME'));
        $email = trim((string) env('SUPER_ADMIN_EMAIL'));
        $password = (string) env('SUPER_ADMIN_PASSWORD');

        if ($name === '' || ! filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 12) {
            throw new InvalidArgumentException(
                'Set SUPER_ADMIN_NAME, SUPER_ADMIN_EMAIL, and a SUPER_ADMIN_PASSWORD of at least 12 characters in the current shell.'
            );
        }

        if (User::where('email', $email)->exists()) {
            throw new InvalidArgumentException(
                'An account already uses SUPER_ADMIN_EMAIL. Choose a new address; the existing account was not changed.'
            );
        }

        User::create([
            'name' => $name,
            'email' => $email,
            'password' => $password,
            'role' => 'super_admin',
            'is_active' => true,
        ]);
    }
}
