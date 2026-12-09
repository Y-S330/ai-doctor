<?php

namespace Tests\Feature;

use Tests\TestCase;

/** Safe browser headers (LINKED: app/Http/Middleware/SecurityHeaders.php). */
class SecurityHeadersTest extends TestCase
{
    public function test_every_answer_has_the_safe_headers(): void
    {
        $this->get('/up')
            ->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('X-Frame-Options', 'DENY')
            ->assertHeader('Referrer-Policy', 'no-referrer')
            ->assertHeaderMissing('Strict-Transport-Security');   // plain http here
    }

    public function test_api_answers_forbid_scripts_and_https_gets_hsts(): void
    {
        $this->getJson('/api/user')   // 401, but the headers are still there
            ->assertStatus(401)
            ->assertHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");

        $this->get('https://localhost/up')
            ->assertHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
}
