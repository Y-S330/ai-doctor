<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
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
