<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Api\V1\Concerns\ApiResponses;
use App\Http\Controllers\Controller;
use App\Models\Batch;
use App\Models\Student;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;

class UserController extends Controller
{
    use ApiResponses;

    public function index(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', User::class);

        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'role' => ['nullable', Rule::in(User::ROLES)],
            'is_active' => ['nullable', 'boolean'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $users = User::query()
            ->when($request->user()->role === 'admin', fn (Builder $query) => $this->scopeUsersToAdmin($query, $request->user()))
            ->when($filters['search'] ?? null, fn ($query, $search) => $query
                ->where(fn ($query) => $query
                    ->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('mobile_number', 'like', "%{$search}%")))
            ->when($filters['role'] ?? null, fn ($query, $role) => $query->where('role', $role))
            ->when(array_key_exists('is_active', $filters), fn ($query) => $query->where('is_active', $filters['is_active']))
            ->orderBy('name')
            ->paginate($filters['per_page'] ?? 15)
            ->withQueryString();

        $users->getCollection()->each(function (User $user): void {
            foreach ($this->userData($user) as $key => $value) {
                $user->setAttribute($key, $value);
            }
        });

        return $this->paginated('Users retrieved successfully.', $users);
    }

    public function store(Request $request): JsonResponse
    {
        Gate::authorize('create', User::class);
        $data = $this->validatedUserData($request, null, true);

        if ($data['role'] === 'super_admin') {
            Gate::authorize('createSuperAdmin', User::class);
        }

        $this->authorizeAssignments($request->user(), $data);
        $user = DB::transaction(function () use ($data): User {
            $assignments = $this->assignmentData($data);
            $user = User::create($this->accountData($data, true));
            $this->syncAssignments($user, $data['role'], $assignments);

            return $user;
        });

        return $this->success('User created successfully.', $this->userData($user), 201);
    }

    public function show(Request $request, User $user): JsonResponse
    {
        Gate::authorize('view', $user);
        $this->ensureUserInScope($request->user(), $user);

        return $this->success('User retrieved successfully.', $this->userData($user));
    }

    public function update(Request $request, User $user): JsonResponse
    {
        Gate::authorize('update', $user);
        $this->ensureUserInScope($request->user(), $user);

        if ($user->role === 'super_admin'
            && $request->input('role') !== 'super_admin'
            && User::query()->where('role', 'super_admin')->count() <= 1) {
            return $this->conflict('The last Super Admin account cannot be changed to another role.');
        }

        $data = $this->validatedUserData($request, $user, false);

        if ((int) $request->user()->id === (int) $user->id) {
            if ($data['role'] !== $user->role) {
                return $this->conflict('You cannot change your own role.');
            }
            if ($data['role'] === 'super_admin' && $data['is_active'] === false) {
                return $this->conflict('You cannot deactivate your own account.');
            }
        }

        if ($user->role === 'super_admin'
            && $data['role'] !== 'super_admin'
            && User::query()->where('role', 'super_admin')->count() <= 1) {
            return $this->conflict('The last Super Admin account cannot be changed to another role.');
        }

        if ($user->role === 'super_admin'
            && $user->is_active
            && ! $data['is_active']
            && User::query()->where('role', 'super_admin')->where('is_active', true)->count() <= 1) {
            return $this->conflict('The last active Super Admin account cannot be deactivated.');
        }

        if ($data['role'] !== $user->role) {
            Gate::authorize('assignRole', [$user, $data['role']]);
        }

        $this->authorizeAssignments($request->user(), $data);
        DB::transaction(function () use ($user, $data): void {
            $assignments = $this->assignmentData($data);
            $user->update($this->accountData($data, false));
            $this->syncAssignments($user, $data['role'], $assignments);
        });

        return $this->success('User updated successfully.', $this->userData($user->fresh()));
    }

    public function resetPassword(Request $request, User $user): JsonResponse
    {
        Gate::authorize('update', $user);
        $this->ensureUserInScope($request->user(), $user);
        $data = $request->validate([
            'password' => ['required', 'confirmed', Password::min(12)->mixedCase()->numbers()->symbols()],
        ]);
        $user->update(['password' => $data['password']]);

        return $this->success('User password reset successfully.');
    }

    public function destroy(Request $request, User $user): JsonResponse
    {
        Gate::authorize('delete', $user);
        $this->ensureUserInScope($request->user(), $user);

        if ((int) $request->user()->id === (int) $user->id) {
            return $this->conflict('You cannot delete your own account.');
        }

        if ($user->role === 'super_admin'
            && User::query()->where('role', 'super_admin')->count() <= 1) {
            return $this->conflict('The last Super Admin account cannot be deleted.');
        }

        $user->delete();

        return $this->success('User deleted successfully.');
    }

    private function validatedUserData(Request $request, ?User $user, bool $creating): array
    {
        $studentExists = Rule::exists('students', 'id')->where(
            fn ($query) => $query->whereNull('user_id')->orWhere('user_id', $user?->id ?? 0)
        );

        return $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user?->id)],
            'mobile_number' => ['nullable', 'string', 'max:32'],
            'password' => [$creating ? 'required' : 'sometimes', 'confirmed', Password::min(12)->mixedCase()->numbers()->symbols()],
            'role' => ['required', Rule::in(User::ROLES)],
            'is_active' => [$creating ? 'sometimes' : 'required', 'boolean'],
            'branch_ids' => ['required_if:role,admin,coach,enquiry_executive', 'prohibited_unless:role,admin,coach,enquiry_executive', 'array', 'min:1', 'max:50'],
            'branch_ids.*' => ['required', 'integer', 'distinct', 'exists:branches,id'],
            'student_ids' => ['required_if:role,parent', 'prohibited_unless:role,parent', 'array', 'min:1', 'max:50'],
            'student_ids.*' => ['required', 'integer', 'distinct', 'exists:students,id'],
            'student_id' => ['required_if:role,student', 'prohibited_unless:role,student', 'integer', $studentExists],
            'batch_ids' => ['required_if:role,coach', 'prohibited_unless:role,coach', 'array', 'min:1', 'max:50'],
            'batch_ids.*' => ['required', 'integer', 'distinct', 'exists:batches,id'],
        ]);
    }

    private function accountData(array $data, bool $creating): array
    {
        $account = [
            'name' => $data['name'],
            'email' => $data['email'],
            'mobile_number' => $data['mobile_number'] ?? null,
            'role' => $data['role'],
        ];
        if (array_key_exists('is_active', $data)) {
            $account['is_active'] = $data['is_active'];
        } elseif ($creating) {
            $account['is_active'] = true;
        }
        if (! empty($data['password'])) {
            $account['password'] = $data['password'];
        }

        return $account;
    }

    private function assignmentData(array $data): array
    {
        return [
            'branch_ids' => $data['branch_ids'] ?? [],
            'student_ids' => $data['student_ids'] ?? [],
            'student_id' => $data['student_id'] ?? null,
            'batch_ids' => $data['batch_ids'] ?? [],
        ];
    }

    private function syncAssignments(User $user, string $role, array $assignments): void
    {
        $user->branches()->sync(in_array($role, ['admin', 'coach', 'enquiry_executive'], true)
            ? $assignments['branch_ids']
            : []);
        $user->children()->sync($role === 'parent' ? $assignments['student_ids'] : []);
        $user->coachedBatches()->sync($role === 'coach' ? $assignments['batch_ids'] : []);

        $linkedStudent = Student::query()->where('user_id', $user->id)->lockForUpdate()->first();
        if ($linkedStudent && ($role !== 'student' || (int) $linkedStudent->id !== (int) $assignments['student_id'])) {
            $linkedStudent->update(['user_id' => null]);
        }

        if ($role === 'student') {
            $student = Student::query()->lockForUpdate()->findOrFail($assignments['student_id']);
            if ($student->user_id && (int) $student->user_id !== (int) $user->id) {
                throw ValidationException::withMessages([
                    'student_id' => ['This student is already linked to another login account.'],
                ]);
            }
            $student->update(['user_id' => $user->id]);
        }
    }

    private function authorizeAssignments(User $actor, array $data): void
    {
        if ($actor->role === 'super_admin') {
            return;
        }

        $allowedBranchIds = $actor->assignedBranchIds();
        $branchIds = $data['branch_ids'] ?? [];
        if (array_diff($branchIds, $allowedBranchIds)) {
            throw ValidationException::withMessages([
                'branch_ids' => ['You may only assign branches within your authorized scope.'],
            ]);
        }

        $studentIds = $data['role'] === 'student'
            ? array_filter([$data['student_id'] ?? null])
            : ($data['student_ids'] ?? []);
        if ($studentIds && Student::query()->whereIn('id', $studentIds)->whereNotIn('branch_id', $allowedBranchIds)->exists()) {
            throw ValidationException::withMessages([
                'student_ids' => ['You may only link students within your authorized branches.'],
            ]);
        }

        $batchIds = $data['batch_ids'] ?? [];
        if ($batchIds && Batch::query()->whereIn('id', $batchIds)->whereNotIn('branch_id', $branchIds)->exists()) {
            throw ValidationException::withMessages([
                'batch_ids' => ['Coach batches must belong to one of the selected branches.'],
            ]);
        }
    }

    private function ensureUserInScope(User $actor, User $target): void
    {
        if ($actor->role === 'super_admin' || (int) $actor->id === (int) $target->id) {
            return;
        }

        $branchIds = $actor->assignedBranchIds();
        $inScope = $target->branches()->whereIn('branches.id', $branchIds)->exists()
            || $target->studentProfile()->whereIn('branch_id', $branchIds)->exists()
            || $target->children()->whereIn('branch_id', $branchIds)->exists()
            || $target->coachedBatches()->whereIn('branch_id', $branchIds)->exists();
        abort_unless($inScope, 404);
    }

    private function scopeUsersToAdmin(Builder $query, User $admin): Builder
    {
        $branchIds = $admin->assignedBranchIds();

        return $query->where(function (Builder $query) use ($admin, $branchIds): void {
            $query->whereKey($admin->id)
                ->orWhereHas('branches', fn (Builder $branches) => $branches->whereIn('branches.id', $branchIds))
                ->orWhereHas('studentProfile', fn (Builder $student) => $student->whereIn('branch_id', $branchIds))
                ->orWhereHas('children', fn (Builder $students) => $students->whereIn('branch_id', $branchIds))
                ->orWhereHas('coachedBatches', fn (Builder $batches) => $batches->whereIn('branch_id', $branchIds));
        });
    }

    private function userData(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'mobile_number' => $user->mobile_number,
            'role' => $user->role,
            'is_active' => $user->is_active,
            'branch_ids' => $user->branches()->pluck('branches.id')->map(fn ($id) => (int) $id)->all(),
            'student_ids' => $user->children()->pluck('students.id')->map(fn ($id) => (int) $id)->all(),
            'student_id' => $user->studentProfile()->value('id'),
            'batch_ids' => $user->coachedBatches()->pluck('batches.id')->map(fn ($id) => (int) $id)->all(),
            'created_at' => $user->created_at,
        ];
    }
}
