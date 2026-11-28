<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Payment extends Model
{
    protected $fillable = [
        'fee_record_id',
        'amount',
        'payment_date',
        'payment_mode',
        'transaction_reference',
        'remarks',
    ];

    protected function casts(): array
    {
        return [
            'amount' => 'decimal:2',
            'payment_date' => 'date',
        ];
    }

    public function feeRecord(): BelongsTo
    {
        return $this->belongsTo(FeeRecord::class);
    }
}
