<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Batch extends Model
{
    protected $fillable = [
        'name',
        'sport_id',
        'course_id',
        'branch_id',
        'coach_name',
        'start_time',
        'end_time',
        'maximum_students',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'maximum_students' => 'integer',
            'is_active' => 'boolean',
        ];
    }

    public function sport(): BelongsTo
    {
        return $this->belongsTo(Sport::class);
    }

    public function course(): BelongsTo
    {
        return $this->belongsTo(Course::class);
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    public function students(): BelongsToMany
    {
        return $this->belongsToMany(Student::class, 'batch_students')->withTimestamps();
    }

    public function coaches(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'batch_coaches', 'batch_id', 'coach_user_id')->withTimestamps();
    }

    public function attendances(): HasMany
    {
        return $this->hasMany(Attendance::class);
    }
}
