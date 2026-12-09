<?php

namespace App\Services;

use App\Exceptions\MlApiException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

/**
 * The only place that talks to the ML API. The ML API stays private (Phase H);
 * the frontend reaches it through this backend.
 *
 * LINKED: endpoints and answer format of ml-api/main.py. Address and timeout: ML_API_URL / ML_API_TIMEOUT.
 */
class MlApi
{
    public function predict(array $symptoms, string $lang): array
    {
        return $this->call('post', '/predict', ['symptoms' => $symptoms, 'lang' => $lang]);
    }

    public function match(string $text, string $lang): array
    {
        return $this->call('post', '/match', ['text' => $text, 'lang' => $lang]);
    }

    public function nextQuestion(array $symptoms, array $asked, string $lang): array
    {
        return $this->call('post', '/next-question', ['symptoms' => $symptoms, 'asked' => $asked, 'lang' => $lang]);
    }

    /** The symptom list only changes when the model is retrained, so it is cached for an hour. */
    public function symptoms(): array
    {
        return Cache::remember('ml_api.symptoms', now()->addHour(), fn () => $this->call('get', '/symptoms'));
    }

    public function health(): array
    {
        return $this->call('get', '/health');
    }

    private function call(string $method, string $path, array $body = []): array
    {
        try {
            $response = Http::baseUrl(rtrim(config('services.ml_api.url'), '/'))
                ->timeout(config('services.ml_api.timeout'))
                ->acceptJson()
                ->$method($path, $body);
        } catch (ConnectionException $e) {
            report($e);   // logged with the real cause (e.g. ML API not running)
            throw MlApiException::unavailable();
        }

        // 400 from the ML API = none of the symptoms was recognised: pass its message on.
        if ($response->status() === 400) {
            throw $this->notRecognised($response);
        }
        if (!$response->successful()) {
            report(new \RuntimeException("ML API {$path} answered {$response->status()}: " . $response->body()));
            throw MlApiException::unavailable();
        }

        $data = $response->json();
        if (!is_array($data)) {   // not JSON at all: treat it like any other ML API failure
            report(new \RuntimeException("ML API {$path} did not answer with JSON"));
            throw MlApiException::unavailable();
        }

        return $data;
    }

    private function notRecognised(Response $response): MlApiException
    {
        $detail = $response->json('detail');
        $detail = is_array($detail) ? $detail : [];   // FastAPI can also send a plain text detail

        return new MlApiException(
            $detail['message'] ?? 'None of these symptoms was recognised.',
            422,
            $detail['invalid_symptoms'] ?? [],
        );
    }
}
