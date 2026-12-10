<?php

namespace Tests\Feature;

use App\Http\Controllers\AuthController;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

/** "Continue as guest" (LINKED: AuthController@guest): no email, works at once, limited, gone after 24 hours. */
class GuestTest extends TestCase
{
    use RefreshDatabase;

    private function startGuest(): array
    {
        return $this->postJson('/api/guest')->assertStatus(201)->json();
    }

    public function test_a_guest_can_use_the_site_without_an_email(): void
    {
        $this->fakeMlApi();
        $guest = $this->startGuest();

        $this->assertNotEmpty($guest['token']);
        $this->assertTrue($guest['user']['is_guest']);
        $this->assertStringEndsWith('@guest.invalid', $guest['user']['email']);

        $headers = ['Authorization' => 'Bearer ' . $guest['token']];
        $this->getJson('/api/user', $headers)->assertOk()->assertJsonPath('is_guest', true);
        $this->postJson('/api/checks', ['symptoms' => ['fever', 'cough'], 'lang' => 'en'], $headers)->assertStatus(201);
        $this->getJson('/api/checks', $headers)->assertOk()->assertJsonCount(1, 'data');
    }

    public function test_the_guest_sign_in_ends_after_24_hours(): void
    {
        $guest = $this->startGuest();
        $headers = ['Authorization' => 'Bearer ' . $guest['token']];

        $this->travel(AuthController::GUEST_HOURS)->hours();
        $this->travel(1)->minutes();
        $this->getJson('/api/user', $headers)->assertStatus(401);
    }

    public function test_old_guests_and_their_checks_are_removed_when_a_new_guest_starts(): void
    {
        $this->fakeMlApi();
        $old = $this->startGuest();
        $this->postJson('/api/checks', ['symptoms' => ['fever'], 'lang' => 'en'], ['Authorization' => 'Bearer ' . $old['token']])
            ->assertStatus(201);
        $normal = User::factory()->create(); // real accounts are never touched

        $this->travel(AuthController::GUEST_HOURS + 1)->hours();
        $this->startGuest();

        $this->assertDatabaseMissing('users', ['id' => $old['user']['id']]);
        $this->assertDatabaseCount('checks', 0);
        $this->assertDatabaseHas('users', ['id' => $normal->id]);
        $this->assertSame(1, User::where('is_guest', true)->count());
    }

    public function test_a_guest_cannot_change_the_profile_or_get_emails(): void
    {
        $guest = $this->startGuest();
        $headers = ['Authorization' => 'Bearer ' . $guest['token']];

        $this->putJson('/api/profile', ['name' => 'Someone'], $headers)->assertStatus(403);
        $this->postJson('/api/forgot-password', ['email' => $guest['user']['email']])->assertOk();

        // Mail goes to the test "array" mailer (phpunit.xml): nothing was sent to the guest address.
        $sentTo = collect(Mail::mailer()->getSymfonyTransport()->messages())
            ->flatMap(fn ($sent) => $sent->getEnvelope()->getRecipients())
            ->map(fn ($address) => $address->getAddress());
        $this->assertNotContains($guest['user']['email'], $sentTo->all());
    }

    public function test_ending_the_guest_session_deletes_it_without_a_password(): void
    {
        $guest = $this->startGuest();

        $this->deleteJson('/api/user', [], ['Authorization' => 'Bearer ' . $guest['token']])->assertOk();

        $this->assertDatabaseMissing('users', ['id' => $guest['user']['id']]);
        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_a_normal_account_still_needs_its_password_to_be_deleted(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->deleteJson('/api/user', [])->assertStatus(422);
        $this->assertDatabaseHas('users', ['id' => $user->id]);
    }
}
