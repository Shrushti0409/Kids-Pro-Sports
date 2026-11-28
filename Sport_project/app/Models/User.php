<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

#[Fillable(['name', 'email', 'mobile_number', 'password', 'role', 'is_active'])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    public const ROLES = [
        'super_admin',
        'admin',
        'parent',
        'student',
        'coach',
        'enquiry_executive',
    ];

    public const ROLE_LABELS = [
        'super_admin' => 'Super Admin',
        'admin' => 'Admin / Principal',
        'parent' => 'Parent',
        'student' => 'Student',
        'coach' => 'Coach',
        'enquiry_executive' => 'Enquiry Executive',
    ];

    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'is_active' => 'boolean',
        ];
    }

    public function branches(): BelongsToMany
    {
        return $this->belongsToMany(Branch::class, 'user_branches')->withTimestamps();
    }

    public function children(): BelongsToMany
    {
        return $this->belongsToMany(Student::class, 'parent_students', 'parent_user_id')->withTimestamps();
    }

    public function studentProfile(): HasOne
    {
        return $this->hasOne(Student::class);
    }

    public function coachedBatches(): BelongsToMany
    {
        return $this->belongsToMany(Batch::class, 'batch_coaches', 'coach_user_id')->withTimestamps();
    }

    public function assignedEnquiries(): HasMany
    {
        return $this->hasMany(Enquiry::class, 'assigned_user_id');
    }

    public function enquiryFollowUps(): HasMany
    {
        return $this->hasMany(EnquiryFollowUp::class, 'executive_id');
    }

    public function hasRole(string ...$roles): bool
    {
        return in_array($this->role, $roles, true);
    }

    public function assignedBranchIds(): array
    {
        return $this->branches()->pluck('branches.id')->map(fn ($id) => (int) $id)->all();
    }
}
