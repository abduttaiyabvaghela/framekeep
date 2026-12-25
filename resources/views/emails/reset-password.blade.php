<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Reset your Framekeep password</title></head>
<body style="font-family:Segoe UI,system-ui,sans-serif;color:#231b38;line-height:1.5;max-width:560px;margin:24px auto;padding:0 16px;">
    <h1 style="font-size:22px;margin:0 0 12px;">Reset your Framekeep password</h1>
    <p>We received a request to reset the password for your Framekeep account. Use the button below to choose a new password:</p>
    <p style="margin:24px 0;">
        <a href="{{ $resetUrl }}" style="display:inline-block;padding:12px 20px;background:#6843d5;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:700;">Reset password</a>
    </p>
    <p style="font-size:14px;color:#6e657f;">This link expires in {{ $expiresMinutes }} minutes. If you did not request a password reset, you can safely ignore this email.</p>
    <p style="font-size:13px;color:#6e657f;word-break:break-all;">Or copy this link into your browser:<br>{{ $resetUrl }}</p>
</body>
</html>
