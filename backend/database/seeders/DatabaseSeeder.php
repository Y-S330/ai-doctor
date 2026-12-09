<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * `php artisan db:seed` adds one verified test account (test@example.com, password "password"),
     * but only on a local computer: on the public site a known password would let anyone sign in.
     */
    public function run(): void
    {
        if (!app()->environment('local')) {
            return;
        }

        User::factory()->create([
            'name' => 'Test User',
            'email' => 'test@example.com',
        ]);
    }
}
