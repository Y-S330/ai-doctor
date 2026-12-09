<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/** POST /api/checks/next-question. Limits match the ML API (LINKED: ml-api/main.py NextQuestionIn). */
class NextQuestionRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'symptoms' => 'required|array|min:1|max:50',
            'symptoms.*' => 'required|string|max:100',
            'asked' => 'nullable|array|max:250',   // symptom ids already asked (answered "no" or skipped)
            'asked.*' => 'string|max:100',
            'lang' => 'nullable|in:en,ar',
        ];
    }
}
