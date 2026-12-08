<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\ChatController;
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

// ---------- Logged-in user ----------
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/user', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::put('/profile', [AuthController::class, 'updateProfile']);
    Route::delete('/user', [AuthController::class, 'deleteAccount']);

    // Chats belong to the logged-in user
    Route::post('/chat/create', [ChatController::class, 'createChat']);
    Route::post('/chat/send', [ChatController::class, 'sendMessage'])->middleware('throttle:predict');
    Route::get('/chat/{id}/messages', [ChatController::class, 'getMessages']);
});

Route::get('/test-ai', [ChatController::class, 'testAiConnection'])->middleware('throttle:auth');
