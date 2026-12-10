<?php

namespace App\Mail;

use Illuminate\Support\Facades\Http;
use RuntimeException;
use Symfony\Component\Mailer\SentMessage;
use Symfony\Component\Mailer\Transport\AbstractTransport;
use Symfony\Component\Mime\MessageConverter;

/**
 * Sends email through a small Google Apps Script in the owner's Gmail, over HTTPS.
 * Why: free hosts block the normal email ports (SMTP), and free email services will not send from a
 * @gmail.com address without a paid domain. Turned on with MAIL_MAILER=gmail_script (config/mail.php).
 * LINKED: deploy/gmail-script.gs reads exactly these fields (key, to, subject, html) and answers {"ok": true}.
 */
class GmailScriptTransport extends AbstractTransport
{
    public function __construct(private string $url, private string $key)
    {
        parent::__construct();
    }

    protected function doSend(SentMessage $message): void
    {
        $email = MessageConverter::toEmail($message->getOriginalMessage());
        $html = $email->getHtmlBody();

        $response = Http::timeout(30)->asJson()->post($this->url, [
            'key' => $this->key,
            'to' => implode(',', array_map(fn ($address) => $address->getAddress(), $email->getTo())),
            'subject' => $email->getSubject(),
            'html' => is_resource($html) ? stream_get_contents($html) : (string) $html,
        ]);

        // The script answers {"ok": true} only after Gmail accepted the email.
        // Otherwise log its reason: one of the fixed "note" words in deploy/gmail-script.gs (e.g. "wrong key"),
        // or, if Google answered with a page instead, the start of that page's text. Never the key itself.
        if (! $response->successful() || $response->json('ok') !== true) {
            $reason = $response->json('note')
                ?? mb_substr(trim(preg_replace('/\s+/', ' ', strip_tags($response->body()))), 0, 120);
            throw new RuntimeException('The Gmail script did not send the email (HTTP ' . $response->status() . ': ' . $reason . ').');
        }
    }

    public function __toString(): string
    {
        return 'gmail_script';
    }
}
