<?php

namespace Tests\Feature;

use App\Models\Attendance;
use App\Models\Batch;
use App\Models\Branch;
use App\Models\Course;
use App\Models\Sport;
use App\Models\Student;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AcademySchemaTest extends TestCase
{
    use RefreshDatabase;

    public function test_batch_student_relationship_uses_the_unique_pivot(): void
    {
        [$student, $batch] = $this->makeStudentAndBatch();

        $student->batches()->attach($batch->id);

        $this->assertSame($batch->id, $student->batches()->firstOrFail()->id);
        $this->assertSame($student->id, $batch->students()->firstOrFail()->id);

        $this->expectException(QueryException::class);
        $student->batches()->attach($batch->id);
    }

    public function test_attendance_rejects_duplicate_student_batch_date(): void
    {
        [$student, $batch] = $this->makeStudentAndBatch();
        $attendance = [
            'student_id' => $student->id,
            'batch_id' => $batch->id,
            'attendance_date' => '2026-11-27',
            'status' => 'present',
        ];

        Attendance::create($attendance);

        $this->expectException(QueryException::class);
        Attendance::create($attendance);
    }

    private function makeStudentAndBatch(): array
    {
        $branch = Branch::create(['name' => 'Test Branch']);
        $sport = Sport::create(['name' => 'Test Sport']);
        $course = Course::create([
            'sport_id' => $sport->id,
            'name' => 'Test Course',
            'duration' => '8 weeks',
            'fees' => 100,
        ]);
        $batch = Batch::create([
            'name' => 'Test Batch',
            'sport_id' => $sport->id,
            'course_id' => $course->id,
            'branch_id' => $branch->id,
            'maximum_students' => 10,
        ]);
        $student = Student::create([
            'name' => 'Test Student',
            'branch_id' => $branch->id,
            'admission_date' => '2026-11-27',
        ]);

        return [$student, $batch];
    }
}
