<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/** POST /api/checks - the symptoms to check. Limits match the ML API (LINKED: ml-api/main.py SymptomsIn). */
class StoreCheckRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'symptoms' => 'required|array|min:1|max:50',
            'symptoms.*' => 'required|string|max:100',
            'lang' => 'nullable|in:en,ar',
        ];
    }
}
