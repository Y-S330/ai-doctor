<?php

namespace App\Providers;

use App\Mail\GmailScriptTransport;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Middleware\TrustProxies;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        // Proxies to trust (TRUSTED_PROXIES). Set here, after .env and config are loaded, and before any
        // request reaches the middleware. LINKED: config/app.php 'trusted_proxies', bootstrap/app.php.
        $proxies = config('app.trusted_proxies');
        if ($proxies) {
            TrustProxies::at($proxies === '*' ? '*' : array_map('trim', explode(',', $proxies)));
        }

        // MAIL_MAILER=gmail_script: emails go through the Gmail script (config/mail.php 'gmail_script').
        Mail::extend('gmail_script', fn (array $config) =>
            new GmailScriptTransport((string) $config['script_url'], (string) $config['key'])
        );

        // Account endpoints: 10 requests per minute per IP, counted separately for each endpoint
        // (LINKED: the website shows "too many tries" for a 429, frontend src/components/AuthLayout.tsx)
        RateLimiter::for('auth', fn (Request $request) =>
            Limit::perMinute(10)->by($request->ip() . '|' . $request->route()?->getName() . '|' . $request->path())
        );

        // Public read-only data (symptom list): 60 per minute per IP
        RateLimiter::for('public', fn (Request $request) => Limit::perMinute(60)->by($request->ip()));

        // Predictions, follow-up questions and text search: 30 per minute per logged-in user
        RateLimiter::for('predict', fn (Request $request) =>
            Limit::perMinute(30)->by($request->user()?->id ?: $request->ip())
        );
    }
}
