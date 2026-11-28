<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Api\V1\Concerns\ApiResponses;
use App\Http\Controllers\Controller;
use App\Models\Sport;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class SportController extends Controller
{
    use ApiResponses;

    public function publicIndex(): JsonResponse
    {
        $sports = Sport::query()
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name', 'description']);

        return $this->success('Active sports retrieved successfully.', $sports);
    }

    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'is_active' => ['nullable', 'boolean'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $sports = Sport::query()
            ->withCount('courses')
            ->when($filters['search'] ?? null, fn ($query, $search) => $query
                ->where(fn ($query) => $query
                    ->where('name', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%")))
            ->when(array_key_exists('is_active', $filters), fn ($query) => $query
                ->where('is_active', $filters['is_active']))
            ->orderBy('name')
            ->paginate($filters['per_page'] ?? 15)
            ->withQueryString();

        return $this->paginated('Sports retrieved successfully.', $sports);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255', 'unique:sports,name'],
            'description' => ['nullable', 'string', 'max:5000'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        return $this->success('Sport created successfully.', Sport::create($data), 201);
    }

    public function show(Sport $sport): JsonResponse
    {
        return $this->success('Sport retrieved successfully.', $sport);
    }

    public function update(Request $request, Sport $sport): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255', Rule::unique('sports', 'name')->ignore($sport->id)],
            'description' => ['nullable', 'string', 'max:5000'],
            'is_active' => ['required', 'boolean'],
        ]);

        $sport->update($data);

        return $this->success('Sport updated successfully.', $sport->fresh());
    }

    public function destroy(Sport $sport): JsonResponse
    {
        if ($sport->courses()->exists() || $sport->batches()->exists()) {
            return $this->conflict('This sport is used by courses or batches. Deactivate it instead.');
        }

        try {
            $sport->delete();
        } catch (QueryException $exception) {
            if ($exception->getCode() !== '23000') {
                throw $exception;
            }

            return $this->conflict('This sport is linked to academy records and cannot be deleted.');
        }

        return $this->success('Sport deleted successfully.');
    }
}
