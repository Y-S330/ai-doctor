<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\ForgotPasswordController;
use App\Models\User;

/*
|--------------------------------------------------------------------------
| API Routes
|--------------------------------------------------------------------------
*/

// ✅ Register & Login
Route::post('/register', [AuthController::class, 'register']);
Route::post('/login', [AuthController::class, 'login']);

// ✅ Forgot Password
Route::post('/forgot-password', [ForgotPasswordController::class, 'sendResetLink']);
Route::post('/reset-password', [ForgotPasswordController::class, 'reset']);


// ✅ Email Verification (عن طريق token - اللي الفرونت محتاجه)
Route::get('/verify', function (Request $request) {

    $token = $request->query('token');

    if (!$token) {
        return response()->json([
            'error' => 'Token is required ❌'
        ], 400);
    }

    // 🔥 نجيب اليوزر عن طريق sha1(email)
    $user = User::all()->first(fn ($u) => hash_equals(sha1($u->email), (string) $token)); // DB-agnostic (SQLite has no sha1); replaced in Step 2

    if (!$user) {
        return response()->json([
            'error' => 'Invalid token ❌'
        ], 400);
    }

    // ✅ تفعيل الإيميل
    if (!$user->hasVerifiedEmail()) {
        $user->markEmailAsVerified();
    }

    return response()->json([
        'message' => 'Email verified successfully ✅'
    ]);
});

// 🔐 Protected Routes
Route::middleware('auth:sanctum')->group(function () {

    // ✅ Get User
    Route::get('/user', function (Request $request) {
        return $request->user();
    });

    // ✅ Logout
    Route::post('/logout', [AuthController::class, 'logout']);

    // ✅ Update Profile
    Route::put('/profile', [AuthController::class, 'updateProfile']);

    // ✅ Delete Account
    Route::delete('/user', [AuthController::class, 'deleteAccount']);
});
