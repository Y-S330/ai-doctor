<?php

namespace App\Http\Controllers;

use App\Models\Chat;
use App\Models\Message;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class ChatController extends Controller
{
    private function aiUrl(): string
    {
        return rtrim(config('services.ml_api.url'), '/') . '/predict';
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

        try {
            $userMessage = $chat->messages()->create([
                'sender' => 'user',
                'message' => $request->message,
            ]);

            $aiResult = $this->botReply($request->message, $request->lang ?? 'en');

            $botMessage = $chat->messages()->create([
                'sender' => 'bot',
                'message' => json_encode($aiResult, JSON_UNESCAPED_UNICODE),
            ]);

            return response()->json([
                'status' => true,
                'user_message' => $userMessage,
                'prediction' => $aiResult,
                'bot_message' => $botMessage,
            ]);
        } catch (\Throwable $e) {
            report($e);

            return response()->json([
                'status' => false,
                'error' => 'The prediction service is unavailable. Please try again.',
            ], 502);
        }
    }

    public function getMessages(Request $request, int $id)
    {
        $chat = $request->user()->chats()->findOrFail($id);

        return response()->json([
            'status' => true,
            'messages' => $chat->messages()->orderBy('created_at')->get(),
        ]);
    }

    public function testAiConnection()
    {
        try {
            $response = Http::timeout(20)->post($this->aiUrl(), [
                'symptoms' => ['headache', 'high_fever'],
            ]);

            return response()->json([
                'status' => $response->status(),
                'success' => $response->successful(),
            ]);
        } catch (\Throwable $e) {
            return response()->json(['status' => false, 'success' => false], 502);
        }
    }

    private function botReply(string $message, string $lang = 'en'): array
    {
        $symptoms = array_values(array_filter(array_map('trim', explode(',', $message))));

        // ml-api returns Arabic text itself when lang=ar (no online translation needed)
        $response = Http::timeout(20)->post($this->aiUrl(), [
            'symptoms' => $symptoms,
            'lang' => $lang,
        ]);

        if (!$response->successful()) {
            throw new \RuntimeException('AI Error: ' . $response->status() . ' - ' . $response->body());
        }

        return $response->json();
    }
}
