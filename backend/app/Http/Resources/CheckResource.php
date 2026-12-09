<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** One saved check, complete: the full ML API answer, so the result page can show it again. */
class CheckResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'created_at' => $this->created_at,
            'lang' => $this->lang,
            'model_version' => $this->model_version,
            'symptoms' => $this->symptoms,
            'result' => $this->result,
        ];
    }
}
