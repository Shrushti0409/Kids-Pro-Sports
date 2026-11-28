<?php

namespace App\Policies;

use App\Models\User;

class UserPolicy
{
    public function before(User $actor, string $ability): ?bool
    {
        if (! $actor->is_active) {
            return false;
        }

        return $actor->role === 'super_admin' ? true : null;
    }

    public function viewAny(User $actor): bool
    {
        return false;
    }

    public function create(User $actor): bool
    {
        return false;
    }

    public function view(User $actor, User $target): bool
    {
        return false;
    }

    public function createSuperAdmin(User $actor, string $modelClass = User::class): bool
    {
        return false;
    }

    public function update(User $actor, User $target): bool
    {
        return false;
    }

    public function assignRole(User $actor, User $target, string $role): bool
    {
        return false;
    }

    public function delete(User $actor, User $target): bool
    {
        return false;
    }
}
