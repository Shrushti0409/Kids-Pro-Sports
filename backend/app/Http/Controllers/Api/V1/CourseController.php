<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Api\V1\Concerns\ApiResponses;
use App\Http\Controllers\Controller;
use App\Models\Course;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CourseController extends Controller
{
    use ApiResponses;

    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'sport_id' => ['nullable', 'integer', 'exists:sports,id'],
            'is_active' => ['nullable', 'boolean'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $courses = Course::query()
            ->with('sport:id,name')
            ->withCount('batches')
            ->when($filters['search'] ?? null, fn ($query, $search) => $query
                ->where(fn ($query) => $query
                    ->where('name', 'like', "%{$search}%")
                    ->orWhere('duration', 'like', "%{$search}%")))
            ->when($filters['sport_id'] ?? null, fn ($query, $sportId) => $query->where('sport_id', $sportId))
            ->when(array_key_exists('is_active', $filters), fn ($query) => $query
                ->where('is_active', $filters['is_active']))
            ->orderBy('name')
            ->paginate($filters['per_page'] ?? 15)
            ->withQueryString();

        return $this->paginated('Courses retrieved successfully.', $courses);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'sport_id' => ['required', 'integer', 'exists:sports,id'],
            'name' => ['required', 'string', 'max:255'],
            'duration' => ['required', 'string', 'max:100'],
            'fees' => ['required', 'numeric', 'min:0', 'max:99999999.99'],
            'description' => ['nullable', 'string', 'max:5000'],
            'is_active' => ['sometimes', 'boolean'],
        ]);
        $this->ensureUniqueName($data['sport_id'], $data['name']);

        return $this->success('Course created successfully.', Course::create($data)->load('sport:id,name'), 201);
    }

    public function show(Course $course): JsonResponse
    {
        return $this->success('Course retrieved successfully.', $course->load('sport:id,name'));
    }

    public function update(Request $request, Course $course): JsonResponse
    {
        $data = $request->validate([
            'sport_id' => ['required', 'integer', 'exists:sports,id'],
            'name' => ['required', 'string', 'max:255'],
            'duration' => ['required', 'string', 'max:100'],
            'fees' => ['required', 'numeric', 'min:0', 'max:99999999.99'],
            'description' => ['nullable', 'string', 'max:5000'],
            'is_active' => ['required', 'boolean'],
        ]);

        if ($course->batches()->exists() && (int) $data['sport_id'] !== (int) $course->sport_id) {
            return $this->conflict('A course used by existing batches cannot be moved to another sport.');
        }

        $this->ensureUniqueName($data['sport_id'], $data['name'], $course->id);

        $course->update($data);

        return $this->success('Course updated successfully.', $course->fresh()->load('sport:id,name'));
    }

    public function destroy(Course $course): JsonResponse
    {
        if ($course->batches()->exists()) {
            return $this->conflict('This course has batches. Deactivate it instead.');
        }

        try {
            $course->delete();
        } catch (QueryException $exception) {
            if ($exception->getCode() !== '23000') {
                throw $exception;
            }

            return $this->conflict('This course is linked to academy records and cannot be deleted.');
        }

        return $this->success('Course deleted successfully.');
    }

    private function ensureUniqueName(int $sportId, string $name, ?int $ignoreId = null): void
    {
        $exists = Course::query()
            ->where('sport_id', $sportId)
            ->where('name', $name)
            ->when($ignoreId, fn ($query) => $query->where('id', '!=', $ignoreId))
            ->exists();

        if ($exists) {
            throw \Illuminate\Validation\ValidationException::withMessages([
                'name' => ['A course with this name already exists for the selected sport.'],
            ]);
        }
    }
}
