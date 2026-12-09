<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Facades\Http;

abstract class TestCase extends BaseTestCase
{
    /**
     * A real answer of the ML API's /predict, saved once (tests/Fixtures/ml_predict.json).
     * LINKED: ml-api/main.py - refresh the file if the answer format changes.
     */
    protected function mlPredictAnswer(): array
    {
        return json_decode(file_get_contents(__DIR__ . '/Fixtures/ml_predict.json'), true);
    }

    /** Pretend the ML API is running and answers every /predict with the saved answer. */
    protected function fakeMlApi(): void
    {
        Http::fake([
            '*/predict' => Http::response($this->mlPredictAnswer()),
            '*/next-question' => Http::response(['symptom' => ['id' => 'fever', 'name' => 'Fever'],
                                                 'question' => 'Do you also have: Fever?']),
            '*/match' => Http::response(['matched' => [['input' => 'fever', 'id' => 'fever', 'name' => 'Fever']],
                                         'unknown' => [], 'message' => null]),
            '*/symptoms' => Http::response(['categories' => [], 'symptoms' => [['id' => 'fever']]]),
            '*/health' => Http::response(['status' => 'ok', 'model_version' => 'nb-test']),
        ]);
    }
}
