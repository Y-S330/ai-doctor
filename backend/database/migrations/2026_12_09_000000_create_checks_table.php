<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * One row per symptom check: what the user entered and what the ML API answered.
 * The short columns (top condition, confidence, urgency) make the history list fast;
 * the full answer is kept in `result` so a past check can be shown again exactly.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('checks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('lang', 2);
            $table->json('symptoms');                 // recognised symptom ids, e.g. ["headache", "fever"]
            $table->json('result');                   // full ML API answer (LINKED: ml-api/main.py /predict)
            $table->string('model_version', 50);
            $table->string('top_condition', 150);     // model id of the best guess
            $table->string('confidence_level', 10);   // high | medium | low
            $table->string('urgency', 20);            // self_care | see_doctor | urgent | emergency
            $table->timestamps();

            $table->index(['user_id', 'created_at']); // history list: newest first, per user
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('checks');
    }
};
