<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Api\V1\Concerns\ApiResponses;
use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\FeeRecord;
use App\Models\Student;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PortalController extends Controller
{
    use ApiResponses;

    public function parentDashboard(Request $request): JsonResponse
    {
        $children = $request->user()->children()
            ->with($this->studentRelations(true))
            ->orderBy('students.name')
            ->get()
            ->map(fn (Student $student) => $this->studentSummary($student));

        return $this->success('Parent portal data retrieved successfully.', [
            'children' => $children,
            'child_count' => $children->count(),
        ]);
    }

    public function parentChild(Request $request, Student $student): JsonResponse
    {
        $student = $request->user()->children()
            ->whereKey($student->id)
            ->with($this->studentRelations(true))
            ->firstOrFail();

        return $this->success('Student profile retrieved successfully.', $this->studentSummary($student));
    }

    public function studentDashboard(Request $request): JsonResponse
    {
        $student = $request->user()->studentProfile()
            ->with($this->studentRelations(true))
            ->firstOrFail();

        return $this->success('Student portal data retrieved successfully.', $this->studentSummary($student));
    }

    public function coachDashboard(Request $request): JsonResponse
    {
        $batches = $request->user()->coachedBatches()
            ->with([
                'branch:id,name',
                'sport:id,name',
                'course:id,name,duration',
                'students:id,name,branch_id,sport_id',
            ])
            ->withCount('students')
            ->orderBy('name')
            ->get();

        return $this->success('Coach portal data retrieved successfully.', [
            'batches' => $batches,
            'batch_count' => $batches->count(),
            'student_count' => $batches->flatMap->students->unique('id')->count(),
        ]);
    }

    private function studentRelations(bool $includeFees): array
    {
        $relations = [
            'branch:id,name,address,contact_number,email',
            'sport:id,name,description',
            'batches' => fn ($query) => $query->with([
                'branch:id,name',
                'sport:id,name',
                'course:id,name,duration,fees',
                'coaches:id,name,mobile_number',
            ]),
            'attendances' => fn ($query) => $query
                ->with('batch:id,name')
                ->latest('attendance_date')
                ->limit(100),
        ];

        if ($includeFees) {
            $relations['feeRecords.payments'] = fn ($query) => $query->latest('payment_date');
        }

        return $relations;
    }

    private function studentSummary(Student $student): array
    {
        $attendanceTotals = Attendance::query()
            ->where('student_id', $student->id)
            ->selectRaw("COUNT(*) as marked, SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) as present")
            ->first();
        $attendanceCount = (int) $attendanceTotals->marked;
        $presentCount = (int) $attendanceTotals->present;
        $fees = $student->relationLoaded('feeRecords') ? $student->feeRecords : collect();
        $pendingFees = $fees->sum(fn (FeeRecord $fee) => max(
            0,
            (float) $fee->total_fee - (float) $fee->amount_paid
        ));

        return [
            'student' => $student,
            'attendance' => [
                'marked' => $attendanceCount,
                'present' => $presentCount,
                'percentage' => $attendanceCount === 0 ? 0 : round(($presentCount / $attendanceCount) * 100, 1),
            ],
            'fee_summary' => [
                'records' => $fees,
                'pending_amount' => number_format($pendingFees, 2, '.', ''),
            ],
        ];
    }
}
