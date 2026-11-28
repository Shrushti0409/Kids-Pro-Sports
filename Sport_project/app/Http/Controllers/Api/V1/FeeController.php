<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Api\V1\Concerns\ApiResponses;
use App\Http\Controllers\Api\V1\Concerns\AuthorizesBranchAccess;
use App\Http\Controllers\Controller;
use App\Models\FeeRecord;
use App\Models\Payment;
use App\Models\Student;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class FeeController extends Controller
{
    use ApiResponses;
    use AuthorizesBranchAccess;

    private const PAYMENT_MODES = ['cash', 'upi', 'bank_transfer', 'other'];

    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', Rule::in(['pending', 'paid'])],
            'branch_id' => ['nullable', 'integer', 'exists:branches,id'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $paidSum = '(SELECT COALESCE(SUM(payments.amount), 0) FROM payments WHERE payments.fee_record_id = fee_records.id)';
        $branchIds = $this->branchIdsFor($request->user());
        $fees = FeeRecord::query()
            ->with(['student:id,name,branch_id', 'student.branch:id,name'])
            ->withSum('payments as paid_total', 'amount')
            ->withCount('payments')
            ->when($branchIds !== null, fn ($query) => $query->whereHas(
                'student',
                fn ($students) => $students->whereIn('branch_id', $branchIds)
            ))
            ->when($filters['search'] ?? null, fn ($query, $search) => $query
                ->whereHas('student', fn ($query) => $query
                    ->where('name', 'like', "%{$search}%")
                    ->orWhere('contact_number', 'like', "%{$search}%")
                    ->orWhere('parent_contact', 'like', "%{$search}%")))
            ->when($filters['branch_id'] ?? null, fn ($query, $branchId) => $query
                ->whereHas('student', fn ($query) => $query->where('branch_id', $branchId)))
            ->when(($filters['status'] ?? null) === 'pending', fn ($query) => $query
                ->whereRaw("fee_records.total_fee > {$paidSum}"))
            ->when(($filters['status'] ?? null) === 'paid', fn ($query) => $query
                ->whereRaw("fee_records.total_fee <= {$paidSum}"))
            ->latest()
            ->paginate($filters['per_page'] ?? 15)
            ->withQueryString();

        $fees->getCollection()->each(fn (FeeRecord $fee) => $this->appendBalance($fee));

        return $this->paginated('Fee records retrieved successfully.', $fees);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'student_id' => ['required', 'integer', 'exists:students,id'],
            'total_fee' => ['required', 'numeric', 'gt:0', 'max:99999999.99'],
            'description' => ['nullable', 'string', 'max:255'],
            'due_date' => ['nullable', 'date'],
        ]);
        $student = Student::query()->findOrFail($data['student_id']);
        $this->authorizeBranch($request->user(), $student->branch_id);
        $fee = FeeRecord::create($data);
        $fee->load('student:id,name,branch_id');
        $fee->setAttribute('amount_paid', '0.00');
        $fee->setAttribute('balance', $fee->total_fee);

        return $this->success('Fee record created successfully.', $fee, 201);
    }

    public function show(Request $request, FeeRecord $feeRecord): JsonResponse
    {
        $this->authorizeBranch($request->user(), $feeRecord->student->branch_id);
        $feeRecord->load(['student.branch', 'payments']);
        $this->appendBalance($feeRecord);

        return $this->success('Fee record retrieved successfully.', $feeRecord);
    }

    public function update(Request $request, FeeRecord $feeRecord): JsonResponse
    {
        $data = $request->validate([
            'total_fee' => ['required', 'numeric', 'gt:0', 'max:99999999.99'],
            'description' => ['nullable', 'string', 'max:255'],
            'due_date' => ['nullable', 'date'],
        ]);
        $this->authorizeBranch($request->user(), $feeRecord->student->branch_id);

        DB::transaction(function () use ($data, $feeRecord): void {
            $lockedFee = FeeRecord::query()->lockForUpdate()->findOrFail($feeRecord->id);
            $paidCents = $this->cents($lockedFee->payments()->sum('amount'));

            if ($this->cents($data['total_fee']) < $paidCents) {
                throw ValidationException::withMessages([
                    'total_fee' => ['Total fee cannot be less than payments already recorded.'],
                ]);
            }

            $lockedFee->update($data);
        });

        $feeRecord->refresh()->load(['student.branch', 'payments']);
        $this->appendBalance($feeRecord);

        return $this->success('Fee record updated successfully.', $feeRecord);
    }

    public function payments(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'payment_mode' => ['nullable', Rule::in(self::PAYMENT_MODES)],
            'date_from' => ['nullable', 'date'],
            'date_to' => ['nullable', 'date', 'after_or_equal:date_from'],
            'branch_id' => ['nullable', 'integer', 'exists:branches,id'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $branchIds = $this->branchIdsFor($request->user());
        $payments = Payment::query()
            ->with(['feeRecord.student.branch'])
            ->when($branchIds !== null, fn ($query) => $query->whereHas(
                'feeRecord.student',
                fn ($students) => $students->whereIn('branch_id', $branchIds)
            ))
            ->when($filters['search'] ?? null, fn ($query, $search) => $query
                ->where(fn ($query) => $query
                    ->where('transaction_reference', 'like', "%{$search}%")
                    ->orWhereHas('feeRecord.student', fn ($query) => $query->where('name', 'like', "%{$search}%"))))
            ->when($filters['payment_mode'] ?? null, fn ($query, $mode) => $query->where('payment_mode', $mode))
            ->when($filters['date_from'] ?? null, fn ($query, $date) => $query->whereDate('payment_date', '>=', $date))
            ->when($filters['date_to'] ?? null, fn ($query, $date) => $query->whereDate('payment_date', '<=', $date))
            ->when($filters['branch_id'] ?? null, fn ($query, $branchId) => $query
                ->whereHas('feeRecord.student', fn ($query) => $query->where('branch_id', $branchId)))
            ->latest('payment_date')
            ->paginate($filters['per_page'] ?? 15)
            ->withQueryString();

        return $this->paginated('Payment history retrieved successfully.', $payments);
    }

    public function paymentsForRecord(Request $request, FeeRecord $feeRecord): JsonResponse
    {
        $this->authorizeBranch($request->user(), $feeRecord->student->branch_id);

        return $this->success(
            'Payment history retrieved successfully.',
            $feeRecord->load(['student:id,name', 'payments' => fn ($query) => $query->latest('payment_date')])
        );
    }

    public function recordPayment(Request $request, FeeRecord $feeRecord): JsonResponse
    {
        $this->authorizeBranch($request->user(), $feeRecord->student->branch_id);
        $data = $request->validate([
            'amount' => ['required', 'numeric', 'gt:0', 'max:99999999.99'],
            'payment_date' => ['required', 'date'],
            'payment_mode' => ['required', Rule::in(self::PAYMENT_MODES)],
            'transaction_reference' => ['nullable', 'string', 'max:255'],
            'remarks' => ['nullable', 'string', 'max:2000'],
        ]);

        $payment = DB::transaction(function () use ($data, $feeRecord): Payment {
            $lockedFee = FeeRecord::query()->lockForUpdate()->findOrFail($feeRecord->id);
            $paidCents = $this->cents($lockedFee->payments()->sum('amount'));
            $totalCents = $this->cents($lockedFee->total_fee);
            $paymentCents = $this->cents($data['amount']);

            if ($paymentCents > $totalCents - $paidCents) {
                throw ValidationException::withMessages([
                    'amount' => ['Payment exceeds the outstanding balance.'],
                ]);
            }

            $payment = $lockedFee->payments()->create($data);
            $lockedFee->update([
                'amount_paid' => $this->money($paidCents + $paymentCents),
            ]);

            return $payment->load('feeRecord.student:id,name');
        });

        return $this->success('Payment recorded successfully.', $payment, 201);
    }

    private function appendBalance(FeeRecord $fee): void
    {
        $paidCents = $this->cents($fee->paid_total ?? $fee->payments()->sum('amount'));
        $fee->setAttribute('amount_paid', $this->money($paidCents));
        $fee->setAttribute('balance', $this->money(max(0, $this->cents($fee->total_fee) - $paidCents)));
    }

    private function cents(string|int|float|null $amount): int
    {
        return (int) round((float) ($amount ?? 0) * 100);
    }

    private function money(int $cents): string
    {
        return number_format($cents / 100, 2, '.', '');
    }
}
