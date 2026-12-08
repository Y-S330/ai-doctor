<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Models\User;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Hash;

class ForgotPasswordController extends Controller
{
    // ✅ Step 1: send reset link
    public function sendResetLink(Request $request)
    {
        $request->validate([
            'email' => 'required|email'
        ]);

        $user = User::where('email', $request->email)->first();

        if (!$user) {
            return response()->json([
                'error' => 'Email not found'
            ], 404);
        }

        $token = sha1($user->email);
        $resetUrl = env('FRONTEND_URL', 'http://localhost:3000') . "/reset-password?token={$token}";

        Mail::html("
        <html>
        <body style='margin:0; padding:0; background:#0f172a;'>

        <div style='font-family:Arial; text-align:center; padding:40px; background:#0f172a; color:#e5e7eb;'>

            <img src='https://b.top4top.io/p_37717ecby1.png'
                 style='width:100%; max-width:600px; border-radius:12px; margin-bottom:25px;'>

            <h2 style='color:#60a5fa;'>Reset Your Password 🔐</h2>

            <p style='color:#cbd5f5; font-size:16px;'>
                Click the button below to reset your password in <strong>Ai Doctor</strong>
            </p>

            <br>

            <a href='{$resetUrl}' style='
                background:#3b82f6;
                color:#ffffff;
                padding:14px 30px;
                text-decoration:none;
                font-size:16px;
                font-weight:bold;
                border-radius:8px;
                display:inline-block;
            '>
                Reset Password
            </a>

            <br><br>

            <p style='color:#94a3b8; font-size:14px;'>
                If you didn't request this, ignore this email.
            </p>

            <p style='color:#60a5fa; font-weight:bold;'>
                💙 Ai Doctor Team
            </p>

        </div>

        </body>
        </html>
        ", function ($message) use ($user) {
            $message->to($user->email)
                    ->subject('Reset Your Password - Ai Doctor');
        });

        return response()->json([
            'message' => 'Reset link sent successfully'
        ]);
    }

    // ✅ Step 2: reset password
    public function reset(Request $request)
    {
        $request->validate([
            'token' => 'required',
            'password' => 'required|min:8|confirmed'
        ]);

        $user = User::whereRaw('sha1(email) = ?', [$request->token])->first();

        if (!$user) {
            return response()->json([
                'error' => 'Invalid token'
            ], 400);
        }

        $user->password = Hash::make($request->password);
        $user->save();

        return response()->json([
            'message' => 'Password reset successfully'
        ]);
    }
}