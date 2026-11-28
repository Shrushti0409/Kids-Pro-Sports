<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Course extends Model
{
    protected $fillable = [
        'sport_id',
        'name',
        'duration',
        'fees',
        'description',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'fees' => 'decimal:2',
            'is_active' => 'boolean',
        ];
    }

    public function sport(): BelongsTo
    {
        return $this->belongsTo(Sport::class);
    }

    public function batches(): HasMany
    {
        return $this->hasMany(Batch::class);
    }
}
