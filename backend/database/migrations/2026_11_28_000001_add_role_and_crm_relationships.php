<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->string('mobile_number', 32)->nullable();
        });

        Schema::table('students', function (Blueprint $table): void {
            $table->foreignId('user_id')->nullable()->unique()->constrained()->nullOnDelete();
        });

        Schema::create('user_branches', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('branch_id')->constrained()->cascadeOnDelete();
            $table->timestamps();
            $table->unique(['user_id', 'branch_id']);
            $table->index(['branch_id', 'user_id']);
        });

        Schema::create('parent_students', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('parent_user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('student_id')->constrained()->cascadeOnDelete();
            $table->timestamps();
            $table->unique(['parent_user_id', 'student_id']);
            $table->index(['student_id', 'parent_user_id']);
        });

        Schema::create('batch_coaches', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('coach_user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('batch_id')->constrained()->cascadeOnDelete();
            $table->timestamps();
            $table->unique(['coach_user_id', 'batch_id']);
            $table->index(['batch_id', 'coach_user_id']);
        });

        Schema::table('enquiries', function (Blueprint $table): void {
            $table->string('source', 50)->default('legacy');
            $table->foreignId('assigned_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('next_follow_up_at')->nullable();
            $table->index(['assigned_user_id', 'status']);
            $table->index(['branch_id', 'status']);
            $table->index('next_follow_up_at');
        });

        DB::table('enquiries')
            ->where('status', 'follow_up')
            ->update(['status' => 'follow_up_required']);

        Schema::create('enquiry_follow_ups', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('enquiry_id')->constrained()->restrictOnDelete();
            $table->foreignId('executive_id')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('follow_up_at');
            $table->string('status', 20)->default('completed');
            $table->text('notes');
            $table->string('result', 1000)->nullable();
            $table->dateTime('next_follow_up_at')->nullable();
            $table->timestamps();
            $table->index(['enquiry_id', 'follow_up_at']);
            $table->index(['executive_id', 'follow_up_at']);
            $table->index(['status', 'follow_up_at']);
        });

        Schema::create('enquiry_status_histories', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('enquiry_id')->constrained()->restrictOnDelete();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('from_status', 40)->nullable();
            $table->string('to_status', 40);
            $table->text('note')->nullable();
            $table->timestamps();
            $table->index(['enquiry_id', 'created_at']);
        });

        $adminIds = DB::table('users')->where('role', 'admin')->pluck('id');
        $branchIds = DB::table('branches')->pluck('id');
        foreach ($adminIds as $adminId) {
            foreach ($branchIds as $branchId) {
                DB::table('user_branches')->insertOrIgnore([
                    'user_id' => $adminId,
                    'branch_id' => $branchId,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('enquiry_status_histories');
        Schema::dropIfExists('enquiry_follow_ups');

        Schema::table('enquiries', function (Blueprint $table): void {
            $table->dropIndex(['assigned_user_id', 'status']);
            $table->dropIndex(['branch_id', 'status']);
            $table->dropIndex(['next_follow_up_at']);
            $table->dropConstrainedForeignId('assigned_user_id');
            $table->dropColumn(['source', 'next_follow_up_at']);
        });

        Schema::dropIfExists('batch_coaches');
        Schema::dropIfExists('parent_students');
        Schema::dropIfExists('user_branches');

        Schema::table('students', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('user_id');
        });

        Schema::table('users', function (Blueprint $table): void {
            $table->dropColumn('mobile_number');
        });
    }
};
