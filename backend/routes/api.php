<?php

use App\Http\Controllers\Api\V1\AttendanceController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\BatchController;
use App\Http\Controllers\Api\V1\BranchController;
use App\Http\Controllers\Api\V1\CourseController;
use App\Http\Controllers\Api\V1\CrmController;
use App\Http\Controllers\Api\V1\DashboardController;
use App\Http\Controllers\Api\V1\EnquiryController;
use App\Http\Controllers\Api\V1\EnquiryFollowUpController;
use App\Http\Controllers\Api\V1\FeeController;
use App\Http\Controllers\Api\V1\PortalController;
use App\Http\Controllers\Api\V1\SetupController;
use App\Http\Controllers\Api\V1\SportController;
use App\Http\Controllers\Api\V1\StudentController;
use App\Http\Controllers\Api\V1\UserController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function (): void {
    Route::get('/setup/status', [SetupController::class, 'status']);
    Route::post('/setup/initial', [SetupController::class, 'store']);
    Route::post('/login', [AuthController::class, 'login'])->middleware(['guest', 'throttle:5,1']);

    Route::get('/public/sports', [SportController::class, 'publicIndex']);
    Route::get('/public/branches', [BranchController::class, 'publicIndex']);
    Route::post('/public/enquiries', [EnquiryController::class, 'storePublic'])->middleware('throttle:5,1');

    Route::middleware('auth:sanctum')->group(function (): void {
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::get('/me', [AuthController::class, 'me']);
        Route::put('/me', [AuthController::class, 'updateProfile']);
        Route::put('/me/password', [AuthController::class, 'changePassword']);

        Route::middleware('role:super_admin,admin')->group(function (): void {
            Route::get('/dashboard', DashboardController::class);
            Route::get('/batches/{batch}/students', [BatchController::class, 'students']);
            Route::post('/batches/{batch}/students', [BatchController::class, 'assignStudents']);
            Route::delete('/batches/{batch}/students/{student}', [BatchController::class, 'removeStudent']);

            Route::post('/enquiries/{enquiry}/convert', [EnquiryController::class, 'convert']);
            Route::get('/attendance/students', [AttendanceController::class, 'students']);
            Route::get('/attendance', [AttendanceController::class, 'index']);
            Route::post('/attendance', [AttendanceController::class, 'store']);
            Route::get('/payments', [FeeController::class, 'payments']);
            Route::get('/fees/{feeRecord}/payments', [FeeController::class, 'paymentsForRecord']);
            Route::post('/fees/{feeRecord}/payments', [FeeController::class, 'recordPayment']);

            Route::apiResource('sports', SportController::class);
            Route::apiResource('branches', BranchController::class);
            Route::apiResource('students', StudentController::class);
            Route::apiResource('enquiries', EnquiryController::class);
            Route::apiResource('courses', CourseController::class);
            Route::apiResource('batches', BatchController::class);
            Route::apiResource('fees', FeeController::class)
                ->except(['destroy'])
                ->parameters(['fees' => 'feeRecord']);
        });

        Route::middleware('role:super_admin')->group(function (): void {
            Route::post('/users/{user}/reset-password', [UserController::class, 'resetPassword']);
            Route::apiResource('users', UserController::class);
        });

        Route::middleware('role:super_admin,admin,enquiry_executive')->prefix('crm')->group(function (): void {
            Route::get('/dashboard', [CrmController::class, 'dashboard']);
            Route::get('/follow-ups', [CrmController::class, 'followUps']);
            Route::get('/enquiries', [EnquiryController::class, 'index']);
            Route::get('/enquiries/{enquiry}', [EnquiryController::class, 'show']);
            Route::patch('/enquiries/{enquiry}', [EnquiryController::class, 'updateCrm']);
            Route::post('/enquiries/{enquiry}/follow-ups', [EnquiryFollowUpController::class, 'store']);
            Route::post('/enquiries/{enquiry}/convert', [EnquiryController::class, 'convert']);
        });

        Route::middleware('role:super_admin,admin')->prefix('crm')->group(function (): void {
            Route::get('/executives', [CrmController::class, 'executives']);
            Route::patch('/enquiries/{enquiry}/assignment', [EnquiryController::class, 'assign']);
        });

        Route::middleware('role:parent')->prefix('portal/parent')->group(function (): void {
            Route::get('/dashboard', [PortalController::class, 'parentDashboard']);
            Route::get('/children/{student}', [PortalController::class, 'parentChild']);
        });

        Route::middleware('role:student')->prefix('portal/student')->group(function (): void {
            Route::get('/dashboard', [PortalController::class, 'studentDashboard']);
        });

        Route::middleware('role:coach')->prefix('portal/coach')->group(function (): void {
            Route::get('/dashboard', [PortalController::class, 'coachDashboard']);
            Route::get('/attendance/students', [AttendanceController::class, 'students']);
            Route::get('/attendance', [AttendanceController::class, 'index']);
            Route::post('/attendance', [AttendanceController::class, 'store']);
        });
    });
});
