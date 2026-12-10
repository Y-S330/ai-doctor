{{-- Sent by App\Services\AuthMailer::sendPasswordReset. English first, then the same text in Arabic. --}}
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0; padding:0; background:#0f172a;">
<div style="font-family:Arial, Tahoma, sans-serif; text-align:center; padding:40px; background:#0f172a; color:#e5e7eb;">

    {{-- Our own logo from the website (FRONTEND_URL). Gmail refused to send these emails while the
         picture came from a free image-sharing site (top4top), which spam filters distrust. --}}
    <img src="{{ rtrim(config('app.frontend_url'), '/') }}/images/logo.jpeg" alt="AI Doctor"
         style="width:120px; max-width:40%; border-radius:12px; margin-bottom:25px;">

    <h2 style="color:#60a5fa;">Reset your password 🔐</h2>
    <p style="color:#cbd5f5; font-size:16px;">Click the button below to choose a new password for <strong>AI Doctor</strong>.</p>

    <div dir="rtl" lang="ar">
        <h2 style="color:#60a5fa;">إعادة تعيين كلمة المرور 🔐</h2>
        <p style="color:#cbd5f5; font-size:16px;">اضغط على الزر بالأسفل لاختيار كلمة مرور جديدة لحسابك في <strong>AI Doctor</strong>.</p>
    </div>

    <br>

    <a href="{{ $link }}" style="background:#3b82f6; color:#ffffff; padding:14px 30px; text-decoration:none; font-size:16px; font-weight:bold; border-radius:8px; display:inline-block;">
        Reset Password | إعادة التعيين
    </a>

    <br><br>

    {{-- LINKED: the code's lifetime is config/auth.php passwords.users.expire (60 minutes). --}}
    <p style="color:#94a3b8; font-size:14px;">This link expires in 60 minutes. If you didn't ask for this, ignore this email.</p>
    <p dir="rtl" lang="ar" style="color:#94a3b8; font-size:14px;">ينتهي هذا الرابط بعد 60 دقيقة. إذا لم تطلب ذلك، تجاهل هذه الرسالة.</p>

    <p style="color:#60a5fa; font-weight:bold;">💙 AI Doctor</p>
</div>
</body>
</html>
