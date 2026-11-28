<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Api\V1\Concerns\ApiResponses;
use App\Http\Controllers\Api\V1\Concerns\AuthorizesBranchAccess;
use App\Http\Controllers\Controller;
use App\Models\Batch;
use App\Models\Course;
use App\Models\Student;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class BatchController extends Controller
{
    use ApiResponses;
    use AuthorizesBranchAccess;

    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'branch_id' => ['nullable', 'integer', 'exists:branches,id'],
            'sport_id' => ['nullable', 'integer', 'exists:sports,id'],
            'course_id' => ['nullable', 'integer', 'exists:courses,id'],
            'is_active' => ['nullable', 'boolean'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $branchIds = $this->branchIdsFor($request->user());
        $batches = Batch::query()
            ->with(['branch:id,name', 'sport:id,name', 'course:id,name,fees'])
            ->withCount('students')
            ->when($branchIds !== null, fn ($query) => $query->whereIn('branch_id', $branchIds))
            ->when($filters['search'] ?? null, fn ($query, $search) => $query
                ->where(fn ($query) => $query
                    ->where('name', 'like', "%{$search}%")
                    ->orWhere('coach_name', 'like', "%{$search}%")))
            ->when($filters['branch_id'] ?? null, fn ($query, $id) => $query->where('branch_id', $id))
            ->when($filters['sport_id'] ?? null, fn ($query, $id) => $query->where('sport_id', $id))
            ->when($filters['course_id'] ?? null, fn ($query, $id) => $query->where('course_id', $id))
            ->when(array_key_exists('is_active', $filters), fn ($query) => $query
                ->where('is_active', $filters['is_active']))
            ->orderBy('name')
            ->paginate($filters['per_page'] ?? 15)
            ->withQueryString();

        $batches->getCollection()->each(fn (Batch $batch) => $batch->setAttribute(
            'available_seats',
            max(0, $batch->maximum_students - $batch->students_count)
        ));

        return $this->paginated('Batches retrieved successfully.', $batches);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate($this->rules());
        $this->authorizeBranch($request->user(), $data['branch_id']);
        $this->ensureCourseMatchesSport($data['course_id'], $data['sport_id']);
        $batch = Batch::create($data)->load(['branch:id,name', 'sport:id,name', 'course:id,name']);
        $batch->setAttribute('students_count', 0);
        $batch->setAttribute('available_seats', $batch->maximum_students);

        return $this->success('Batch created successfully.', $batch, 201);
    }

    public function show(Request $request, Batch $batch): JsonResponse
    {
        $this->authorizeBranch($request->user(), $batch->branch_id);
        $batch->load([
            'branch:id,name',
            'sport:id,name',
            'course:id,name,fees',
            'students.branch:id,name',
            'students.sport:id,name',
        ])->loadCount('students');
        $batch->setAttribute('available_seats', max(0, $batch->maximum_students - $batch->students_count));

        return $this->success('Batch retrieved successfully.', $batch);
    }

    public function update(Request $request, Batch $batch): JsonResponse
    {
        $data = $request->validate($this->rules());
        $this->authorizeBranch($request->user(), $batch->branch_id);
        $this->authorizeBranch($request->user(), $data['branch_id']);
        $this->ensureCourseMatchesSport($data['course_id'], $data['sport_id']);

        $updated = DB::transaction(function () use ($batch, $data, $request): bool {
            $lockedBatch = Batch::query()->lockForUpdate()->findOrFail($batch->id);
            $this->authorizeBranch($request->user(), $lockedBatch->branch_id);
            $this->authorizeBranch($request->user(), $data['branch_id']);

            if ($data['maximum_students'] < $lockedBatch->students()->count()) {
                return false;
            }

            $lockedBatch->update($data);

            return true;
        });

        if (! $updated) {
            throw ValidationException::withMessages([
                'maximum_students' => ['Capacity cannot be lower than the current assigned student count.'],
            ]);
        }

        $batch->refresh()->load(['branch:id,name', 'sport:id,name', 'course:id,name'])->loadCount('students');
        $batch->setAttribute('available_seats', max(0, $batch->maximum_students - $batch->students_count));

        return $this->success('Batch updated successfully.', $batch);
    }

    public function destroy(Request $request, Batch $batch): JsonResponse
    {
        $this->authorizeBranch($request->user(), $batch->branch_id);

        if ($batch->students()->exists() || $batch->attendances()->exists()) {
            return $this->conflict('This batch has students or attendance history. Remove assignments and preserve the batch instead.');
        }

        try {
            $batch->delete();
        } catch (QueryException $exception) {
            if ($exception->getCode() !== '23000') {
                throw $exception;
            }

            return $this->conflict('This batch is linked to academy records and cannot be deleted.');
        }

        return $this->success('Batch deleted successfully.');
    }

    public function students(Request $request, Batch $batch): JsonResponse
    {
        $this->authorizeBranch($request->user(), $batch->branch_id);

        $batch->load(['students.branch:id,name', 'students.sport:id,name'])->loadCount('students');
        $batch->setAttribute('available_seats', max(0, $batch->maximum_students - $batch->students_count));

        return $this->success('Assigned students retrieved successfully.', [
            'batch' => $batch,
            'students' => $batch->students,
        ]);
    }

    public function assignStudents(Request $request, Batch $batch): JsonResponse
    {
        $this->authorizeBranch($request->user(), $batch->branch_id);
        $data = $request->validate([
            'student_ids' => ['required', 'array', 'min:1'],
            'student_ids.*' => ['required', 'integer', 'distinct', 'exists:students,id'],
        ]);

        DB::transaction(function () use ($batch, $data, $request): void {
            $lockedBatch = Batch::query()->lockForUpdate()->findOrFail($batch->id);
            $this->authorizeBranch($request->user(), $lockedBatch->branch_id);
            $students = Student::query()
                ->whereIn('id', $data['student_ids'])
                ->orderBy('id')
                ->lockForUpdate()
                ->get();
            if ($students->count() !== count($data['student_ids'])) {
                throw ValidationException::withMessages([
                    'student_ids' => ['One or more selected students are no longer available.'],
                ]);
            }
            $incompatible = $students->first(fn (Student $student) => $student->status !== 'active'
                || (int) $student->branch_id !== (int) $lockedBatch->branch_id
                || (int) $student->sport_id !== (int) $lockedBatch->sport_id);

            if ($incompatible) {
                throw ValidationException::withMessages([
                    'student_ids' => ['Only active students in this batch’s branch and sport can be assigned.'],
                ]);
            }

            $alreadyAssigned = $lockedBatch->students()
                ->whereIn('students.id', $data['student_ids'])
                ->exists();
            if ($alreadyAssigned) {
                throw ValidationException::withMessages([
                    'student_ids' => ['One or more students are already assigned to this batch.'],
                ]);
            }

            $currentCount = $lockedBatch->students()->count();
            if ($currentCount + count($data['student_ids']) > $lockedBatch->maximum_students) {
                throw ValidationException::withMessages([
                    'student_ids' => ['The requested assignments exceed the available batch capacity.'],
                ]);
            }

            $lockedBatch->students()->attach($data['student_ids']);
        });

        return $this->success('Students assigned to the batch successfully.', $batch->fresh()->loadCount('students'));
    }

    public function removeStudent(Request $request, Batch $batch, Student $student): JsonResponse
    {
        $this->authorizeBranch($request->user(), $batch->branch_id);

        $removed = DB::transaction(function () use ($batch, $request, $student): bool {
            $lockedBatch = Batch::query()->lockForUpdate()->findOrFail($batch->id);
            $this->authorizeBranch($request->user(), $lockedBatch->branch_id);
            if (! $lockedBatch->students()->whereKey($student->id)->exists()) {
                return false;
            }

            $lockedBatch->students()->detach($student->id);

            return true;
        });

        if (! $removed) {
            return $this->conflict('This student is not assigned to the selected batch.');
        }

        return $this->success('Student removed from the batch successfully.');
    }

    private function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'sport_id' => ['required', 'integer', 'exists:sports,id'],
            'course_id' => ['required', 'integer', 'exists:courses,id'],
            'branch_id' => ['required', 'integer', 'exists:branches,id'],
            'coach_name' => ['nullable', 'string', 'max:255'],
            'start_time' => ['nullable', 'required_with:end_time', 'date_format:H:i'],
            'end_time' => ['nullable', 'required_with:start_time', 'date_format:H:i', 'after:start_time'],
            'maximum_students' => ['required', 'integer', 'min:1', 'max:65535'],
            'is_active' => ['required', 'boolean'],
        ];
    }

    private function ensureCourseMatchesSport(int $courseId, int $sportId): void
    {
        if (! Course::query()->whereKey($courseId)->where('sport_id', $sportId)->exists()) {
            throw ValidationException::withMessages([
                'course_id' => ['The selected course does not belong to the selected sport.'],
            ]);
        }
    }
}
