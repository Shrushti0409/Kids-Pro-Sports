<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Api\V1\Concerns\ApiResponses;
use App\Http\Controllers\Api\V1\Concerns\AuthorizesBranchAccess;
use App\Http\Controllers\Controller;
use App\Models\Branch;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class BranchController extends Controller
{
    use ApiResponses;
    use AuthorizesBranchAccess;

    public function publicIndex(): JsonResponse
    {
        $branches = Branch::query()
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name', 'address', 'contact_number', 'email']);

        return $this->success('Active branches retrieved successfully.', $branches);
    }

    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'is_active' => ['nullable', 'boolean'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $branchIds = $this->branchIdsFor($request->user());
        $branches = Branch::query()
            ->when($branchIds !== null, fn ($query) => $query->whereIn('id', $branchIds))
            ->when($filters['search'] ?? null, fn ($query, $search) => $query
                ->where(fn ($query) => $query
                    ->where('name', 'like', "%{$search}%")
                    ->orWhere('address', 'like', "%{$search}%")
                    ->orWhere('contact_number', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")))
            ->when(array_key_exists('is_active', $filters), fn ($query) => $query
                ->where('is_active', $filters['is_active']))
            ->withCount(['students', 'batches'])
            ->orderBy('name')
            ->paginate($filters['per_page'] ?? 15)
            ->withQueryString();

        return $this->paginated('Branches retrieved successfully.', $branches);
    }

    public function store(Request $request): JsonResponse
    {
        abort_unless($request->user()->role === 'super_admin', 403);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255', 'unique:branches,name'],
            'address' => ['nullable', 'string', 'max:5000'],
            'contact_number' => ['nullable', 'string', 'max:32'],
            'email' => ['nullable', 'email', 'max:255'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        return $this->success('Branch created successfully.', Branch::create($data), 201);
    }

    public function show(Request $request, Branch $branch): JsonResponse
    {
        $this->authorizeBranch($request->user(), $branch->id);

        return $this->success('Branch retrieved successfully.', $branch);
    }

    public function update(Request $request, Branch $branch): JsonResponse
    {
        $this->authorizeBranch($request->user(), $branch->id);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255', Rule::unique('branches', 'name')->ignore($branch->id)],
            'address' => ['nullable', 'string', 'max:5000'],
            'contact_number' => ['nullable', 'string', 'max:32'],
            'email' => ['nullable', 'email', 'max:255'],
            'is_active' => ['required', 'boolean'],
        ]);

        $branch->update($data);

        return $this->success('Branch updated successfully.', $branch->fresh());
    }

    public function destroy(Request $request, Branch $branch): JsonResponse
    {
        abort_unless($request->user()->role === 'super_admin', 403);

        if ($branch->students()->exists() || $branch->batches()->exists()) {
            return $this->conflict('This branch has students or batches. Deactivate it instead.');
        }

        try {
            $branch->delete();
        } catch (QueryException $exception) {
            if ($exception->getCode() !== '23000') {
                throw $exception;
            }

            return $this->conflict('This branch is linked to academy records and cannot be deleted.');
        }

        return $this->success('Branch deleted successfully.');
    }
}
