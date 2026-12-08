<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Validator;

class AuthController extends Controller
{
    // ✅ Register
    public function register(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'name' => 'required|string|max:255',
            'email' => 'required|string|email|unique:users',
            'password' => 'required|string|min:8|confirmed',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Validation Error',
                'errors' => $validator->errors()
            ], 422);
        }

        $user = User::create([
            'name' => $request->name,
            'email' => $request->email,
            'password' => Hash::make($request->password),
        ]);

        // 🔥 نفس التوكن اللي الفرونت هيستخدمه
        $token = sha1($user->email);

        // ⚠️ مهم: حط ngrok بدل localhost
        $verificationUrl = "https://brenden-edificatory-gisela.ngrok-free.dev/email/verify?token={$token}";

        // 🔥 Email احترافي
        Mail::html("
        <html>
        <body style='margin:0; padding:0; background:#0f172a;'>

        <div style='font-family:Arial; text-align:center; padding:40px; background:#0f172a; color:#e5e7eb;'>

            <img src='https://i.top4top.io/p_3771pdaa21.png'
                 style='width:100%; max-width:600px; border-radius:12px; margin-bottom:25px;'>

            <h2 style='color:#60a5fa;'>Welcome, {$user->name} 👋</h2>

            <p style='color:#cbd5f5; font-size:16px;'>
                Activate your account in <strong>Ai Doctor</strong>
            </p>

            <br>

            <a href='{$verificationUrl}' style='
                background:#3b82f6;
                color:#ffffff;
                padding:14px 30px;
                text-decoration:none;
                font-size:16px;
                font-weight:bold;
                border-radius:8px;
                display:inline-block;
            '>
                Verify Email
            </a>

            <br><br>

            <p style='color:#94a3b8; font-size:14px;'>
                If you didn’t create this account, ignore this email.
            </p>

            <p style='color:#60a5fa; font-weight:bold;'>
                💙 Ai Doctor Team
            </p>

        </div>

        </body>
        </html>
        ", function ($message) use ($user) {
            $message->to($user->email)
                    ->subject('Verify Your Email - Ai Doctor');
        });

        return response()->json([
            'message' => 'User registered successfully. Please verify your email.',
            'user' => $user
        ], 201);
    }

    // ✅ Login
    public function login(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'email' => 'required|email',
            'password' => 'required',
        ]);

        if ($validator->fails()) {
            return response()->json($validator->errors(), 422);
        }

        if (!Auth::attempt($request->only('email', 'password'))) {
            return response()->json([
                'error' => 'Invalid credentials'
            ], 401);
        }

        $user = Auth::user();

        // ❗ لازم يكون متفعل
        if (!$user->hasVerifiedEmail()) {
            return response()->json([
                'error' => 'Email not verified'
            ], 403);
        }

        $token = $user->createToken('auth_token')->plainTextToken;

        return response()->json([
            'message' => 'Login successful',
            'token' => $token,
            'user' => $user
        ]);
    }

    // ✅ Logout
    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json([
            'message' => 'Logged out successfully'
        ]);
    }

    // ✅ Update Profile
    public function updateProfile(Request $request)
    {
        $user = $request->user();

        $validator = Validator::make($request->all(), [
            'name' => 'sometimes|string|max:255',
            'email' => 'sometimes|email|unique:users,email,' . $user->id,
            'password' => 'sometimes|min:8|confirmed'
        ]);

        if ($validator->fails()) {
            return response()->json($validator->errors(), 422);
        }

        if ($request->has('name')) {
            $user->name = $request->name;
        }

        if ($request->has('email')) {
            $user->email = $request->email;
            $user->email_verified_at = null;

            $token = sha1($user->email);
            $verificationUrl = "http://localhost:3000/verify-email?token={$token}";

            Mail::html("
            <div style='text-align:center; padding:30px; font-family:Arial;'>

                <h2 style='color:#2563eb;'>Hi {$user->name} 👋</h2>

                <p style='color:#555;'>Confirm your new email</p>

                <a href='{$verificationUrl}' style='
                    background:#2563eb;
                    color:#fff;
                    padding:12px 25px;
                    border-radius:6px;
                    text-decoration:none;
                    display:inline-block;
                    margin-top:20px;
                '>
                    Verify Email
                </a>

                <p style='margin-top:20px; color:#888;'>If this wasn't you, ignore this email.</p>

            </div>
            ", function ($message) use ($user) {
                $message->to($user->email)
                        ->subject('Verify Your Email - Ai Doctor');
            });
        }

        if ($request->has('password')) {
            $user->password = Hash::make($request->password);
        }

        $user->save();

        return response()->json([
            'message' => 'Profile updated successfully',
            'user' => $user
        ]);
    }

    // ✅ Delete Account
    public function deleteAccount(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'password' => 'required'
        ]);

        if ($validator->fails()) {
            return response()->json($validator->errors(), 422);
        }

        $user = $request->user();

        if (!Hash::check($request->password, $user->password)) {
            return response()->json([
                'error' => 'Wrong password'
            ], 403);
        }

        $user->tokens()->delete();
        $user->delete();

        return response()->json([
            'message' => 'Account deleted successfully'
        ]);
    }
}