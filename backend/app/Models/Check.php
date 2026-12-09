<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** One saved symptom check (see the create_checks_table migration). */
class Check extends Model
{
    protected $fillable = [
        'lang', 'symptoms', 'result', 'model_version', 'top_condition', 'confidence_level', 'urgency',
    ];

    protected function casts(): array
    {
        return [
            'symptoms' => 'array',
            'result' => 'array',
        ];
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    /**
     * The columns to save for one ML API answer.
     * LINKED: field names of the /predict answer in ml-api/main.py.
     */
    public static function columnsFrom(array $result, string $lang): array
    {
        return [
            'lang' => $lang,
            'symptoms' => array_column($result['matched'], 'id'),
            'result' => $result,
            'model_version' => $result['model_version'],
            'top_condition' => $result['predictions'][0]['id'],
            'confidence_level' => $result['confidence_level'],
            'urgency' => $result['urgency']['level'],
        ];
    }
}
