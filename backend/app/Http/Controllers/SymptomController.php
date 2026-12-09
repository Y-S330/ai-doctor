<?php

namespace App\Http\Controllers;

use App\Http\Requests\MatchSymptomsRequest;
use App\Services\MlApi;

/** The symptom list and free-text search, passed through from the (private) ML API. */
class SymptomController extends Controller
{
    public function __construct(private MlApi $mlApi)
    {
    }

    /** GET /api/symptoms - body areas and every symptom in English and Arabic (cached). */
    public function index()
    {
        return response()->json($this->mlApi->symptoms());
    }

    /** POST /api/symptoms/match - free text -> recognised symptoms, for the user to confirm. */
    public function match(MatchSymptomsRequest $request)
    {
        return response()->json($this->mlApi->match($request->validated('text'), $request->validated('lang') ?? 'en'));
    }
}
