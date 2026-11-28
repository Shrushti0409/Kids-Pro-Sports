<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Api\V1\Concerns\ApiResponses;
use App\Http\Controllers\Controller;
use App\Models\Enquiry;
use App\Models\EnquiryFollowUp;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CrmController extends Controller
{
    use ApiResponses;

    public function dashboard(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'enquiries_page' => ['nullable', 'integer', 'min:1'],
        ]);
        $enquiries = $this->scopeEnquiries(Enquiry::query(), $request->user());
        $total = (clone $enquiries)->count();
        $converted = (clone $enquiries)->where('status', 'converted')->count();
        $today = now()->toDateString();
        $enquiryPage = $this->scopeEnquiries(Enquiry::query(), $request->user())
            ->with(['branch:id,name', 'sport:id,name', 'assignedExecutive:id,name'])
            ->latest('enquiry_date')
            ->paginate(10, ['*'], 'enquiries_page', $filters['enquiries_page'] ?? 1);

        return $this->success('CRM dashboard data retrieved successfully.', [
            'statistics' => [
                'total' => $total,
                'new' => (clone $enquiries)->where('status', 'new')->count(),
                'assigned' => (clone $enquiries)->whereNotNull('assigned_user_id')->count(),
                'unassigned' => (clone $enquiries)->whereNull('assigned_user_id')->count(),
                'follow_up_pending' => (clone $enquiries)->whereIn('status', ['follow_up_required', 'follow_up_scheduled'])->count(),
                'follow_ups_due_today' => (clone $enquiries)->whereDate('next_follow_up_at', $today)->count(),
                'converted' => $converted,
                'closed' => (clone $enquiries)->where('status', 'closed')->count(),
                'conversion_rate' => $total === 0 ? 0 : round(($converted / $total) * 100, 1),
            ],
            'enquiries' => [
                'items' => $enquiryPage->items(),
                'pagination' => [
                    'current_page' => $enquiryPage->currentPage(),
                    'last_page' => $enquiryPage->lastPage(),
                    'per_page' => $enquiryPage->perPage(),
                    'total' => $enquiryPage->total(),
                ],
            ],
            'today_follow_ups' => $this->followUpBucket($request->user(), 'today'),
            'upcoming_follow_ups' => $this->followUpBucket($request->user(), 'upcoming'),
            'overdue_follow_ups' => $this->followUpBucket($request->user(), 'overdue'),
        ]);
    }

    public function followUps(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'bucket' => ['required', Rule::in(['today', 'upcoming', 'overdue', 'completed'])],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $followUps = $this->followUpQuery($request->user(), $filters['bucket'])
            ->with(['enquiry:id,student_name,parent_name,contact_number,status,branch_id', 'executive:id,name'])
            ->latest('follow_up_at')
            ->paginate($filters['per_page'] ?? 25)
            ->withQueryString();

        return $this->paginated('CRM follow-ups retrieved successfully.', $followUps);
    }

    public function executives(Request $request): JsonResponse
    {
        $data = $request->validate([
            'branch_id' => ['nullable', 'integer', 'exists:branches,id'],
        ]);
        $actor = $request->user();

        $executives = User::query()
            ->where('role', 'enquiry_executive')
            ->where('is_active', true)
            ->whereHas('branches', function (Builder $query) use ($actor, $data): void {
                if ($data['branch_id'] ?? null) {
                    $query->where('branches.id', $data['branch_id']);
                }
                if ($actor->role === 'admin') {
                    $query->whereIn('branches.id', $actor->assignedBranchIds());
                }
            })
            ->orderBy('name')
            ->get(['id', 'name', 'email']);

        return $this->success('Enquiry executives retrieved successfully.', $executives);
    }

    private function followUpBucket(User $actor, string $bucket): array
    {
        return $this->followUpQuery($actor, $bucket)
            ->with(['enquiry:id,student_name,parent_name,contact_number,status,branch_id', 'executive:id,name'])
            ->orderBy('follow_up_at')
            ->limit(8)
            ->get()
            ->all();
    }

    private function followUpQuery(User $actor, string $bucket): Builder
    {
        $query = EnquiryFollowUp::query()
            ->whereHas('enquiry', fn (Builder $enquiries) => $this->scopeEnquiries($enquiries, $actor));

        if ($actor->role === 'enquiry_executive') {
            $query->where(function (Builder $scope) use ($actor): void {
                $scope->where('executive_id', $actor->id)
                    ->orWhereHas('enquiry', fn (Builder $enquiries) => $enquiries->where('source', 'website'));
            });
        }

        if ($bucket === 'completed') {
            return $query->where('status', 'completed');
        }

        $query->where('status', 'scheduled');
        if ($bucket === 'today') {
            return $query->whereDate('follow_up_at', now()->toDateString());
        }
        if ($bucket === 'overdue') {
            return $query->where('follow_up_at', '<', now()->startOfDay());
        }

        return $query->where('follow_up_at', '>', now()->endOfDay());
    }

    private function scopeEnquiries(Builder $query, User $actor): Builder
    {
        if ($actor->role === 'enquiry_executive') {
            return $query->where(fn (Builder $scope) => $scope
                ->where('source', 'website')
                ->orWhere('assigned_user_id', $actor->id));
        }
        if ($actor->role === 'admin') {
            $branchIds = $actor->assignedBranchIds();

            return $query->where(function (Builder $scope) use ($branchIds): void {
                $scope->whereIn('branch_id', $branchIds)
                    ->orWhere(fn (Builder $unassigned) => $unassigned
                        ->whereNull('branch_id')
                        ->whereNull('assigned_user_id'));
            });
        }

        return $query;
    }
}
