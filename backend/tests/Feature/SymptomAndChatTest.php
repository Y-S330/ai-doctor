<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/** Symptom list and search (passed through from the ML API) and the older chat endpoints. */
class SymptomAndChatTest extends TestCase
{
    use RefreshDatabase;

    public function test_symptom_list_is_public_and_cached(): void
    {
        $this->fakeMlApi();

        $this->getJson('/api/symptoms')->assertOk()->assertJsonPath('symptoms.0.id', 'fever');
        $this->getJson('/api/symptoms')->assertOk();

        Http::assertSentCount(1);   // the second answer came from the cache
    }

    public function test_free_text_match_needs_login_and_valid_text(): void
    {
        $this->fakeMlApi();
        $this->postJson('/api/symptoms/match', ['text' => 'fever'])->assertStatus(401);

        $this->actingAs(User::factory()->create());
        $this->postJson('/api/symptoms/match', ['text' => 'fever', 'lang' => 'en'])
            ->assertOk()->assertJsonPath('matched.0.id', 'fever');
        $this->postJson('/api/symptoms/match', ['text' => str_repeat('a', 1001)])->assertStatus(422);
    }

    public function test_chat_message_is_answered_and_saved_in_history(): void
    {
        $this->fakeMlApi();
        $user = User::factory()->create();
        $this->actingAs($user);
        $chatId = $this->postJson('/api/chat/create')->assertOk()->json('chat.id');

        $this->postJson('/api/chat/send', ['chat_id' => $chatId, 'message' => 'burning when peeing, peeing often'])
            ->assertOk()
            ->assertJsonPath('prediction.predictions.0.id', 'urinary tract infection');

        $this->assertSame(1, $user->checks()->count());
        $this->getJson("/api/chat/$chatId/messages")->assertOk()->assertJsonCount(2, 'messages');
        Http::assertSent(fn ($request) => $request['symptoms'] === ['burning when peeing', 'peeing often']);
    }

    public function test_cannot_post_into_someone_elses_chat(): void
    {
        $this->fakeMlApi();
        $owner = User::factory()->create();
        $chatId = $this->actingAs($owner)->postJson('/api/chat/create')->json('chat.id');

        $this->actingAs(User::factory()->create())
            ->postJson('/api/chat/send', ['chat_id' => $chatId, 'message' => 'fever'])
            ->assertStatus(404);
        Http::assertNothingSent();
    }

    public function test_ml_api_health(): void
    {
        $this->fakeMlApi();

        $this->getJson('/api/test-ai')->assertOk()->assertJsonPath('model_version', 'nb-test');
    }
}
