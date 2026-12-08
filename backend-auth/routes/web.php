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
    $user = User::all()->first(fn ($u) => hash_equals(sha1($u->email), (string) $token)); // DB-agnostic (SQLite has no sha1); replaced in Step 2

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