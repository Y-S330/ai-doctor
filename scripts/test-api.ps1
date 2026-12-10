# End-to-end API test for AI Doctor.
# Needs: backend on :8000 started with MAIL_MAILER=log (emails go to backend/storage/logs/laravel.log),
#        ml-api on :8002.
# Usage: powershell -ExecutionPolicy Bypass -File scripts\test-api.ps1
param(
    [string]$Api = 'http://127.0.0.1:8000',
    [string]$Frontend = 'http://localhost:3000'
)

$ErrorActionPreference = 'Stop'
$log = Join-Path $PSScriptRoot '..\backend\storage\logs\laravel.log'
$script:fail = 0
$H = @{ Origin = $Frontend; Accept = 'application/json' }

function Check($name, $ok, $detail = '') {
    if ($ok) { Write-Host "PASS  $name" -ForegroundColor Green }
    else { Write-Host "FAIL  $name  $detail" -ForegroundColor Red; $script:fail++ }
}

function Call($method, $path, $body = $null, $token = $null) {
    $h = $H.Clone()
    if ($token) { $h.Authorization = "Bearer $token" }
    $p = @{ Uri = "$Api$path"; Method = $method; Headers = $h; UseBasicParsing = $true }
    if ($body) { $p.ContentType = 'application/json; charset=utf-8'; $p.Body = [Text.Encoding]::UTF8.GetBytes(($body | ConvertTo-Json)) }
    try {
        $r = Invoke-WebRequest @p
        $json = $null
        if ($r.Content) { $json = [Text.Encoding]::UTF8.GetString($r.RawContentStream.ToArray()) | ConvertFrom-Json }
        return @{ code = [int]$r.StatusCode; json = $json; cors = $r.Headers['Access-Control-Allow-Origin'] }
    } catch [System.Net.WebException] {
        $resp = $_.Exception.Response
        if (-not $resp) { throw }
        return @{ code = [int]$resp.StatusCode; json = $null; cors = $resp.Headers['Access-Control-Allow-Origin'] }
    }
}

# Decode the quoted-printable mail log and return the last link that matches a pattern
function Last-Link($pattern) {
    $raw = Get-Content $log -Raw -Encoding UTF8
    # Some messages are quoted-printable (soft line breaks, '=' as =3D), some are not.
    # Only undo those two: a blanket =XX decode would corrupt plain 'token=11ab..'.
    $raw = $raw -replace "=\r?\n", ''
    $raw = $raw -replace '=3D', '='
    $raw = $raw -replace '&amp;', '&'
    return ([regex]::Matches($raw, $pattern) | Select-Object -Last 1).Value
}

function Verify-User($email) {
    $link = Last-Link "$([regex]::Escape($Frontend))/verify-email\?verify=[^`"'\s<]+"
    $apiUrl = [uri]::UnescapeDataString(($link -split 'verify=', 2)[1])
    return $apiUrl
}

$pw = 'TestPass123!'
$a = "a.$(Get-Random)@example.test"
$b = "b.$(Get-Random)@example.test"

# --- Register + verify ---
$r = Call POST '/api/register' @{ name = 'User A'; email = $a; password = $pw; password_confirmation = $pw }
Check 'register A (201, CORS)' ($r.code -eq 201 -and $r.cors -eq $Frontend) "code=$($r.code) cors=$($r.cors)"
$verifyA = Verify-User $a
Check 'verification email has signed link' ($verifyA -match '/api/email/verify/\d+/[0-9a-f]{40}\?expires=\d+&signature=[0-9a-f]+') $verifyA

Check 'login before verify is blocked (403)' ((Call POST '/api/login' @{ email = $a; password = $pw }).code -eq 403)

$tampered = $verifyA -replace 'signature=([0-9a-f])', 'signature=0$1'
Check 'tampered signature rejected (403)' ((Call GET ($tampered -replace [regex]::Escape($Api), '')).code -eq 403)
Check 'old sha1 /email/verify?token= gone (404)' ((Call GET "/email/verify?token=abc").code -eq 404)

$v = Call GET ($verifyA -replace [regex]::Escape($Api), '')
Check 'signed verify link works (200)' ($v.code -eq 200) "code=$($v.code)"

