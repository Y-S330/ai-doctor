<?php

namespace App\Exceptions;

use RuntimeException;

/**
 * A problem with the ML API, turned into a clear JSON answer for the frontend:
 *   422 = none of the symptoms was recognised (a normal user answer, with the ML API's message)
 *   503 = the ML API is down or answered with an error
 * Laravel calls render() and report() by itself when this exception is thrown.
 */
class MlApiException extends RuntimeException
{
    public function __construct(string $message, private int $status = 503, private array $invalidSymptoms = [])
    {
        parent::__construct($message);
    }

    public static function unavailable(): self
    {
        return new self('The prediction service is unavailable. Please try again.');
    }

    public function render()
    {
        $body = ['message' => $this->getMessage()];
        if ($this->invalidSymptoms) {
            $body['invalid_symptoms'] = $this->invalidSymptoms;
        }

        return response()->json($body, $this->status);
    }

    /**
     * Returning true tells Laravel "already handled, don't log". Outages are logged in
     * App\Services\MlApi with the real cause; "not recognised" is a normal answer, not an error.
     */
    public function report(): bool
    {
        return true;
    }
}
