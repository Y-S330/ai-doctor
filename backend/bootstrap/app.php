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

        // Trusted proxies are NOT set here: this code runs before .env is read, so env() would be empty.
        // LINKED: AppServiceProvider::boot() sets them from config/app.php 'trusted_proxies'.
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // API always answers with JSON (e.g. 401 instead of a redirect to a login page)
        $exceptions->shouldRenderJsonWhen(fn (Request $request) => $request->is('api/*'));
    })->create();
