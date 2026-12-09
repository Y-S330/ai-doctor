<?php

/**
 * How passwords are hashed. Argon2id is OWASP's first choice for password storage (memory-hard, so
 * guessing on graphics cards is expensive).
 *
 * Accounts made before the switch still have bcrypt hashes. 'verify' => false lets those still be
 * checked, and AuthController@login re-hashes them with Argon2id at the next sign-in.
 * LINKED: AuthController::login (rehash) and phpunit.xml (lighter settings for tests only).
 */
return [

    'driver' => env('HASH_DRIVER', 'argon2id'),

    'bcrypt' => [
        'rounds' => env('BCRYPT_ROUNDS', 12),
        'verify' => true,
        'limit' => null,
    ],

    'argon' => [
        'memory' => (int) env('ARGON_MEMORY', 65536),   // KiB = 64 MiB per hash
        'threads' => (int) env('ARGON_THREADS', 1),
        'time' => (int) env('ARGON_TIME', 4),
        'verify' => false,   // also accept the old bcrypt hashes (see above)
    ],

    'rehash_on_login' => true,

];
