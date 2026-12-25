<?php

namespace Tests\Feature;

use App\Mail\ResetPasswordMail;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Foundation\Testing\TestCase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;

class PasswordResetTest extends TestCase
{
    use RefreshDatabase;

    public function test_forgot_and_reset_password_flow_updates_password_and_revokes_tokens(): void
    {
        Mail::fake();
        $user = User::create([
            'email' => 'reset@example.test',
            'password' => Hash::make('old-strong-password'),
        ]);
        $apiToken = $user->createToken('phone', ['library'], now()->addDays(30))->plainTextToken;

        $this->postJson('/api/v1/password/forgot', ['email' => 'missing@example.test'])
            ->assertOk()
            ->assertJsonPath('message', 'If an account exists for that email, a password reset link has been sent.');
        Mail::assertNothingSent();

        $this->postJson('/api/v1/password/forgot', ['email' => 'RESET@example.test'])
            ->assertOk()
            ->assertJsonPath('message', 'If an account exists for that email, a password reset link has been sent.');

        $capturedUrl = null;
        Mail::assertSent(ResetPasswordMail::class, function (ResetPasswordMail $mail) use (&$capturedUrl): bool {
            $capturedUrl = $mail->resetUrl;

            return $mail->hasTo('reset@example.test');
        });
        parse_str((string) parse_url((string) $capturedUrl, PHP_URL_QUERY), $query);
        $this->assertSame('reset@example.test', $query['email']);
        $this->assertNotEmpty($query['reset_token']);

        // Reset succeeds and revokes existing API tokens.
        $this->postJson('/api/v1/password/reset', [
            'email' => $query['email'],
            'token' => $query['reset_token'],
            'password' => 'new-strong-password',
            'password_confirmation' => 'new-strong-password',
        ])->assertOk();

        $this->assertDatabaseCount('personal_access_tokens', 0);
        $this->assertTrue(Hash::check('new-strong-password', $user->refresh()->password));
        $this->assertFalse(Hash::check('old-strong-password', $user->password));

        Auth::forgetGuards();
        $this->withToken($apiToken)->getJson('/api/v1/me')->assertUnauthorized();

        // Old password no longer logs in; new password succeeds.
        $this->postJson('/api/v1/session/login', [
            'email' => $user->email,
            'password' => 'old-strong-password',
        ])->assertUnprocessable();
        $this->postJson('/api/v1/session/login', [
            'email' => $user->email,
            'password' => 'new-strong-password',
        ])->assertOk()->assertJsonPath('user.email', 'reset@example.test');
    }

    public function test_reset_password_rejects_mismatched_invalid_and_reused_tokens(): void
    {
        Mail::fake();
        User::create([
            'email' => 'check@example.test',
            'password' => Hash::make('old-strong-password'),
        ]);

        $this->postJson('/api/v1/password/forgot', ['email' => 'check@example.test'])->assertOk();
        $capturedUrl = null;
        Mail::assertSent(ResetPasswordMail::class, function (ResetPasswordMail $mail) use (&$capturedUrl): bool {
            $capturedUrl = $mail->resetUrl;

            return $mail->hasTo('check@example.test');
        });
        parse_str((string) parse_url((string) $capturedUrl, PHP_URL_QUERY), $query);

        $this->postJson('/api/v1/password/reset', [
            'email' => $query['email'],
            'token' => $query['reset_token'],
            'password' => 'new-strong-password',
            'password_confirmation' => 'different-password',
        ])->assertUnprocessable()->assertJsonValidationErrors('password');

        $this->postJson('/api/v1/password/reset', [
            'email' => $query['email'],
            'token' => 'wrong-token',
            'password' => 'new-strong-password',
            'password_confirmation' => 'new-strong-password',
        ])->assertUnprocessable()->assertJsonValidationErrors('token');

        $this->postJson('/api/v1/password/reset', [
            'email' => $query['email'],
            'token' => $query['reset_token'],
            'password' => 'new-strong-password',
            'password_confirmation' => 'new-strong-password',
        ])->assertOk();

        $this->postJson('/api/v1/password/reset', [
            'email' => $query['email'],
            'token' => $query['reset_token'],
            'password' => 'another-strong-pass',
            'password_confirmation' => 'another-strong-pass',
        ])->assertUnprocessable()->assertJsonValidationErrors('token');
    }

    public function test_forgot_password_throttles_repeat_requests_for_same_account(): void
    {
        Mail::fake();
        User::create([
            'email' => 'throttle@example.test',
            'password' => Hash::make('old-strong-password'),
        ]);

        $this->postJson('/api/v1/password/forgot', ['email' => 'throttle@example.test'])->assertOk();
        $this->postJson('/api/v1/password/forgot', ['email' => 'throttle@example.test'])->assertOk();

        Mail::assertSentCount(1);
    }
}
