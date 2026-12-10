# Runs every automated check and prints a summary at the end.
# The unit tests need nothing running. The end-to-end API test (test-api.ps1) runs only when
# the ML API and the backend are up, and the backend was started with -TestMail.
# Usage: powershell -ExecutionPolicy Bypass -File scripts\test-all.ps1
$root = Split-Path $PSScriptRoot -Parent
$results = [ordered]@{}

function Test-Part($name, $folder, [scriptblock]$run) {
    Write-Host "`n== $name" -ForegroundColor Cyan
    Push-Location "$root\$folder"
    try {
        & $run
        $results[$name] = ($LASTEXITCODE -eq 0)
    }
    finally { Pop-Location }
}

function Is-Up($url) {
    try { (Invoke-WebRequest $url -UseBasicParsing -TimeoutSec 3).StatusCode -eq 200 } catch { $false }
}

Test-Part 'ML API tests (pytest)'      'ml-api'   { .\venv\Scripts\python.exe -m pytest -q }
Test-Part 'Medical knowledge check'    'ml-api'   { .\venv\Scripts\python.exe knowledge\check_knowledge.py }
Test-Part 'Backend tests (PHPUnit)'    'backend'  { php artisan test }
Test-Part 'Website lint (ESLint)'      'frontend' { npx eslint . }
Test-Part 'Website type check (tsc)'   'frontend' { npx tsc --noEmit }
Test-Part 'Website texts EN = AR'       'scripts'  { node .\check-i18n.mjs }

if ((Is-Up 'http://127.0.0.1:8002/health') -and (Is-Up 'http://127.0.0.1:8000/up')) {
    Test-Part 'End-to-end API test' 'scripts' { powershell -ExecutionPolicy Bypass -File .\test-api.ps1 }
}
else {
    Write-Host "`n== End-to-end API test skipped: start the servers first (scripts\start-all.ps1 -TestMail)" -ForegroundColor Yellow
}

Write-Host "`n== Summary" -ForegroundColor Cyan
foreach ($name in $results.Keys) {
    if ($results[$name]) { Write-Host "PASS  $name" -ForegroundColor Green } else { Write-Host "FAIL  $name" -ForegroundColor Red }
}
if ($results.Values -contains $false) { exit 1 }
