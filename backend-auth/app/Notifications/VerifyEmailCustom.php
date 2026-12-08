<?php

namespace App\Notifications;

use Illuminate\Auth\Notifications\VerifyEmail as BaseVerifyEmail;
use Illuminate\Notifications\Messages\MailMessage;

class VerifyEmailCustom extends BaseVerifyEmail
{
    protected function buildMailMessage($url)
    {
        return (new MailMessage)
            ->subject('Verify Your Email - Ai Doctor')

            ->view('vendor.mail.html.message', [
                'slot' => "
                <h2 style='text-align:center; color:#1e3a8a;'>Welcome to Ai Doctor 👋</h2>

                <p style='text-align:center; color:#555;'>
                Please confirm your email to activate your account and start using our services.
                </p>

                <br>

                <div style='text-align:center;'>
                    <a href='{$url}' style='
                        background: linear-gradient(135deg, #3b82f6, #1e3a8a);
                        color:#fff;
                        padding:14px 28px;
                        border-radius:10px;
                        text-decoration:none;
                        font-weight:bold;
                    '>
                        Verify Email ✅
                    </a>
                </div>

                <br>

                <p style='text-align:center; color:#888;'>
                If you did not create an account, no further action is required.
                </p>

                <p style='text-align:center;'>
                💙 <strong>Ai Doctor Team</strong>
                </p>
                "
            ]);
    }
}