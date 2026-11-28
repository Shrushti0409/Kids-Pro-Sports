<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Api\V1\Concerns\ApiResponses;
use App\Http\Controllers\Controller;
use App\Models\Enquiry;
use App\Models\EnquiryFollowUp;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class EnquiryFollowUpController extends Controller
{
    use ApiResponses;

    public function store(Request $request, Enquiry $enquiry): JsonResponse
    {
        $this->assertAccess($request->user(), $enquiry);
        $data = $request->validate([
            'follow_up_at' => ['required', 'date'],
            'status' => ['sometimes', Rule::in(['scheduled', 'completed'])],
            'notes' => ['required', 'string', 'max:5000'],
            'result' => ['nullable', 'string', 'max:1000'],
            'next_follow_up_at' => ['nullable', 'date', 'after_or_equal:follow_up_at'],
        ]);

        $followUp = DB::transaction(function () use ($data, $enquiry, $request): EnquiryFollowUp {
            $lockedEnquiry = Enquiry::query()->lockForUpdate()->findOrFail($enquiry->id);
            $status = $data['status'] ?? 'completed';
            $followUp = $lockedEnquiry->followUps()->create([
                ...$data,
                'executive_id' => $request->user()->id,
                'status' => $status,
            ]);

            if (array_key_exists('next_follow_up_at', $data)) {
                $lockedEnquiry->next_follow_up_at = $data['next_follow_up_at'];
                if ($data['next_follow_up_at'] && ! in_array($lockedEnquiry->status, ['converted', 'not_interested', 'closed'], true)) {
                    $previousStatus = $lockedEnquiry->status;
                    $lockedEnquiry->status = 'follow_up_scheduled';
                    $lockedEnquiry->statusHistory()->create([
                        'user_id' => $request->user()->id,
                        'from_status' => $previousStatus,
                        'to_status' => 'follow_up_scheduled',
                        'note' => 'Follow-up scheduled.',
                    ]);
                }
                $lockedEnquiry->save();
            }

            return $followUp;
        });

        return $this->success(
            'Follow-up saved successfully.',
            $followUp->load(['executive:id,name', 'enquiry:id,student_name,status,next_follow_up_at']),
            201
        );
    }

    private function assertAccess(User $actor, Enquiry $enquiry): void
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
            if ($enquiry->branch_id && $actor->branches()->whereKey($enquiry->branch_id)->exists()) {
                return;
            }
            if (! $enquiry->branch_id && ! $enquiry->assigned_user_id) {
                return;
            }
            abort(404);
        }

        abort(403);
    }
}
