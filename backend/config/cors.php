<?php

return [

    'paths' => ['api/*'],

    'allowed_methods' => ['*'],

    // Only the Next.js frontend (set FRONTEND_URL in .env). A browser sends its address without a
    // trailing "/", so one typed at the end of FRONTEND_URL is removed (it would block every request).
    'allowed_origins' => [rtrim(env('FRONTEND_URL', 'http://localhost:3000'), '/')],

    'allowed_origins_patterns' => [],

    'allowed_headers' => ['*'],

    'exposed_headers' => [],

    // Browsers may remember the "is this allowed?" answer for 10 minutes instead of asking before
    // every request (saves a round trip, which matters on a slow free host).
    'max_age' => 600,

    // Bearer tokens, not cookies
    'supports_credentials' => false,

];
