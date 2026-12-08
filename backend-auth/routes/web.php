<?php

use Illuminate\Support\Facades\Route;
use App\Models\User;

Route::get('/', function () {
    return ['Laravel' => app()->version()];
});


// ✅ Email Verification (NEW - token system)
Route::get('/email/verify', function () {

    $token = request()->query('token');

    // ❌ مفيش token
    if (!$token) {
        return redirect(env('FRONTEND_URL', 'http://localhost:3000') . '/verify-email?error=true');
    }

    // 🔥 نجيب اليوزر من التوكن
    $user = User::whereRaw('sha1(email) = ?', [$token])->first();

    // ❌ توكن غلط
    if (!$user) {
        return redirect(env('FRONTEND_URL', 'http://localhost:3000') . '/verify-email?error=true');
    }

    // ✅ تفعيل الإيميل
    if (!$user->hasVerifiedEmail()) {
        $user->markEmailAsVerified();
    }

    // ✅ نجاح
    return redirect(env('FRONTEND_URL', 'http://localhost:3000') . '/verify-email?success=true');

});