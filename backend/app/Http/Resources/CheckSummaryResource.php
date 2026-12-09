<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * One line of the history list: when, which symptoms, the best guess, confidence and urgency.
 * LINKED: reads fields of the /predict answer saved in `result` (ml-api/main.py).
 * LINKED: the website reads these fields (frontend/src/lib/types.ts CheckSummary).
 */
class CheckSummaryResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $top = $this->result['predictions'][0];

        return [
            'id' => $this->id,
            'created_at' => $this->created_at,
            'lang' => $this->lang,
            'symptoms' => $this->result['valid_symptoms'],
            'top_condition' => ['id' => $top['id'], 'name' => $top['disease'], 'confidence' => $top['confidence']],
            'confidence_level' => $this->confidence_level,
            'urgency' => $this->result['urgency'],
        ];
    }
}
