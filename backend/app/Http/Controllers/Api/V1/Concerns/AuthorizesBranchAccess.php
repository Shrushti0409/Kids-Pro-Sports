<?php

namespace App\Http\Controllers\Api\V1\Concerns;

use App\Models\User;

trait AuthorizesBranchAccess
{
    protected function branchIdsFor(User $actor): ?array
    {
        return $actor->role === 'super_admin' ? null : $actor->assignedBranchIds();
    }

    protected function authorizeBranch(User $actor, ?int $branchId): void
    {
        if ($actor->role === 'super_admin') {
            return;
        }

        if ($actor->role !== 'admin'
            || $branchId === null
            || ! in_array((int) $branchId, $actor->assignedBranchIds(), true)) {
            abort(404);
        }
    }
}
