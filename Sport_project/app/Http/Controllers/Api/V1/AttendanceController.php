<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Api\V1\Concerns\ApiResponses;
use App\Http\Controllers\Api\V1\Concerns\AuthorizesBranchAccess;
use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\Batch;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AttendanceController extends Controller
{
    use ApiResponses;
    use AuthorizesBranchAccess;

    public function students(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'branch_id' => ['required', 'integer', 'exists:branches,id'],
            'batch_id' => ['required', 'integer', 'exists:batches,id'],
            'date' => ['required', 'date'],
        ]);

        $batch = Batch::query()
            ->with([
                'students' => fn ($query) => $query
                    ->with(['attendances' => fn ($attendance) => $attendance
                        ->where('batch_id', $filters['batch_id'])
                        ->whereDate('attendance_date', $filters['date'])])
                    ->orderBy('name'),
                'branch:id,name',
            ])
            ->withCount('students')
            ->whereKey($filters['batch_id'])
            ->where('branch_id', $filters['branch_id'])
            ->firstOrFail();
        $this->assertBatchAccess($request->user(), $batch);

        $counts = Attendance::query()
            ->where('batch_id', $batch->id)
            ->whereDate('attendance_date', $filters['date'])
            ->selectRaw("SUM(status = 'present') as present_count, SUM(status = 'absent') as absent_count")
            ->first();

        $present = (int) ($counts->present_count ?? 0);
        $absent = (int) ($counts->absent_count ?? 0);
        $marked = $present + $absent;

        return $this->success('Assigned students retrieved successfully.', [
            'batch' => $batch,
            'students' => $batch->students,
            'summary' => [
                'present' => $present,
                'absent' => $absent,
                'marked' => $marked,
                'attendance_percentage' => $batch->students_count === 0
                    ? 0
                    : round(($present / $batch->students_count) * 100, 1),
            ],
        ]);
    }

    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'branch_id' => ['nullable', 'integer', 'exists:branches,id'],
            'batch_id' => ['nullable', 'integer', 'exists:batches,id'],
            'student_id' => ['nullable', 'integer', 'exists:students,id'],
            'date_from' => ['nullable', 'date'],
            'date_to' => ['nullable', 'date', 'after_or_equal:date_from'],
            'status' => ['nullable', Rule::in(['present', 'absent'])],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $actor = $request->user();
        $branchIds = $this->branchIdsFor($actor);
        $attendances = Attendance::query()
            ->with(['student:id,name,branch_id', 'batch:id,name,branch_id'])
            ->when($branchIds !== null && $actor->role === 'admin', fn ($query) => $query
                ->whereHas('batch', fn ($batches) => $batches->whereIn('branch_id', $branchIds)))
            ->when($actor->role === 'coach', fn ($query) => $query
                ->whereIn('batch_id', $actor->coachedBatches()->pluck('batches.id')))
            ->when($filters['branch_id'] ?? null, fn ($query, $branchId) => $query
                ->whereHas('batch', fn ($query) => $query->where('branch_id', $branchId)))
            ->when($filters['batch_id'] ?? null, fn ($query, $batchId) => $query->where('batch_id', $batchId))
            ->when($filters['student_id'] ?? null, fn ($query, $studentId) => $query->where('student_id', $studentId))
            ->when($filters['date_from'] ?? null, fn ($query, $date) => $query->whereDate('attendance_date', '>=', $date))
            ->when($filters['date_to'] ?? null, fn ($query, $date) => $query->whereDate('attendance_date', '<=', $date))
            ->when($filters['status'] ?? null, fn ($query, $status) => $query->where('status', $status))
            ->latest('attendance_date')
            ->paginate($filters['per_page'] ?? 25)
            ->withQueryString();

        return $this->paginated('Attendance history retrieved successfully.', $attendances);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'branch_id' => ['required', 'integer', 'exists:branches,id'],
            'batch_id' => ['required', 'integer', 'exists:batches,id'],
            'attendance_date' => ['required', 'date'],
            'records' => ['required', 'array', 'min:1'],
            'records.*.student_id' => ['required', 'integer', 'distinct', 'exists:students,id'],
            'records.*.status' => ['required', Rule::in(['present', 'absent'])],
        ]);

        $actor = $request->user();
        $saved = DB::transaction(function () use ($data, $actor) {
            $batch = Batch::query()
                ->lockForUpdate()
                ->whereKey($data['batch_id'])
                ->where('branch_id', $data['branch_id'])
                ->firstOrFail();
            $this->assertBatchAccess($actor, $batch);
            $assignedIds = $batch->students()
                ->whereIn('students.id', collect($data['records'])->pluck('student_id'))
                ->pluck('students.id')
                ->map(fn ($id) => (int) $id)
                ->all();

            if (count($assignedIds) !== count($data['records'])) {
                throw ValidationException::withMessages([
                    'records' => ['Attendance can only be marked for students assigned to this batch.'],
                ]);
            }

            return collect($data['records'])->map(function (array $record) use ($batch, $data): Attendance {
                $attendance = Attendance::query()
                    ->where('student_id', $record['student_id'])
                    ->where('batch_id', $batch->id)
                    ->whereDate('attendance_date', $data['attendance_date'])
                    ->first();

                if (! $attendance) {
                    $attendance = new Attendance([
                        'student_id' => $record['student_id'],
                        'batch_id' => $batch->id,
                        'attendance_date' => $data['attendance_date'],
                    ]);
                }

                $attendance->status = $record['status'];
                $attendance->save();

                return $attendance;
            });
        });

        return $this->success('Attendance saved successfully.', [
            'saved_count' => $saved->count(),
            'records' => $saved->map(fn (Attendance $attendance) => $attendance->load([
                'student:id,name',
                'batch:id,name',
            ])),
        ]);
    }

    private function assertBatchAccess(User $actor, Batch $batch): void
    {
        if ($actor->role === 'super_admin') {
            return;
        }
        if ($actor->role === 'admin') {
            $this->authorizeBranch($actor, $batch->branch_id);
            return;
        }
        if ($actor->role === 'coach' && $actor->coachedBatches()->whereKey($batch->id)->exists()) {
            return;
        }

        abort(404);
    }
}
