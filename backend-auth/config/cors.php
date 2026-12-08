<?php

return [

    'paths' => ['api/*','*'],

    'allowed_methods' => ['*'],

    // 🔥 خليها مفتوحة مؤقتًا عشان تحل المشكلة
    'allowed_origins' => ['*'],

    'allowed_origins_patterns' => [],

    'allowed_headers' => ['*'],

    'exposed_headers' => [],

    'max_age' => 0,

    // ❗ مهم جدًا تخليها false
    'supports_credentials' => false,

];