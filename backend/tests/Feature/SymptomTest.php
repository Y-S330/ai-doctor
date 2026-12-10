<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

/** Symptom list and search (passed through from the ML API). */
class SymptomTest extends TestCase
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

    public function test_old_chat_endpoints_and_tables_are_gone(): void
    {
        // Removed in the final cleanup; the website uses /api/checks (old code in ../extra/final-cleanup-2026-12-10).
        $this->actingAs(User::factory()->create());
        $this->postJson('/api/chat/create')->assertNotFound();
        $this->getJson('/api/test-ai')->assertNotFound();
        $this->assertFalse(Schema::hasTable('chats'));
        $this->assertFalse(Schema::hasTable('messages'));
    }
}
