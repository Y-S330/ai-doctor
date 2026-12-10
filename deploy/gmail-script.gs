/**
 * AI Doctor: sends the website's emails (verify your address, reset your password) from your Gmail.
 * Free hosts block normal email sending, so the backend hands each email to this script over HTTPS.
 *
 * Set up once (step by step in deploy/README.md):
 *  1. script.google.com -> New project -> paste this file -> Save.
 *  2. Project Settings -> Script properties -> add MAIL_KEY = the same long random text as
 *     MAIL_SCRIPT_KEY on the server.
 *  3. Deploy -> New deployment -> Web app. Execute as: Me. Who has access: Anyone.
 *     Copy the web app address into MAIL_SCRIPT_URL on the server.
 *
 * Safety: it only sends when the key matches, only AI Doctor emails, to one address at a time,
 * and Gmail's own limit (about 100 a day) still applies. Turn it off any time: Deploy -> Manage deployments -> Archive.
 * LINKED: backend/app/Mail/GmailScriptTransport.php sends key, to, subject, html and expects {"ok": true}.
 */
function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    var key = PropertiesService.getScriptProperties().getProperty('MAIL_KEY');
    if (!key || data.key !== key) return answer(false, 'wrong key');
    if (String(data.subject).indexOf('AI Doctor') === -1) return answer(false, 'not an AI Doctor email');
    if (!/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(String(data.to))) return answer(false, 'one address only');
    if (MailApp.getRemainingDailyQuota() < 1) return answer(false, 'daily limit reached');

    MailApp.sendEmail({ to: data.to, subject: data.subject, htmlBody: data.html, name: 'AI Doctor' });
    return answer(true, 'sent');
  } catch (err) {
    console.log(err); return answer(false, 'bad request: ' + err.message);
  }
}

function answer(ok, note) {
  return ContentService.createTextOutput(JSON.stringify({ ok: ok, note: note }))
    .setMimeType(ContentService.MimeType.JSON);
}
