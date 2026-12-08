<?php

return [

    'paths' => ['api/*','*'],

    'allowed_methods' => ['*'],

    // Only the Next.js frontend (set FRONTEND_URL in .env)
    'allowed_origins' => [env('FRONTEND_URL', 'http://localhost:3000')],

    'allowed_origins_patterns' => [],

    'allowed_headers' => ['*'],

    'exposed_headers' => [],

    'max_age' => 0,

    // ❗ مهم جدًا تخليها false
    'supports_credentials' => false,

];