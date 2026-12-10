<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

/**
 * Drops the tables of the old chat endpoints, removed in the final cleanup (10 Dec 2026).
 * The website saves symptom checks in the `checks` table instead. Databases made before the
 * cleanup still have these two tables; new ones never get them. The old code and migrations
 * are in ../extra/final-cleanup-2026-12-10/.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::dropIfExists('messages');   // first, because it points to chats
        Schema::dropIfExists('chats');
    }

    public function down(): void
    {
        // Nothing to bring back: the chat endpoints are gone.
    }
};
