<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Api\V1\Concerns\ApiResponses;
use App\Http\Controllers\Api\V1\Concerns\AuthorizesBranchAccess;
use App\Http\Controllers\Controller;
use App\Models\Student;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class StudentController extends Controller
{
    use ApiResponses;
    use AuthorizesBranchAccess;

    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'branch_id' => ['nullable', 'integer', 'exists:branches,id'],
            'sport_id' => ['nullable', 'integer', 'exists:sports,id'],
            'status' => ['nullable', Rule::in(['active', 'inactive', 'graduated'])],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $branchIds = $this->branchIdsFor($request->user());
        $students = Student::query()
            ->with(['branch:id,name', 'sport:id,name'])
            ->withCount('batches')
            ->when($branchIds !== null, fn ($query) => $query->whereIn('branch_id', $branchIds))
            ->when($filters['search'] ?? null, fn ($query, $search) => $query
                ->where(fn ($query) => $query
                    ->where('name', 'like', "%{$search}%")
                    ->orWhere('parent_name', 'like', "%{$search}%")
                    ->orWhere('contact_number', 'like', "%{$search}%")
                    ->orWhere('parent_contact', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")))
            ->when($filters['branch_id'] ?? null, fn ($query, $branchId) => $query->where('branch_id', $branchId))
            ->when($filters['sport_id'] ?? null, fn ($query, $sportId) => $query->where('sport_id', $sportId))
            ->when($filters['status'] ?? null, fn ($query, $status) => $query->where('status', $status))
            ->latest()
            ->paginate($filters['per_page'] ?? 15)
            ->withQueryString();

        return $this->paginated('Students retrieved successfully.', $students);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate($this->rules());
        $this->authorizeBranch($request->user(), $data['branch_id']);
        $student = Student::create($data);
        $student->load(['branch:id,name', 'sport:id,name']);

        return $this->success('Student created successfully.', $student, 201);
    }

    public function show(Request $request, Student $student): JsonResponse
    {
        $this->authorizeBranch($request->user(), $student->branch_id);
        $student->load([
            'branch',
            'sport',
            'batches.branch',
            'batches.sport',
            'batches.course',
            'feeRecords.payments',
            'attendances.batch',
            'convertedEnquiry',
        ]);
        $student->setRelation(
            'attendances',
            $student->attendances()->with('batch')->latest('attendance_date')->limit(100)->get()
        );

        return $this->success('Student details retrieved successfully.', $student);
    }

    public function update(Request $request, Student $student): JsonResponse
    {
        $data = $request->validate($this->rules());
        $this->authorizeBranch($request->user(), $student->branch_id);
        $this->authorizeBranch($request->user(), $data['branch_id']);

        $updated = DB::transaction(function () use ($data, $request, $student): bool {
            $lockedStudent = Student::query()->lockForUpdate()->findOrFail($student->id);
            $this->authorizeBranch($request->user(), $lockedStudent->branch_id);
            $this->authorizeBranch($request->user(), $data['branch_id']);

            if ($lockedStudent->batches()->exists()
                && ((int) $data['branch_id'] !== (int) $lockedStudent->branch_id
                    || (int) ($data['sport_id'] ?? 0) !== (int) ($lockedStudent->sport_id ?? 0))) {
                return false;
            }

            $lockedStudent->update($data);

            return true;
        });

        if (! $updated) {
            return $this->conflict('A student assigned to a batch cannot change branch or sport until the batch assignment is removed.');
        }

        $student->load(['branch:id,name', 'sport:id,name']);

        return $this->success('Student updated successfully.', $student->fresh()->load(['branch:id,name', 'sport:id,name']));
    }

    public function destroy(Request $request, Student $student): JsonResponse
    {
        $this->authorizeBranch($request->user(), $student->branch_id);
        if ($student->feeRecords()->exists()
            || $student->attendances()->exists()
            || $student->convertedEnquiry()->exists()) {
            return $this->conflict('This student has financial, attendance, or enquiry history and cannot be deleted.');
        }

        try {
            $student->delete();
        } catch (QueryException $exception) {
            if ($exception->getCode() !== '23000') {
                throw $exception;
            }

            return $this->conflict('This student is linked to academy records and cannot be deleted.');
        }

        return $this->success('Student deleted successfully.');
    }

    private function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'date_of_birth' => ['nullable', 'date', 'before_or_equal:today'],
            'gender' => ['nullable', Rule::in(['male', 'female', 'other'])],
            'contact_number' => ['nullable', 'string', 'max:32'],
            'parent_name' => ['nullable', 'string', 'max:255'],
            'parent_contact' => ['nullable', 'string', 'max:32'],
            'email' => ['nullable', 'email', 'max:255'],
            'address' => ['nullable', 'string', 'max:5000'],
            'sport_id' => ['nullable', 'integer', 'exists:sports,id'],
            'branch_id' => ['required', 'integer', 'exists:branches,id'],
            'admission_date' => ['required', 'date'],
            'status' => ['required', Rule::in(['active', 'inactive', 'graduated'])],
        ];
    }
}
