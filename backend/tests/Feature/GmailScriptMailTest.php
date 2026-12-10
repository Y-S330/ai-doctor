<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\AuthMailer;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/** Emails through the Gmail script (MAIL_MAILER=gmail_script). LINKED: app/Mail/GmailScriptTransport.php. */
class GmailScriptMailTest extends TestCase
{
    use RefreshDatabase;

    private const SCRIPT = 'https://script.google.example/exec';

    protected function setUp(): void
    {
        parent::setUp();
        config([
            'mail.default' => 'gmail_script',
            'mail.mailers.gmail_script.script_url' => self::SCRIPT,
            'mail.mailers.gmail_script.key' => 'test-key',
        ]);
    }

    public function test_verification_email_is_handed_to_the_script(): void
    {
        Http::fake([self::SCRIPT => Http::response(['ok' => true, 'note' => 'sent'])]);
        $user = User::factory()->unverified()->create(['email' => 'someone@example.test']);

        $this->assertTrue(app(AuthMailer::class)->sendVerification($user));

        // LINKED: deploy/gmail-script.gs reads key, to, subject and html.
        Http::assertSent(fn (Request $request) => $request->url() === self::SCRIPT
            && $request['key'] === 'test-key'
            && $request['to'] === 'someone@example.test'
            && str_contains($request['subject'], 'AI Doctor')
            && str_contains($request['html'], '/verify-email?verify='));
    }

    public function test_a_refusal_from_the_script_is_reported_not_crashed(): void
    {
        Http::fake([self::SCRIPT => Http::response(['ok' => false, 'note' => 'wrong key'])]);
        $user = User::factory()->unverified()->create();

        // AuthMailer catches the failure, so sign-up still answers and the user can ask for a resend.
        $this->assertFalse(app(AuthMailer::class)->sendVerification($user));
    }
}
