<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/** POST /api/symptoms/match - free text. Limit matches the ML API (LINKED: ml-api/main.py TextIn). */
class MatchSymptomsRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'text' => 'required|string|max:1000', // LINKED: maxLength in frontend src/app/symptoms/FreeTextBox.tsx
            'lang' => 'nullable|in:en,ar',
        ];
    }
}
