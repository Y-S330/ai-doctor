# First-time setup of all three parts. Safe to run again: it skips what is already there.
# Needs: Python 3.11+, PHP 8.2+ with Composer, Node.js 20+.
# Usage: powershell -ExecutionPolicy Bypass -File scripts\setup.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent

function Step($text) { Write-Host "`n== $text" -ForegroundColor Cyan }

# Run a program and stop if it fails (PowerShell 5.1 does not stop on its own for programs).
function Run($program) {
    & $program @args
    if ($LASTEXITCODE -ne 0) { throw "Failed: $program $($args -join ' ')" }
}

function Has($tool) { [bool](Get-Command $tool -ErrorAction SilentlyContinue) }

foreach ($tool in 'python', 'php', 'npm') {
    if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) {
        throw "$tool was not found. Install it (see README.md), open a new window, and run this again."
    }
}

try {
    Step 'ML API (Python)'
    Set-Location "$root\ml-api"
    if (-not (Test-Path venv)) { Run python -m venv venv }
    Run .\venv\Scripts\python.exe -m pip install --quiet -r requirements.txt

    Step 'Backend (Laravel)'
    Set-Location "$root\backend"
    if (Has 'composer') { Run composer install --no-interaction }
    elseif (Test-Path vendor) { Write-Host 'composer not on PATH; using the packages already in backend\vendor.' -ForegroundColor Yellow }
    else { throw 'composer was not found. Install Composer (see README.md), open a new window, and run this again.' }
    if (-not (Test-Path .env)) {
        Copy-Item .env.example .env   # emails go to the log file until real mail settings are added
        Run php artisan key:generate
    }
    if (-not (Test-Path database\database.sqlite)) { New-Item database\database.sqlite -ItemType File | Out-Null }
    Run php artisan migrate --force

    Step 'Frontend (Next.js)'
    Set-Location "$root\frontend"
    Run npm.cmd install   # npm.cmd, not the npm.ps1 wrapper, which breaks when called from a script
    if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }

    Write-Host "`nSetup done. Start everything with:" -ForegroundColor Green
    Write-Host '  powershell -ExecutionPolicy Bypass -File scripts\start-all.ps1'
}
finally {
    Set-Location $root
}
