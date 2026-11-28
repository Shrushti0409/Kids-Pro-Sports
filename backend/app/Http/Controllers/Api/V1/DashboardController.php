<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Api\V1\Concerns\ApiResponses;
use App\Http\Controllers\Api\V1\Concerns\AuthorizesBranchAccess;
use App\Http\Controllers\Controller;
use App\Models\Batch;
use App\Models\Branch;
use App\Models\Course;
use App\Models\Enquiry;
use App\Models\Sport;
use App\Models\Student;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    use ApiResponses;
    use AuthorizesBranchAccess;

    public function __invoke(Request $request): JsonResponse
    {
        $actor = $request->user();
        $branchIds = $this->branchIdsFor($actor);
        $students = Student::query()
            ->when($branchIds !== null, fn ($query) => $query->whereIn('branch_id', $branchIds));
        $enquiries = Enquiry::query()
            ->when($branchIds !== null, fn ($query) => $query->whereIn('branch_id', $branchIds));
        $branches = Branch::query()
            ->when($branchIds !== null, fn ($query) => $query->whereIn('id', $branchIds));

        return $this->success('Dashboard data retrieved successfully.', [
            'statistics' => [
                'students' => (clone $students)->count(),
                'enquiries' => (clone $enquiries)->count(),
                'sports' => Sport::count(),
                'courses' => Course::count(),
                'batches' => Batch::query()->when($branchIds !== null, fn ($query) => $query->whereIn('branch_id', $branchIds))->count(),
                'branches' => (clone $branches)->count(),
            ],
            'recent_students' => (clone $students)->with(['branch:id,name', 'sport:id,name'])
                ->latest()
                ->limit(5)
                ->get(),
            'recent_enquiries' => (clone $enquiries)->with(['branch:id,name', 'sport:id,name'])
                ->latest()
                ->limit(5)
                ->get(),
            'students_by_branch' => (clone $branches)
                ->withCount('students')
                ->orderBy('name')
                ->get(['id', 'name']),
        ]);
    }
}
