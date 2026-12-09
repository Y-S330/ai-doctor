<?php

namespace App\Http\Controllers;

use App\Http\Requests\NextQuestionRequest;
use App\Http\Requests\StoreCheckRequest;
use App\Http\Resources\CheckResource;
use App\Http\Resources\CheckSummaryResource;
use App\Models\Check;
use App\Services\MlApi;
use Illuminate\Http\Request;

/**
 * Symptom checks and their history. Every query goes through $request->user()->checks(),
 * so a user can only ever see or delete their own checks (someone else's id gives 404).
 */
class CheckController extends Controller
{
    public function __construct(private MlApi $mlApi)
    {
    }

    /** POST /api/checks - ask the model and save the answer. */
    public function store(StoreCheckRequest $request)
    {
        $lang = $request->validated('lang') ?? 'en';
        $result = $this->mlApi->predict($request->validated('symptoms'), $lang);
        $check = $request->user()->checks()->create(Check::columnsFrom($result, $lang));

        return (new CheckResource($check))->response()->setStatusCode(201);
    }

    /** GET /api/checks - the user's history, newest first, 20 per page. */
    public function index(Request $request)
    {
        $checks = $request->user()->checks()->latest()->latest('id')->paginate(20); // LINKED: PAGE_SIZE in frontend src/app/history/page.tsx

        return CheckSummaryResource::collection($checks);
    }

    /** GET /api/checks/{id} */
    public function show(Request $request, int $id)
    {
        return new CheckResource($request->user()->checks()->findOrFail($id));
    }

    /** DELETE /api/checks/{id} */
    public function destroy(Request $request, int $id)
    {
        $request->user()->checks()->findOrFail($id)->delete();

        return response()->json(['message' => 'Check deleted']);
    }

    /** DELETE /api/checks - the whole history. */
    public function destroyAll(Request $request)
    {
        $deleted = $request->user()->checks()->delete();

        return response()->json(['message' => 'History deleted', 'deleted' => $deleted]);
    }

    /** POST /api/checks/next-question - the one extra symptom worth asking about. Nothing is saved. */
    public function nextQuestion(NextQuestionRequest $request)
    {
        return response()->json($this->mlApi->nextQuestion(
            $request->validated('symptoms'),
            $request->validated('asked') ?? [],
            $request->validated('lang') ?? 'en',
        ));
    }
}
