<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('students', function (Blueprint $table): void {
            $table->string('email')->nullable()->after('parent_contact');
        });

        Schema::table('enquiries', function (Blueprint $table): void {
            $table->foreignId('converted_student_id')
                ->nullable()
                ->unique()
                ->after('status')
                ->constrained('students')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('enquiries', function (Blueprint $table): void {
            $table->dropForeign(['converted_student_id']);
            $table->dropUnique(['converted_student_id']);
            $table->dropColumn('converted_student_id');
        });

        Schema::table('students', function (Blueprint $table): void {
            $table->dropColumn('email');
        });
    }
};
