<?php

namespace App\Http\Controllers;

use App\Models\Check;
use App\Services\MlApi;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * OLDER chat endpoints. The website no longer uses them (it calls /api/checks, CheckController);
 * they stay until the final cleanup, with YS's OK. Each message is also saved as a Check.
 * Known limit: sendMessage splits the message at commas, so symptom ids that contain a comma
 * (e.g. "muscle cramps, contractures, or spasms") do not work here. /api/checks has no such limit.
 */
class ChatController extends Controller
{
    public function __construct(private MlApi $mlApi)
    {
    }

    public function createChat(Request $request)
    {
        $chat = $request->user()->chats()->create();

        return response()->json([
            'status' => true,
            'chat' => $chat,
        ]);
    }

    public function sendMessage(Request $request)
    {
        $request->validate([
            'chat_id' => 'required|integer',
            'message' => 'required|string|max:2000',
            'lang' => 'nullable|in:ar,en',
        ]);

        $chat = $request->user()->chats()->findOrFail($request->chat_id);
        $lang = $request->lang ?? 'en';

        // "fever, headache" -> ["fever", "headache"]. Errors from the ML API become a clear JSON
        // answer by themselves (App\Exceptions\MlApiException), before anything is saved.
        $symptoms = array_values(array_filter(array_map('trim', explode(',', $request->message))));
        $result = $this->mlApi->predict($symptoms, $lang);

        [$userMessage, $botMessage] = DB::transaction(function () use ($request, $chat, $result, $lang) {
            $request->user()->checks()->create(Check::columnsFrom($result, $lang));

            return [
                $chat->messages()->create(['sender' => 'user', 'message' => $request->message]),
                $chat->messages()->create(['sender' => 'bot', 'message' => json_encode($result, JSON_UNESCAPED_UNICODE)]),
            ];
        });

        return response()->json([
            'status' => true,
            'user_message' => $userMessage,
            'prediction' => $result,
            'bot_message' => $botMessage,
        ]);
    }

    public function getMessages(Request $request, int $id)
    {
        $chat = $request->user()->chats()->findOrFail($id);

        return response()->json([
            'status' => true,
            'messages' => $chat->messages()->orderBy('created_at')->get(),
        ]);
    }

    /** GET /api/test-ai - is the ML API reachable? */
    public function testAiConnection()
    {
        $health = $this->mlApi->health();   // 503 JSON answer if it is not

        return response()->json(['success' => true, 'model_version' => $health['model_version']]);
    }
}
