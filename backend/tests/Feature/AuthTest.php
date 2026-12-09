<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\URL;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Accounts: register, login rules, logout, profile and account deletion. Mail goes nowhere (MAIL_MAILER=array). */
class AuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_register_creates_an_unverified_user(): void
    {
        $this->postJson('/api/register', [
            'name' => 'Test', 'email' => 'new@example.test',
            'password' => 'secret123', 'password_confirmation' => 'secret123',
        ])->assertStatus(201)->assertJsonPath('mail_sent', true);

        $user = User::where('email', 'new@example.test')->first();
        $this->assertNull($user->email_verified_at);
        $this->assertTrue(Hash::check('secret123', $user->password));   // stored hashed, not as typed
    }

    public function test_register_is_validated(): void
    {
        $this->postJson('/api/register', ['name' => 'T', 'email' => 'bad', 'password' => 'short'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['email', 'password']);
    }

    public function test_login_rules(): void
    {
        User::factory()->create(['email' => 'ok@example.test']);
        User::factory()->unverified()->create(['email' => 'new@example.test']);

        $this->postJson('/api/login', ['email' => 'ok@example.test', 'password' => 'wrong'])->assertStatus(401);
        $this->postJson('/api/login', ['email' => 'nobody@example.test', 'password' => 'password'])->assertStatus(401);
        $this->postJson('/api/login', ['email' => 'new@example.test', 'password' => 'password'])->assertStatus(403);
        $this->postJson('/api/login', ['email' => 'ok@example.test', 'password' => 'password'])
            ->assertOk()->assertJsonStructure(['token', 'user' => ['id', 'email']])
            ->assertJsonMissingPath('user.password');
    }

    public function test_old_bcrypt_password_still_works_and_is_upgraded(): void
    {
        // An account made before the switch to Argon2id (LINKED: config/hashing.php).
        $user = User::factory()->create(['email' => 'old@example.test']);
        // Written straight to the table, as an old row would already be (the model only accepts new-style hashes).
        DB::table('users')->where('id', $user->id)->update(['password' => password_hash('password', PASSWORD_BCRYPT)]);
        $this->assertStringStartsWith('$2y$', $user->fresh()->password);

        $this->postJson('/api/login', ['email' => 'old@example.test', 'password' => 'password'])->assertOk();
        $this->assertStringStartsWith('$argon2id$', $user->fresh()->password);
        $this->postJson('/api/login', ['email' => 'old@example.test', 'password' => 'password'])->assertOk();
    }

    public function test_new_passwords_use_argon2id(): void
    {
        $this->postJson('/api/register', [
            'name' => 'New', 'email' => 'new@example.test',
            'password' => 'password123', 'password_confirmation' => 'password123',
        ])->assertCreated();
        $this->assertStringStartsWith('$argon2id$', User::where('email', 'new@example.test')->first()->password);
    }

    public function test_token_works_until_logout(): void
    {
        User::factory()->create(['email' => 'ok@example.test']);
        $token = $this->postJson('/api/login', ['email' => 'ok@example.test', 'password' => 'password'])->json('token');

        $this->withToken($token)->getJson('/api/user')->assertOk()->assertJsonPath('email', 'ok@example.test');
        $this->withToken($token)->postJson('/api/logout')->assertOk();

        $this->app['auth']->forgetGuards();   // forget the user remembered from the previous request
        $this->withToken($token)->getJson('/api/user')->assertStatus(401);
    }

    public function test_changing_email_needs_verification_again(): void
    {
        $user = User::factory()->create(['email' => 'old@example.test']);
        Sanctum::actingAs($user);

        $this->putJson('/api/profile', ['email' => 'old@example.test'])->assertOk();
        $this->assertNotNull($user->fresh()->email_verified_at);

        // A new email needs the current password (missing: 422, wrong: 403, right: saved).
        $this->putJson('/api/profile', ['email' => 'changed@example.test'])->assertStatus(422);
        $this->putJson('/api/profile', ['email' => 'changed@example.test', 'current_password' => 'wrong'])->assertStatus(403);
        $this->assertSame('old@example.test', $user->fresh()->email);

        $this->putJson('/api/profile', ['email' => 'changed@example.test', 'current_password' => 'password'])->assertOk();
        $this->assertSame('changed@example.test', $user->fresh()->email);
        $this->assertNull($user->fresh()->email_verified_at);
    }

    public function test_changing_the_password_needs_the_current_one(): void
    {
        $user = User::factory()->create();
        $here = $user->createToken('this device')->plainTextToken;
        $user->createToken('other device');

        $this->withToken($here)->putJson('/api/profile', [
            'password' => 'new-password-1', 'password_confirmation' => 'new-password-1',
        ])->assertStatus(422);

        $this->app['auth']->forgetGuards();
        $this->withToken($here)->putJson('/api/profile', [
            'password' => 'new-password-1', 'password_confirmation' => 'new-password-1',
            'current_password' => 'wrong',
        ])->assertStatus(403);
        $this->assertTrue(Hash::check('password', $user->fresh()->password));

        $this->app['auth']->forgetGuards();
        $this->withToken($here)->putJson('/api/profile', [
            'password' => 'new-password-1', 'password_confirmation' => 'new-password-1',
            'current_password' => 'password',
        ])->assertOk();
        $this->assertTrue(Hash::check('new-password-1', $user->fresh()->password));
        $this->assertSame(1, $user->tokens()->count()); // the other device was signed out

        $this->app['auth']->forgetGuards();
        $this->withToken($here)->getJson('/api/user')->assertOk(); // this device still works
    }

    public function test_email_capitals_do_not_matter(): void
    {
        // LINKED: AuthController::lowercaseEmail
        $this->postJson('/api/register', [
            'name' => 'Ana', 'email' => 'Ana@Example.TEST',
            'password' => 'secret123', 'password_confirmation' => 'secret123',
        ])->assertCreated()->assertJsonPath('user.email', 'ana@example.test');

        $this->postJson('/api/register', [
            'name' => 'Ana again', 'email' => 'ana@example.test',
            'password' => 'secret123', 'password_confirmation' => 'secret123',
        ])->assertStatus(422)->assertJsonValidationErrors('email');

        User::where('email', 'ana@example.test')->first()->markEmailAsVerified();
        $this->postJson('/api/login', ['email' => 'ANA@example.test', 'password' => 'secret123'])->assertOk();
    }

    public function test_verify_link_must_be_signed_correct_and_fresh(): void
    {
        $user = User::factory()->unverified()->create();
        $link = fn (string $email) => URL::temporarySignedRoute(
            'verification.verify', now()->addMinutes(60), ['id' => $user->id, 'hash' => sha1($email)]);
        $real = $link($user->email);

        $this->getJson($real . 'x')->assertStatus(403);                       // signature changed
        $this->getJson($link('someone-else@example.test'))->assertStatus(400); // signed, but for another address

        $this->travel(61)->minutes();
        $this->getJson($real)->assertStatus(403);                              // expired
        $this->travelBack();
        $this->assertNull($user->fresh()->email_verified_at);

        $this->getJson($real)->assertOk();
        $this->assertNotNull($user->fresh()->email_verified_at);
    }

    public function test_password_reset_flow(): void
    {
        $user = User::factory()->unverified()->create(['email' => 'reset@example.test']);
        $user->createToken('old device');

        // Two asks within a minute send only one email (LINKED: AuthController::forgotPassword).
        $this->postJson('/api/forgot-password', ['email' => 'Reset@Example.test'])->assertOk();
        $this->postJson('/api/forgot-password', ['email' => 'reset@example.test'])->assertOk();
        $emails = Mail::mailer()->getSymfonyTransport()->messages();
        $this->assertCount(1, $emails);

        $this->assertSame(1, preg_match('/token=([0-9a-f]{64})/', $emails->first()->getOriginalMessage()->getHtmlBody(), $m));
        $reset = fn (string $token) => $this->postJson('/api/reset-password', [
            'token' => $token, 'email' => 'reset@example.test',
            'password' => 'new-password-1', 'password_confirmation' => 'new-password-1',
        ]);

        $reset('0000')->assertStatus(422);
        $reset($m[1])->assertOk();

        $user->refresh();
        $this->assertTrue(Hash::check('new-password-1', $user->password));
        $this->assertNotNull($user->email_verified_at);   // the link came to their inbox
        $this->assertSame(0, $user->tokens()->count());   // signed out everywhere
        $reset($m[1])->assertStatus(422);                 // a reset code works only once
    }

    public function test_seeder_adds_no_account_outside_a_local_computer(): void
    {
        $this->seed();   // APP_ENV is "testing" here, like "production" on the public site

        $this->assertDatabaseCount('users', 0);
    }

    public function test_deleting_the_account_needs_the_password(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $this->deleteJson('/api/user')->assertStatus(422);
        $this->deleteJson('/api/user', ['password' => 'wrong'])->assertStatus(403);
        $this->deleteJson('/api/user', ['password' => 'password'])->assertOk();
        $this->assertModelMissing($user);
    }
}
