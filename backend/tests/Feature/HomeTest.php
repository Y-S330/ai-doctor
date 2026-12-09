<?php

namespace Tests\Feature;

use App\Providers\AppServiceProvider;
use Illuminate\Http\Middleware\TrustProxies;
use Tests\TestCase;

/** The server's root address, and the TRUSTED_PROXIES setting. */
class HomeTest extends TestCase
{
    protected function tearDown(): void
    {
        TrustProxies::flushState();   // the proxy setting is global: never leak it into other tests
        parent::tearDown();
    }

    public function test_root_says_what_this_is(): void
    {
        // LINKED: routes/web.php
        $this->getJson('/')->assertOk()->assertJsonPath('name', 'AI Doctor API');
    }

    public function test_trusted_proxies_setting_is_applied(): void
    {
        // No setting: a forwarded "https" from an unknown proxy is not believed (no HSTS on plain http).
        $this->get('/up', ['X-Forwarded-Proto' => 'https'])->assertHeaderMissing('Strict-Transport-Security');

        // TRUSTED_PROXIES=*: it is believed. LINKED: AppServiceProvider::boot, config/app.php 'trusted_proxies'.
        config(['app.trusted_proxies' => '*']);
        (new AppServiceProvider($this->app))->boot();
        $this->get('/up', ['X-Forwarded-Proto' => 'https'])->assertHeader('Strict-Transport-Security');
    }
}
