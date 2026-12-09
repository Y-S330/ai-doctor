<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Safe browser headers on every answer. The API only sends JSON, so it may forbid everything else.
 * LINKED: the website sets its own headers in frontend/next.config.ts.
 */
class SecurityHeaders
{
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        $response->headers->set('X-Content-Type-Options', 'nosniff');   // no guessing file types
        $response->headers->set('X-Frame-Options', 'DENY');             // cannot be put in a frame
        $response->headers->set('Referrer-Policy', 'no-referrer');

        if ($request->is('api/*')) {
            // JSON only: no scripts, styles or frames at all.
            $response->headers->set('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
        }

        // Only over HTTPS: tell browsers to always use HTTPS for this site for a year.
        if ($request->isSecure()) {
            $response->headers->set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
        }

        return $response;
    }
}
