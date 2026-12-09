<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\ChatController;
use App\Http\Controllers\CheckController;
use App\Http\Controllers\SymptomController;
use Illuminate\Support\Facades\Route;

// ---------- Public: accounts ----------
Route::middleware('throttle:auth')->group(function () {
    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/login', [AuthController::class, 'login']);
    Route::post('/forgot-password', [AuthController::class, 'forgotPassword']);
    Route::post('/reset-password', [AuthController::class, 'resetPassword']);
    Route::post('/email/resend', [AuthController::class, 'resendVerification']);
});

// Signed + expiring link from the verification email (called by the frontend's /verify-email page)
Route::get('/email/verify/{id}/{hash}', [AuthController::class, 'verifyEmail'])
    ->middleware(['signed', 'throttle:auth'])
    ->name('verification.verify');

// ---------- Public: symptom list for the picker (cached) ----------
Route::get('/symptoms', [SymptomController::class, 'index'])->middleware('throttle:public');

// ---------- Logged-in user ----------
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/user', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::put('/profile', [AuthController::class, 'updateProfile']);
    Route::delete('/user', [AuthController::class, 'deleteAccount']);

    // Symptom checks + history (each user sees only their own)
    Route::middleware('throttle:predict')->group(function () {
        Route::post('/checks', [CheckController::class, 'store']);
        Route::post('/checks/next-question', [CheckController::class, 'nextQuestion']);
        Route::post('/symptoms/match', [SymptomController::class, 'match']);
    });
    Route::get('/checks', [CheckController::class, 'index']);
    Route::get('/checks/{id}', [CheckController::class, 'show'])->whereNumber('id');
    Route::delete('/checks/{id}', [CheckController::class, 'destroy'])->whereNumber('id');
    Route::delete('/checks', [CheckController::class, 'destroyAll']);

    // Older chat endpoints: no longer used by the website, kept until the final cleanup (see ChatController)
    Route::post('/chat/create', [ChatController::class, 'createChat']);
    Route::post('/chat/send', [ChatController::class, 'sendMessage'])->middleware('throttle:predict');
    Route::get('/chat/{id}/messages', [ChatController::class, 'getMessages']);
});

// Is the ML API reachable? (older endpoint, kept until the final cleanup)
Route::get('/test-ai', [ChatController::class, 'testAiConnection'])->middleware('throttle:auth');