Call POST '/api/register' @{ name = 'User B'; email = $b; password = $pw; password_confirmation = $pw } | Out-Null
$verifyB = Verify-User $b
Call GET ($verifyB -replace [regex]::Escape($Api), '') | Out-Null

# --- Login ---
$la = Call POST '/api/login' @{ email = $a; password = $pw }
Check 'login A (200 + token)' ($la.code -eq 200 -and $la.json.token)
$ta = $la.json.token
$tb = (Call POST '/api/login' @{ email = $b; password = $pw }).json.token
# Emails are saved in lower case (LINKED: backend AuthController::lowercaseEmail)
Check 'login with other capitals works (200)' ((Call POST '/api/login' @{ email = $a.ToUpper(); password = $pw }).code -eq 200)
Check 'same email in other capitals cannot register again (422)' ((Call POST '/api/register' @{ name = 'User A'; email = $a.ToUpper(); password = $pw; password_confirmation = $pw }).code -eq 422)

# --- Checks: answers in English and Arabic, and only the owner can see them ---
Check 'check without login is refused (401)' ((Call POST '/api/checks' @{ symptoms = @('fever') }).code -eq 401)

# LINKED: answer format of ml-api/main.py /predict (top 5, confidence level, urgency, disclaimer).
$en = Call POST '/api/checks' @{ symptoms = @('burning when peeing', 'peeing often', 'bladder pain'); lang = 'en' } $ta
$p = $en.json.data.result
Check 'predict EN: UTI + level + disclaimer' ($en.code -eq 201 -and $p.predictions[0].id -eq 'urinary tract infection' -and $p.predictions.Count -eq 5 -and $p.confidence_level -and $p.disclaimer) "$($p.predictions[0].id) $($p.predictions[0].confidence)% $($p.confidence_level)"

$ar = Call POST '/api/checks' @{ symptoms = @('itching', 'skin_rash'); lang = 'ar' } $ta
$topAr = $ar.json.data.result.predictions[0]
Check 'predict AR: Arabic disease + doctor' ($ar.code -eq 201 -and $topAr.disease -match '\p{IsArabic}' -and $topAr.doctor -match '\p{IsArabic}') "$($topAr.disease)"

$eid = $en.json.data.id
Check 'A reads own check (200)' ((Call GET "/api/checks/$eid" $null $ta).code -eq 200)
Check 'B cannot delete A''s check (404)' ((Call DELETE "/api/checks/$eid" $null $tb).code -eq 404)

# --- Checks + history (LINKED: backend CheckController, ml-api /predict) ---
$ck = Call POST '/api/checks' @{ symptoms = @('burning when peeing', 'peeing often'); lang = 'en' } $ta
Check 'new check saved (201, UTI)' ($ck.code -eq 201 -and $ck.json.data.result.predictions[0].id -eq 'urinary tract infection') "code=$($ck.code)"
Check 'unrecognised symptom -> 422' ((Call POST '/api/checks' @{ symptoms = @('blorp') } $ta).code -eq 422)
$hist = Call GET '/api/checks' $null $ta
Check 'history: 3 checks, newest first' ($hist.code -eq 200 -and $hist.json.meta.total -eq 3 -and $hist.json.data[0].id -eq $ck.json.data.id) "total=$($hist.json.meta.total)"
Check 'B cannot read A''s check (404)' ((Call GET "/api/checks/$($ck.json.data.id)" $null $tb).code -eq 404)
$nq = Call POST '/api/checks/next-question' @{ symptoms = @('cough', 'fever') } $ta
Check 'next question suggested' ($nq.code -eq 200 -and $nq.json.symptom.id) "$($nq.json.question)"
Check 'symptom list (244)' ((Call GET '/api/symptoms').json.symptoms.Count -eq 244)
Check 'delete one check (200)' ((Call DELETE "/api/checks/$($ck.json.data.id)" $null $ta).code -eq 200)

