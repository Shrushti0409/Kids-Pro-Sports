<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Enquiry extends Model
{
    protected $fillable = [
        'student_name',
        'parent_name',
        'contact_number',
        'email',
        'sport_id',
        'branch_id',
        'enquiry_date',
        'status',
        'converted_student_id',
        'notes',
        'source',
        'assigned_user_id',
        'next_follow_up_at',
    ];

    protected function casts(): array
    {
        return [
            'enquiry_date' => 'date',
            'next_follow_up_at' => 'datetime',
        ];
    }

    public function sport(): BelongsTo
    {
        return $this->belongsTo(Sport::class);
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    public function convertedStudent(): BelongsTo
    {
        return $this->belongsTo(Student::class, 'converted_student_id');
    }

    public function assignedExecutive(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_user_id');
    }

    public function followUps(): HasMany
    {
        return $this->hasMany(EnquiryFollowUp::class);
    }

    public function statusHistory(): HasMany
    {
        return $this->hasMany(EnquiryStatusHistory::class);
    }
}
