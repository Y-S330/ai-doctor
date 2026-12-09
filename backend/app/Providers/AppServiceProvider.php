<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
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
        // Account endpoints: 10 requests per minute per IP, counted separately for each endpoint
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