# --- Profile ---
$me = Call GET '/api/user' $null $ta
Check 'GET /api/user (analysesCompleted=2)' ($me.code -eq 200 -and $me.json.analysesCompleted -eq 2) "analyses=$($me.json.analysesCompleted)"
$up = Call PUT '/api/profile' @{ name = 'User A2'; email = $a } $ta
$me2 = (Call GET '/api/user' $null $ta).json
Check 'saving profile with same email keeps it verified' ($up.code -eq 200 -and $me2.email_verified_at -and $me2.name -eq 'User A2')

# --- Password reset ---
Check 'forgot password (200)' ((Call POST '/api/forgot-password' @{ email = $a }).code -eq 200)
Check 'forgot password, unknown email (same 200)' ((Call POST '/api/forgot-password' @{ email = 'nobody@example.test' }).code -eq 200)
$resetLink = Last-Link "$([regex]::Escape($Frontend))/reset-password\?token=[0-9a-f]+&email=[^`"'\s<]+"
$q = [System.Web.HttpUtility]::ParseQueryString(([uri]$resetLink).Query)
Check 'reset email has random token' ($q['token'].Length -ge 40) $resetLink
Check 'reset with wrong token fails (422)' ((Call POST '/api/reset-password' @{ token = 'nope'; email = $a; password = 'NewPass123!'; password_confirmation = 'NewPass123!' }).code -eq 422)
$rs = Call POST '/api/reset-password' @{ token = $q['token']; email = $q['email']; password = 'NewPass123!'; password_confirmation = 'NewPass123!' }
Check 'reset with real token (200)' ($rs.code -eq 200) "code=$($rs.code)"
Check 'old token revoked after reset (401)' ((Call GET '/api/user' $null $ta).code -eq 401)
$ta = (Call POST '/api/login' @{ email = $a; password = 'NewPass123!' }).json.token
Check 'login with new password' ([bool]$ta)

# --- Delete account ---
Check 'delete without password (422)' ((Call DELETE '/api/user' $null $tb).code -eq 422)
Check 'delete with wrong password (403)' ((Call DELETE '/api/user' @{ password = 'wrong' } $tb).code -eq 403)
Check 'delete with password (200)' ((Call DELETE '/api/user' @{ password = $pw } $tb).code -eq 200)

# --- Logout ---
Check 'logout (200)' ((Call POST '/api/logout' $null $ta).code -eq 200)
Check 'token dead after logout (401)' ((Call GET '/api/user' $null $ta).code -eq 401)

# --- Continue as guest (LINKED: AuthController@guest) ---
$g = Call POST '/api/guest'
$tg = $g.json.token
Check 'guest sign-in, no email or password (201)' ($g.code -eq 201 -and $tg -and $g.json.user.is_guest) "code=$($g.code)"
Check 'guest can run a check (201)' ((Call POST '/api/checks' @{ symptoms = @('fever', 'cough'); lang = 'en' } $tg).code -eq 201)
Check 'guest cannot edit profile (403)' ((Call PUT '/api/profile' @{ name = 'X' } $tg).code -eq 403)
Check 'end guest session, no password (200)' ((Call DELETE '/api/user' $null $tg).code -eq 200)
Check 'guest token dead after ending (401)' ((Call GET '/api/user' $null $tg).code -eq 401)

# --- Deleting A also removes A's checks (cascade), and cleans up test users ---
$ta = (Call POST '/api/login' @{ email = $a; password = 'NewPass123!' }).json.token
Check 'delete A with password (200)' ((Call DELETE '/api/user' @{ password = 'NewPass123!' } $ta).code -eq 200)
$db = Join-Path $PSScriptRoot '..\backend\database\database.sqlite'
$py = Join-Path $PSScriptRoot '..\ml-api\venv\Scripts\python.exe'
$left = & $py -c "import sqlite3,sys; c=sqlite3.connect(sys.argv[1]); print(c.execute('select count(*) from checks where user_id=?',(int(sys.argv[2]),)).fetchone()[0])" $db $la.json.user.id
Check 'A''s checks removed with account' ($left -eq '0') "rows left=$left"

Write-Host ''
if ($script:fail -eq 0) { Write-Host 'ALL PASSED' -ForegroundColor Green } else { Write-Host "$script:fail FAILED" -ForegroundColor Red; exit 1 }
