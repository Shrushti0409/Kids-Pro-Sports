<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Api\V1\Concerns\ApiResponses;
use App\Http\Controllers\Controller;
use App\Models\Branch;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Illuminate\Validation\Rules\Password;

class SetupController extends Controller
{
    use ApiResponses;

    public function status(): JsonResponse
    {
        return $this->success('Initial setup status retrieved.', [
            'available' => ! User::query()->where('role', 'super_admin')->exists(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $lock = Cache::lock('kids-pro-sports-initial-setup', 30);

        if (! $lock->get()) {
            return $this->conflict('Initial setup is already in progress. Try again shortly.');
        }

        try {
            if (User::query()->where('role', 'super_admin')->exists()) {
                return $this->conflict('Initial setup is locked because a Super Admin already exists.');
            }

            $data = $request->validate([
                'super_admin.name' => ['required', 'string', 'max:255'],
                'super_admin.email' => ['required', 'email', 'max:255', 'unique:users,email'],
                'super_admin.password' => ['required', 'confirmed', Password::min(12)->mixedCase()->numbers()->symbols()],
                'admins' => ['sometimes', 'array', 'max:20'],
                'admins.*.name' => ['required', 'string', 'max:255'],
                'admins.*.email' => ['required', 'email', 'max:255', 'distinct:ignore_case', 'unique:users,email'],
                'admins.*.password' => ['required', 'confirmed', Password::min(12)->mixedCase()->numbers()->symbols()],
            ]);

            $emails = array_map('strtolower', array_merge(
                [$data['super_admin']['email']],
                array_column($data['admins'] ?? [], 'email')
            ));
            if (count($emails) !== count(array_unique($emails))) {
                throw ValidationException::withMessages([
                    'admins' => ['Each initial account must use a different email address.'],
                ]);
            }

            $created = DB::transaction(function () use ($data): array {
                $superAdmin = User::create([
                    'name' => $data['super_admin']['name'],
                    'email' => $data['super_admin']['email'],
                    'password' => $data['super_admin']['password'],
                    'role' => 'super_admin',
                    'is_active' => true,
                ]);
                $users = [$this->userData($superAdmin)];
                $branchIds = Branch::query()->pluck('id')->all();

                foreach ($data['admins'] ?? [] as $admin) {
                    $account = User::create([
                        'name' => $admin['name'],
                        'email' => $admin['email'],
                        'password' => $admin['password'],
                        'role' => 'admin',
                        'is_active' => true,
                    ]);
                    $account->branches()->sync($branchIds);
                    $users[] = $this->userData($account);
                }

                return $users;
            });

            return $this->success('Initial accounts created successfully. Sign in to continue.', [
                'users' => $created,
            ], 201);
        } finally {
            try {
                $lock->release();
            } catch (\Throwable $cleanupException) {
                report($cleanupException);
            }
        }
    }

    private function userData(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role,
            'is_active' => $user->is_active,
        ];
    }
}
