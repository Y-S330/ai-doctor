<?php

use Illuminate\Support\Facades\Route;

// The API lives under /api (routes/api.php). The root only says what this server is, for anyone who opens it.
// LINKED: tests/Feature/HomeTest.php
Route::get('/', fn () => response()->json([
    'name' => 'AI Doctor API',
    'website' => config('app.frontend_url'),
]));
