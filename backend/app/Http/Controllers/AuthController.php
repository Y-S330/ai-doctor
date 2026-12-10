<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Services\AuthMailer;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function __construct(private AuthMailer $mailer)
    {
    }

    /**
     * Emails are saved and looked up in lower case, so "Ana@Mail.com" and "ana@mail.com" are one account
     * and signing in works whatever capitals are typed. Called first in every method that reads an email.
     */
    private function lowercaseEmail(Request $request): void
    {
        if (is_string($request->input('email'))) {
            $request->merge(['email' => Str::lower(trim($request->input('email')))]);
        }
    }

    public function register(Request $request)
    {
        $this->lowercaseEmail($request);
        $data = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|string|email|max:255|unique:users',
            // LINKED: MIN_PASSWORD in frontend src/app/register/RegisterForm.tsx (also used by reset-password)
            'password' => 'required|string|min:8|confirmed',
        ]);

        $user = User::create($data);
        $mailSent = $this->mailer->sendVerification($user);

        return response()->json([
            'message' => $mailSent
                ? 'User registered successfully. Please verify your email.'
                : 'Account created, but the verification email could not be sent. Use "Resend" on the next page.',
            'mail_sent' => $mailSent,
            'user' => $user,
        ], 201);
    }

    public function login(Request $request)
    {
        $this->lowercaseEmail($request);
        $request->validate([
            'email' => 'required|email',
            'password' => 'required',
        ]);

        // Token API: check the password directly instead of starting a web session.
        $user = User::where('email', $request->input('email'))->first();

        // An unknown email still runs one (thrown-away) password check, so the answer takes the same time
        // and cannot reveal which emails have an account.
        // LINKED: frontend src/app/login/LoginForm.tsx shows its own message for 401 and 403.
        if (!$user) {
            $dummy = Cache::rememberForever('auth.dummy_hash.' . config('hashing.driver'), fn () => Hash::make(Str::random(40)));
            Hash::check($request->input('password'), $dummy);
            return response()->json(['error' => 'Invalid credentials', 'message' => 'Invalid credentials'], 401);
        }
        if (!Hash::check($request->input('password'), $user->password)) {
            return response()->json(['error' => 'Invalid credentials', 'message' => 'Invalid credentials'], 401);
        }

        // Older accounts have bcrypt hashes: upgrade to Argon2id now that the password is known.
        // LINKED: config/hashing.php
        if (Hash::needsRehash($user->password)) {
            $user->forceFill(['password' => $request->input('password')])->save();
        }

        if (!$user->hasVerifiedEmail()) {
            return response()->json(['error' => 'Email not verified', 'message' => 'Email not verified'], 403);
        }

        return response()->json([
            'message' => 'Login successful',
            'token' => $user->createToken('auth_token')->plainTextToken,
            'user' => $user,
        ]);
    }

    /** How long a guest session lasts. LINKED: GUEST_HOURS in frontend src/app/profile/ProfilePage.tsx */
    public const GUEST_HOURS = 24;

    /**
     * "Continue as guest": a temporary account with no email or password, so anyone can try the site.
     * The guest can run and keep checks like a normal account; the sign-in works for 24 hours, and guests
     * older than that are removed (with their checks) whenever a new guest starts. A guest cannot change the
     * profile or receive emails (the address ends in .invalid, which never exists).
     * LINKED: frontend src/components/GuestButton.tsx; GUEST_HOURS in frontend src/app/profile/ProfilePage.tsx;
     * the privacy page (privacy6Text) promises the 24 hours.
     */
    public function guest()
    {
        User::where('is_guest', true)
            ->where('created_at', '<', now()->subHours(self::GUEST_HOURS))
            ->each(function (User $old) {
                $old->tokens()->delete();
                $old->delete(); // its checks go too (cascading foreign key)
            });

        $user = new User();
        $user->forceFill([
            'name' => 'Guest',
            'email' => 'guest-' . Str::uuid() . '@guest.invalid',
            'password' => Str::random(40), // never shown, so nobody can sign in with it
            'is_guest' => true,
            'email_verified_at' => now(),
        ])->save();

        return response()->json([
            'message' => 'Guest session started',
            'token' => $user->createToken('guest', ['*'], now()->addHours(self::GUEST_HOURS))->plainTextToken,
            'user' => $user,
        ], 201);
    }

    public function me(Request $request)
    {
        $user = $request->user();

        return response()->json(array_merge($user->toArray(), [
            'analysesCompleted' => $user->checks()->count(),
            'daysActive' => (int) $user->created_at->diffInDays(now()) + 1,
        ]));
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json(['message' => 'Logged out successfully']);
    }

    public function updateProfile(Request $request)
    {
        $user = $request->user();
        if ($user->is_guest) { // LINKED: AuthController@guest; the profile page hides editing for guests
            return response()->json(['error' => 'Guest account', 'message' => 'A guest account cannot be changed. Create an account instead.'], 403);
        }
        $this->lowercaseEmail($request);

        $data = $request->validate([
            'name' => 'sometimes|string|max:255',
            'email' => 'sometimes|email|max:255|unique:users,email,' . $user->id,
            'password' => 'sometimes|string|min:8|confirmed',
            'current_password' => 'nullable|string',
        ]);

        // Only a real change of address needs re-verification (and the password, below).
        $emailChanged = isset($data['email']) && strcasecmp($data['email'], $user->email) !== 0;

        // A new password or a new email needs the current password, so someone using a phone left
        // signed in cannot take the account over (new email + "forgot password" would be enough).
        // Checked before anything is changed. LINKED: frontend src/app/profile/ProfilePage.tsx
        if (isset($data['password']) || $emailChanged) {
            if (empty($data['current_password'])) {
                throw ValidationException::withMessages(['current_password' => ['Enter your current password to make this change.']]);
            }
            if (!Hash::check($data['current_password'], $user->password)) {
                return response()->json(['error' => 'Wrong password', 'message' => 'Wrong password'], 403);
            }
        }

        if (isset($data['name'])) {
            $user->name = $data['name'];
        }

        if ($emailChanged) {
            $user->email = $data['email'];
            $user->email_verified_at = null;
        }

        if (isset($data['password'])) {
            $user->password = $data['password'];
        }

        $user->save();

        if (isset($data['password'])) {
            // Sign out every other device; this one stays signed in.
            $keep = $user->currentAccessToken()?->getKey();
            $user->tokens()->when($keep, fn ($query) => $query->whereKeyNot($keep))->delete();
        }

        if ($emailChanged) {
            $this->mailer->sendVerification($user);
        }

        return response()->json([
            'message' => $emailChanged
                ? 'Profile updated. Please verify your new email address.'
                : 'Profile updated successfully',
            'user' => $user,
        ]);
    }

    public function deleteAccount(Request $request)
    {
        $user = $request->user();

        // A guest has no password to give: "End guest session" deletes it straight away.
        // LINKED: AuthController@guest; frontend src/app/profile/ProfilePage.tsx
        if (!$user->is_guest) {
            $request->validate(['password' => 'required']);
        }

        if (!$user->is_guest && !Hash::check($request->password, $user->password)) {
            return response()->json(['error' => 'Wrong password', 'message' => 'Wrong password'], 403);
        }

        // Everything goes: sign-in tokens, any open password-reset code, then the user
        // (checks are removed by a cascading foreign key).
        // LINKED: the privacy page (frontend src/app/privacy) promises this.
        $user->tokens()->delete();
        Password::broker()->deleteToken($user);
        $user->delete();

        return response()->json(['message' => 'Account deleted successfully']);
    }

    // ---------- Email verification (signed URLs) ----------

    public function verifyEmail(Request $request, string $id, string $hash)
    {
        $user = User::find($id);

        if (!$user || !hash_equals(sha1($user->getEmailForVerification()), $hash)) {
            return response()->json(['message' => 'Invalid verification link'], 400);
        }

        if (!$user->hasVerifiedEmail()) {
            $user->markEmailAsVerified();
        }

        return response()->json(['message' => 'Email verified successfully']);
    }

    public function resendVerification(Request $request)
    {
        $this->lowercaseEmail($request);
        $request->validate(['email' => 'required|email']);

        $user = User::where('email', $request->email)->first();
        if ($user && !$user->hasVerifiedEmail()) {
            $this->mailer->sendVerification($user);
        }

        // Same answer either way, so this can't be used to discover accounts.
        return response()->json(['message' => 'If that account needs verification, a new email has been sent.']);
    }

    // ---------- Password reset (Laravel password broker) ----------

    public function forgotPassword(Request $request)
    {
        $this->lowercaseEmail($request);
        $request->validate(['email' => 'required|email']);

        // At most one reset email per account per minute, so nobody can flood someone's inbox.
        // LINKED: config/auth.php passwords.users.throttle (60 seconds).
        $user = User::where('email', $request->email)->first();
        // Guests have no real address (LINKED: AuthController@guest), so they never get emails.
        if ($user && !$user->is_guest && !Password::broker()->getRepository()->recentlyCreatedToken($user)) {
            $this->mailer->sendPasswordReset($user);
        }

        return response()->json(['message' => 'If that email is registered, a reset link has been sent.']);
    }

    public function resetPassword(Request $request)
    {
        $this->lowercaseEmail($request);
        $request->validate([
            'token' => 'required',
            'email' => 'required|email',
            'password' => 'required|min:8|confirmed', // LINKED: MIN_PASSWORD in frontend RegisterForm.tsx
        ]);

        $status = Password::reset(
            $request->only('email', 'password', 'password_confirmation', 'token'),
            function (User $user, string $password) {
                $user->password = $password;
                // The reset link came to their inbox, which proves the address as well as a verify link does.
                if (!$user->hasVerifiedEmail()) {
                    $user->email_verified_at = now();
                }
                $user->save();
                $user->tokens()->delete(); // log out everywhere
                event(new PasswordReset($user));
            }
        );

        if ($status !== Password::PASSWORD_RESET) {
            throw ValidationException::withMessages(['token' => [__($status)]]);
        }

        return response()->json(['message' => 'Password reset successfully']);
    }
}
