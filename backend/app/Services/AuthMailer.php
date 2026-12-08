<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\URL;

/**
 * Sends the verification and password-reset emails.
 * Links point at the frontend, which then calls this API.
 */
class AuthMailer
{
    private function frontendUrl(): string
    {
        return rtrim(config('app.frontend_url'), '/');
    }

    /** Signed, expiring link (Laravel signed URLs) instead of a guessable token. */
    public function sendVerification(User $user): void
    {
        $apiUrl = URL::temporarySignedRoute(
            'verification.verify',
            now()->addMinutes(60),
            ['id' => $user->getKey(), 'hash' => sha1($user->getEmailForVerification())]
        );

        $link = $this->frontendUrl() . '/verify-email?verify=' . urlencode($apiUrl);

        Mail::html(
            view('emails.verify', ['name' => $user->name, 'link' => $link])->render(),
            fn ($m) => $m->to($user->email)->subject('Verify Your Email - Ai Doctor')
        );
    }

    /** Uses Laravel's password broker: random token, stored hashed, expires (config/auth.php). */
    public function sendPasswordReset(User $user): void
    {
        $token = Password::broker()->createToken($user);

        $link = $this->frontendUrl() . '/reset-password?' . http_build_query([
            'token' => $token,
            'email' => $user->email,
        ]);

        Mail::html(
            view('emails.reset', ['link' => $link])->render(),
            fn ($m) => $m->to($user->email)->subject('Reset Your Password - Ai Doctor')
        );
    }
}
