<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Api\V1\Concerns\ApiResponses;
use App\Http\Controllers\Controller;
use App\Models\Enquiry;
use App\Models\Student;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class EnquiryController extends Controller
{
    use ApiResponses;

    private const STATUSES = [
        'new',
        'contacted',
        'follow_up_required',
        'follow_up_scheduled',
        'interested',
        'not_interested',
        'converted',
        'closed',
    ];

    public function storePublic(Request $request): JsonResponse
    {
        $data = $request->validate([
            ...$this->rules(),
            'sport_id' => ['nullable', 'integer', Rule::exists('sports', 'id')->where('is_active', true)],
            'branch_id' => ['nullable', 'integer', Rule::exists('branches', 'id')->where('is_active', true)],
        ]);
        $data['status'] = 'new';
        $data['source'] = 'website';

        return $this->success('Enquiry created successfully.', Enquiry::create($data), 201);
    }

    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', Rule::in(self::STATUSES)],
            'branch_id' => ['nullable', 'integer', 'exists:branches,id'],
            'sport_id' => ['nullable', 'integer', 'exists:sports,id'],
            'assigned_user_id' => ['nullable', 'integer', 'exists:users,id'],
            'unassigned' => ['nullable', 'boolean'],
            'assigned' => ['nullable', 'boolean'],
            'source' => ['nullable', 'string', 'max:50'],
            'date_from' => ['nullable', 'date'],
            'date_to' => ['nullable', 'date', 'after_or_equal:date_from'],
            'follow_up_from' => ['nullable', 'date'],
            'follow_up_to' => ['nullable', 'date', 'after_or_equal:follow_up_from'],
            'follow_up_bucket' => ['nullable', Rule::in(['today', 'upcoming', 'overdue', 'completed'])],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $enquiries = Enquiry::query()
            ->with(['branch:id,name', 'sport:id,name', 'convertedStudent:id,name', 'assignedExecutive:id,name'])
            ->when($request->user()->role === 'enquiry_executive', fn (Builder $query) => $query
                ->where(fn (Builder $scope) => $scope
                    ->where('source', 'website')
                    ->orWhere('assigned_user_id', $request->user()->id)))
            ->when($request->user()->role === 'admin', fn (Builder $query) => $query
                ->where(function (Builder $scope) use ($request): void {
                    $scope->whereIn('branch_id', $request->user()->assignedBranchIds())
                        ->orWhere(fn (Builder $unassigned) => $unassigned
                            ->whereNull('branch_id')
                            ->whereNull('assigned_user_id'));
                }))
            ->when($filters['search'] ?? null, fn ($query, $search) => $query
                ->where(fn ($query) => $query
                    ->where('student_name', 'like', "%{$search}%")
                    ->orWhere('parent_name', 'like', "%{$search}%")
                    ->orWhere('contact_number', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")))
            ->when($filters['status'] ?? null, fn ($query, $status) => $query->where('status', $status))
            ->when($filters['branch_id'] ?? null, fn ($query, $branchId) => $query->where('branch_id', $branchId))
            ->when($filters['sport_id'] ?? null, fn ($query, $sportId) => $query->where('sport_id', $sportId))
            ->when($filters['assigned_user_id'] ?? null, fn ($query, $userId) => $query->where('assigned_user_id', $userId))
            ->when($filters['unassigned'] ?? false, fn ($query) => $query->whereNull('assigned_user_id'))
            ->when($filters['assigned'] ?? false, fn ($query) => $query->whereNotNull('assigned_user_id'))
            ->when($filters['source'] ?? null, fn ($query, $source) => $query->where('source', $source))
            ->when($filters['date_from'] ?? null, fn ($query, $date) => $query->whereDate('enquiry_date', '>=', $date))
            ->when($filters['date_to'] ?? null, fn ($query, $date) => $query->whereDate('enquiry_date', '<=', $date))
            ->when($filters['follow_up_from'] ?? null, fn ($query, $date) => $query->whereDate('next_follow_up_at', '>=', $date))
            ->when($filters['follow_up_to'] ?? null, fn ($query, $date) => $query->whereDate('next_follow_up_at', '<=', $date))
            ->when(($filters['follow_up_bucket'] ?? null) === 'today', fn ($query) => $query->whereDate('next_follow_up_at', now()->toDateString()))
            ->when(($filters['follow_up_bucket'] ?? null) === 'upcoming', fn ($query) => $query->where('next_follow_up_at', '>', now()->endOfDay()))
            ->when(($filters['follow_up_bucket'] ?? null) === 'overdue', fn ($query) => $query->where('next_follow_up_at', '<', now()->startOfDay()))
            ->when(($filters['follow_up_bucket'] ?? null) === 'completed', fn ($query) => $query->whereHas(
                'followUps',
                fn ($followUps) => $followUps->where('status', 'completed')
            ))
            ->latest('enquiry_date')
            ->paginate($filters['per_page'] ?? 15)
            ->withQueryString();

        return $this->paginated('Enquiries retrieved successfully.', $enquiries);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            ...$this->rules(),
            'status' => ['sometimes', Rule::in(array_diff(self::STATUSES, ['converted']))],
        ]);
        $data['status'] = $data['status'] ?? 'new';
        $data['source'] = 'manual';
        $this->assertBranchAccess($request->user(), $data['branch_id'] ?? null);

        return $this->success('Enquiry created successfully.', Enquiry::create($data), 201);
    }

    public function show(Enquiry $enquiry): JsonResponse
    {
        $this->assertEnquiryAccess(request()->user(), $enquiry);

        return $this->success(
            'Enquiry retrieved successfully.',
            $enquiry->load([
                'branch:id,name',
                'sport:id,name',
                'convertedStudent',
                'assignedExecutive:id,name',
                'followUps.executive:id,name',
                'statusHistory.user:id,name',
            ])
        );
    }

    public function update(Request $request, Enquiry $enquiry): JsonResponse
    {
        $this->assertEnquiryAccess($request->user(), $enquiry);
        $data = $request->validate([
            ...$this->rules(),
            'status' => ['required', Rule::in(self::STATUSES)],
        ]);
        $this->assertBranchAccess($request->user(), $data['branch_id'] ?? null);

        $updated = DB::transaction(function () use ($data, $enquiry, $request): bool {
            $lockedEnquiry = Enquiry::query()->lockForUpdate()->findOrFail($enquiry->id);
            $this->assertEnquiryAccess($request->user(), $lockedEnquiry);
            $this->assertBranchAccess($request->user(), $data['branch_id'] ?? null);

            if ($lockedEnquiry->converted_student_id && $data['status'] !== 'converted') {
                return false;
            }

            if (! $lockedEnquiry->converted_student_id && $data['status'] === 'converted') {
                throw ValidationException::withMessages([
                    'status' => ['Use the convert-to-student action to convert an enquiry.'],
                ]);
            }

            $previousStatus = $lockedEnquiry->status;
            $lockedEnquiry->update($data);
            $this->recordStatusChange($lockedEnquiry, $request->user(), $previousStatus, $data['status']);

            return true;
        });

        if (! $updated) {
            return $this->conflict('A converted enquiry cannot be changed back to another status.');
        }

        return $this->success(
            'Enquiry updated successfully.',
            $enquiry->fresh()->load(['branch:id,name', 'sport:id,name', 'convertedStudent'])
        );
    }

    public function updateCrm(Request $request, Enquiry $enquiry): JsonResponse
    {
        $this->assertEnquiryAccess($request->user(), $enquiry);
        $data = $request->validate([
            'status' => ['sometimes', Rule::in(self::STATUSES)],
            'next_follow_up_at' => ['nullable', 'date'],
        ]);

        $updated = DB::transaction(function () use ($data, $enquiry, $request): bool {
            $lockedEnquiry = Enquiry::query()->lockForUpdate()->findOrFail($enquiry->id);
            $this->assertEnquiryAccess($request->user(), $lockedEnquiry);

            if ($lockedEnquiry->converted_student_id && ($data['status'] ?? 'converted') !== 'converted') {
                return false;
            }

            if (($data['status'] ?? null) === 'converted' && ! $lockedEnquiry->converted_student_id) {
                throw ValidationException::withMessages([
                    'status' => ['Use the convert-to-student action to convert an enquiry.'],
                ]);
            }

            $previousStatus = $lockedEnquiry->status;
            $lockedEnquiry->update($data);
            $this->recordStatusChange($lockedEnquiry, $request->user(), $previousStatus, $lockedEnquiry->status);

            return true;
        });

        if (! $updated) {
            return $this->conflict('A converted enquiry cannot be changed to another status.');
        }

        return $this->success(
            'Enquiry updated successfully.',
            $enquiry->fresh()->load(['branch:id,name', 'sport:id,name', 'assignedExecutive:id,name'])
        );
    }

    public function assign(Request $request, Enquiry $enquiry): JsonResponse
    {
        $this->assertEnquiryAccess($request->user(), $enquiry);
        $data = $request->validate([
            'assigned_user_id' => ['nullable', 'integer', Rule::exists('users', 'id')->where('role', 'enquiry_executive')->where('is_active', true)],
            'branch_id' => ['nullable', 'integer', 'exists:branches,id'],
        ]);
        $updatedEnquiry = DB::transaction(function () use ($data, $enquiry, $request): Enquiry {
            $lockedEnquiry = Enquiry::query()->lockForUpdate()->findOrFail($enquiry->id);
            $this->assertEnquiryAccess($request->user(), $lockedEnquiry);
            $branchId = $data['branch_id'] ?? $lockedEnquiry->branch_id;
            $this->assertBranchAccess($request->user(), $branchId);

            if (! empty($data['assigned_user_id'])) {
                if (! $branchId) {
                    throw ValidationException::withMessages([
                        'branch_id' => ['Choose a branch before assigning this enquiry.'],
                    ]);
                }

                $executive = User::query()->lockForUpdate()->findOrFail($data['assigned_user_id']);
                if ($executive->role !== 'enquiry_executive' || ! $executive->is_active) {
                    throw ValidationException::withMessages([
                        'assigned_user_id' => ['Select an active Enquiry Executive.'],
                    ]);
                }
                if (! $executive->branches()->whereKey($branchId)->exists()) {
                    throw ValidationException::withMessages([
                        'assigned_user_id' => ['The selected executive is not assigned to this branch.'],
                    ]);
                }
            }

            $lockedEnquiry->update([
                'assigned_user_id' => $data['assigned_user_id'] ?? null,
                'branch_id' => $branchId,
            ]);

            return $lockedEnquiry;
        });

        return $this->success(
            'Enquiry assignment updated successfully.',
            $updatedEnquiry->fresh()->load(['assignedExecutive:id,name', 'branch:id,name'])
        );
    }

    public function convert(Request $request, Enquiry $enquiry): JsonResponse
    {
        $this->assertEnquiryAccess($request->user(), $enquiry);
        $data = $request->validate([
            'branch_id' => ['nullable', 'integer', 'exists:branches,id'],
            'admission_date' => ['nullable', 'date'],
        ]);
        $this->assertBranchAccess($request->user(), $data['branch_id'] ?? $enquiry->branch_id);

        $student = DB::transaction(function () use ($data, $enquiry, $request): Student {
            $lockedEnquiry = Enquiry::query()->lockForUpdate()->findOrFail($enquiry->id);
            $this->assertEnquiryAccess($request->user(), $lockedEnquiry);

            if ($lockedEnquiry->converted_student_id || $lockedEnquiry->status === 'converted') {
                throw ValidationException::withMessages([
                    'enquiry' => ['This enquiry has already been converted.'],
                ]);
            }

            $branchId = $data['branch_id'] ?? $lockedEnquiry->branch_id;
            if (! $branchId) {
                throw ValidationException::withMessages([
                    'branch_id' => ['Select a branch before converting this enquiry.'],
                ]);
            }
            $this->assertBranchAccess($request->user(), $branchId);

            $student = Student::create([
                'name' => $lockedEnquiry->student_name,
                'contact_number' => $lockedEnquiry->contact_number,
                'parent_name' => $lockedEnquiry->parent_name,
                'parent_contact' => $lockedEnquiry->contact_number,
                'email' => $lockedEnquiry->email,
                'sport_id' => $lockedEnquiry->sport_id,
                'branch_id' => $branchId,
                'admission_date' => $data['admission_date'] ?? now()->toDateString(),
                'status' => 'active',
            ]);

            $previousStatus = $lockedEnquiry->status;
            $lockedEnquiry->update([
                'status' => 'converted',
                'converted_student_id' => $student->id,
            ]);
            $this->recordStatusChange($lockedEnquiry, $request->user(), $previousStatus, 'converted');

            return $student;
        });

        return $this->success(
            'Enquiry converted to a student successfully.',
            $student->load(['branch:id,name', 'sport:id,name']),
            201
        );
    }

    public function destroy(Enquiry $enquiry): JsonResponse
    {
        if ($enquiry->converted_student_id) {
            return $this->conflict('A converted enquiry is linked to a student and cannot be deleted.');
        }

        try {
            $enquiry->delete();
        } catch (QueryException $exception) {
            if ($exception->getCode() !== '23000') {
                throw $exception;
            }

            return $this->conflict('This enquiry is linked to academy records and cannot be deleted.');
        }

        return $this->success('Enquiry deleted successfully.');
    }

    private function rules(): array
    {
        return [
            'student_name' => ['required', 'string', 'max:255'],
            'parent_name' => ['required', 'string', 'max:255'],
            'contact_number' => ['required', 'string', 'max:32'],
            'email' => ['nullable', 'email', 'max:255'],
            'sport_id' => ['nullable', 'integer', 'exists:sports,id'],
            'branch_id' => ['nullable', 'integer', 'exists:branches,id'],
            'enquiry_date' => ['required', 'date'],
            'notes' => ['nullable', 'string', 'max:5000'],
        ];
    }

    private function assertEnquiryAccess(User $actor, Enquiry $enquiry): void
    {
        if ($actor->role === 'super_admin') {
            return;
        }
        if ($actor->role === 'enquiry_executive') {
            abort_unless(
                $enquiry->source === 'website' || (int) $enquiry->assigned_user_id === (int) $actor->id,
                404
            );
            return;
        }
        if ($actor->role === 'admin') {
            if ($enquiry->branch_id === null) {
                abort_unless($enquiry->assigned_user_id === null, 404);
                return;
            }
            $this->assertBranchAccess($actor, $enquiry->branch_id);
            return;
        }

        abort(403);
    }

    private function assertBranchAccess(User $actor, ?int $branchId): void
    {
        if ($actor->role === 'super_admin') {
            return;
        }
        if (in_array($actor->role, ['admin', 'enquiry_executive'], true)
            && ($branchId === null || $actor->branches()->whereKey($branchId)->exists())) {
            return;
        }
        if ($actor->role !== 'admin') {
            abort(404);
        }
        if ($branchId !== null && ! $actor->branches()->whereKey($branchId)->exists()) {
            abort(404);
        }
    }

    private function recordStatusChange(Enquiry $enquiry, User $actor, ?string $from, ?string $to): void
    {
        if ($from !== $to) {
            $enquiry->statusHistory()->create([
                'user_id' => $actor->id,
                'from_status' => $from,
                'to_status' => $to,
            ]);
        }
    }
}
