<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/** Symptom checks and history: saving, listing, viewing, deleting, ownership and ML API errors. */
class CheckTest extends TestCase
{
    use RefreshDatabase;

    private function newCheck(User $user, array $symptoms = ['burning when peeing', 'peeing often'])
    {
        return $this->actingAs($user)->postJson('/api/checks', ['symptoms' => $symptoms, 'lang' => 'en']);
    }

    public function test_login_is_required(): void
    {
        $this->postJson('/api/checks', ['symptoms' => ['fever']])->assertStatus(401);
        $this->getJson('/api/checks')->assertStatus(401);
        $this->deleteJson('/api/checks')->assertStatus(401);
    }

    public function test_a_check_is_saved_with_the_full_answer(): void
    {
        $this->fakeMlApi();
        $user = User::factory()->create();

        $response = $this->newCheck($user)->assertStatus(201);

        $response->assertJsonPath('data.result.predictions.0.id', 'urinary tract infection')
            ->assertJsonPath('data.symptoms', ['painful urination', 'frequent urination', 'suprapubic pain'])
            ->assertJsonPath('data.model_version', $this->mlPredictAnswer()['model_version']);
        $this->assertDatabaseHas('checks', [
            'user_id' => $user->id,
            'top_condition' => 'urinary tract infection',
            'confidence_level' => 'medium',
            'urgency' => 'see_doctor',
        ]);
        Http::assertSent(fn ($request) => str_ends_with($request->url(), '/predict')
            && $request['symptoms'] === ['burning when peeing', 'peeing often'] && $request['lang'] === 'en');
    }

    public function test_input_is_validated(): void
    {
        $user = User::factory()->create();
        $this->actingAs($user);

        $this->postJson('/api/checks', [])->assertStatus(422)->assertJsonValidationErrors('symptoms');
        $this->postJson('/api/checks', ['symptoms' => []])->assertStatus(422);
        $this->postJson('/api/checks', ['symptoms' => array_fill(0, 51, 'fever')])->assertStatus(422);
        $this->postJson('/api/checks', ['symptoms' => [str_repeat('x', 101)]])->assertStatus(422);
        $this->postJson('/api/checks', ['symptoms' => ['fever'], 'lang' => 'fr'])->assertStatus(422);
        $this->assertDatabaseCount('checks', 0);
    }

    public function test_unrecognised_symptoms_give_a_clear_message_and_save_nothing(): void
    {
        Http::fake(['*/predict' => Http::response(
            json_decode(file_get_contents(base_path('tests/Fixtures/ml_predict_400.json')), true), 400)]);
        $user = User::factory()->create();

        $this->newCheck($user, ['blorp'])
            ->assertStatus(422)
            ->assertJsonPath('invalid_symptoms', ['blorp'])
            ->assertJsonStructure(['message']);
        $this->assertDatabaseCount('checks', 0);
    }

    public function test_ml_api_down_gives_503_and_saves_nothing(): void
    {
        Http::fake(fn () => throw new ConnectionException('connection refused'));
        $user = User::factory()->create();

        $this->newCheck($user)
            ->assertStatus(503)
            ->assertJsonPath('message', 'The prediction service is unavailable. Please try again.');
        $this->assertDatabaseCount('checks', 0);
    }

    public function test_ml_api_error_gives_503(): void
    {
        Http::fake(['*/predict' => Http::response('Internal Server Error', 500)]);

        $this->newCheck(User::factory()->create())->assertStatus(503);
    }

    public function test_history_lists_own_checks_newest_first(): void
    {
        $this->fakeMlApi();
        $me = User::factory()->create();
        $other = User::factory()->create();
        $first = $this->newCheck($me)->json('data.id');
        $second = $this->newCheck($me)->json('data.id');
        $this->newCheck($other);

        $list = $this->actingAs($me)->getJson('/api/checks')->assertOk();

        $this->assertSame([$second, $first], array_column($list->json('data'), 'id'));
        $list->assertJsonPath('data.0.top_condition.id', 'urinary tract infection')
            ->assertJsonPath('data.0.urgency.level', 'see_doctor')
            ->assertJsonPath('meta.total', 2);
    }

    public function test_view_own_check_but_not_someone_elses(): void
    {
        $this->fakeMlApi();
        $me = User::factory()->create();
        $other = User::factory()->create();
        $mine = $this->newCheck($me)->json('data.id');
        $theirs = $this->newCheck($other)->json('data.id');

        $this->actingAs($me)->getJson("/api/checks/$mine")->assertOk()->assertJsonPath('data.id', $mine);
        $this->actingAs($me)->getJson("/api/checks/$theirs")->assertStatus(404);
        $this->actingAs($me)->deleteJson("/api/checks/$theirs")->assertStatus(404);
        $this->assertDatabaseHas('checks', ['id' => $theirs]);
    }

    public function test_delete_one_check(): void
    {
        $this->fakeMlApi();
        $me = User::factory()->create();
        $keep = $this->newCheck($me)->json('data.id');
        $remove = $this->newCheck($me)->json('data.id');

        $this->actingAs($me)->deleteJson("/api/checks/$remove")->assertOk();

        $this->assertDatabaseMissing('checks', ['id' => $remove]);
        $this->assertDatabaseHas('checks', ['id' => $keep]);
    }

    public function test_delete_whole_history_only_touches_own_checks(): void
    {
        $this->fakeMlApi();
        $me = User::factory()->create();
        $other = User::factory()->create();
        $this->newCheck($me);
        $this->newCheck($me);
        $this->newCheck($other);

        $this->actingAs($me)->deleteJson('/api/checks')->assertOk()->assertJsonPath('deleted', 2);

        $this->assertSame(0, $me->checks()->count());
        $this->assertSame(1, $other->checks()->count());
    }

    public function test_profile_counts_checks(): void
    {
        $this->fakeMlApi();
        $me = User::factory()->create();
        $this->newCheck($me);
        $this->newCheck($me);

        $this->actingAs($me)->getJson('/api/user')->assertOk()->assertJsonPath('analysesCompleted', 2);
    }

    public function test_deleting_the_account_deletes_its_checks(): void
    {
        $this->fakeMlApi();
        $me = User::factory()->create();   // factory password is "password"
        $this->newCheck($me);

        $this->actingAs($me)->deleteJson('/api/user', ['password' => 'password'])->assertOk();

        $this->assertDatabaseCount('checks', 0);
    }

    public function test_next_question_passes_through(): void
    {
        $this->fakeMlApi();

        $this->actingAs(User::factory()->create())
            ->postJson('/api/checks/next-question', ['symptoms' => ['cough'], 'asked' => ['ear pain'], 'lang' => 'en'])
            ->assertOk()
            ->assertJsonPath('symptom.id', 'fever');
        Http::assertSent(fn ($request) => str_ends_with($request->url(), '/next-question')
            && $request['asked'] === ['ear pain']);
    }
}
