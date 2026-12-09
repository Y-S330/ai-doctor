<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // CORS is handled by Laravel's built-in HandleCors using config/cors.php
        $middleware->append(\App\Http\Middleware\SecurityHeaders::class);

        // Behind the host's proxy / load balancer: trust only the addresses given in TRUSTED_PROXIES
        // (e.g. "*" on hosts where the app cannot be reached any other way). Empty = trust none, so
        // nobody can fake their IP address (the rate limits use it).
        $proxies = env('TRUSTED_PROXIES');
        if ($proxies) {
            $middleware->trustProxies(at: $proxies === '*' ? '*' : explode(',', $proxies));
        }
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // API always answers with JSON (e.g. 401 instead of a redirect to a login page)
        $exceptions->shouldRenderJsonWhen(fn (Request $request) => $request->is('api/*'));
    })->create();
