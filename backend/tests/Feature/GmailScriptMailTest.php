<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\AuthMailer;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Facades\Http;
use RuntimeException;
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
            && str_contains($request['html'], '/verify-email?verify=')
            // Pictures only from our own website: Gmail refused emails with a free image-host picture.
            && str_contains($request['html'], '/images/logo.jpeg')
            && ! str_contains($request['html'], 'top4top'));
    }

    public function test_a_refusal_from_the_script_is_reported_not_crashed(): void
    {
        Http::fake([self::SCRIPT => Http::response(['ok' => false, 'note' => 'wrong key'])]);
        $user = User::factory()->unverified()->create();

        // AuthMailer catches the failure, so sign-up still answers and the user can ask for a resend.
        // The log names the script's reason. LINKED: GmailScriptTransport::doSend.
        Exceptions::fake();
        $this->assertFalse(app(AuthMailer::class)->sendVerification($user));
        Exceptions::assertReported(fn (RuntimeException $e) => str_contains($e->getMessage(), 'HTTP 200: wrong key'));
    }

    public function test_a_google_page_instead_of_an_answer_is_logged_as_text(): void
    {
        // E.g. the script is not open to "Anyone": Google sends a page, not the script's JSON.
        Http::fake([self::SCRIPT => Http::response('<html><body><p>Sign in to continue</p></body></html>')]);
        $user = User::factory()->unverified()->create();

        Exceptions::fake();
        $this->assertFalse(app(AuthMailer::class)->sendVerification($user));
        Exceptions::assertReported(fn (RuntimeException $e) => str_contains($e->getMessage(), 'HTTP 200: Sign in to continue'));
    }
}
