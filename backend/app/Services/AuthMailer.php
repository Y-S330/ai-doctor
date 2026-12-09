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

    /**
     * Signed, expiring link (Laravel signed URLs) instead of a guessable token.
     * LINKED: "expires in 60 minutes" in resources/views/emails/verify.blade.php, and the website's
     * "The link works for 60 minutes" (verifySentAfter in frontend/src/app/i18n/en.json and ar.json).
     */
    public function sendVerification(User $user): bool
    {
        $apiUrl = URL::temporarySignedRoute(
            'verification.verify',
            now()->addMinutes(60),
            ['id' => $user->getKey(), 'hash' => sha1($user->getEmailForVerification())]
        );

        $link = $this->frontendUrl() . '/verify-email?verify=' . urlencode($apiUrl);

        return $this->send($user, 'Verify your email | تأكيد البريد الإلكتروني - AI Doctor',
            view('emails.verify', ['name' => $user->name, 'link' => $link])->render());
    }

    /** Uses Laravel's password broker: random token, stored hashed, expires (config/auth.php). */
    public function sendPasswordReset(User $user): bool
    {
        $token = Password::broker()->createToken($user);

        $link = $this->frontendUrl() . '/reset-password?' . http_build_query([
            'token' => $token,
            'email' => $user->email,
        ]);

        return $this->send($user, 'Reset your password | إعادة تعيين كلمة المرور - AI Doctor',
            view('emails.reset', ['link' => $link])->render());
    }

    /**
     * A mail server failure must not turn into a 500 after the user was already
     * created. Log it and let the caller decide; the user can ask for a resend.
     */
    private function send(User $user, string $subject, string $html): bool
    {
        try {
            Mail::html($html, fn ($m) => $m->to($user->email)->subject($subject));
            return true;
        } catch (\Throwable $e) {
            report($e);
            return false;
        }
    }
}
