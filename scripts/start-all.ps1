# Starts the ML API (8002), the backend (8000) and the website (3000), each in its own window.
# Usage: powershell -ExecutionPolicy Bypass -File scripts\start-all.ps1 [-TestMail]
#   -TestMail  emails are written to backend\storage\logs\laravel.log instead of being sent
#              (needed by scripts\test-api.ps1, which reads the links from that log).
param([switch]$TestMail)
$root = Split-Path $PSScriptRoot -Parent

# LINKED: the ports match ML_API_URL in backend\.env and NEXT_PUBLIC_API_URL in frontend\.env.local
$parts = @(
    @{ Name = 'AI Doctor - ML API';  Folder = 'ml-api';   Port = 8002; Command = '.\venv\Scripts\python.exe -m uvicorn main:app --port 8002' },
    @{ Name = 'AI Doctor - backend'; Folder = 'backend';  Port = 8000; Command = 'php artisan serve --port 8000' },
    @{ Name = 'AI Doctor - website'; Folder = 'frontend'; Port = 3000; Command = 'npm run dev' }
)
if ($TestMail) { $parts[1].Command = "`$env:MAIL_MAILER = 'log'; " + $parts[1].Command }

foreach ($part in $parts) {
    if (Get-NetTCPConnection -LocalPort $part.Port -State Listen -ErrorAction SilentlyContinue) {
        Write-Host "Port $($part.Port) is already in use - $($part.Name) seems to be running already. Skipped." -ForegroundColor Yellow
        continue
    }
    $command = "`$Host.UI.RawUI.WindowTitle = '$($part.Name)'; $($part.Command)"
    Start-Process powershell -WorkingDirectory "$root\$($part.Folder)" -ArgumentList '-NoExit', '-Command', $command
    Write-Host "Started $($part.Name) on port $($part.Port)" -ForegroundColor Green
}

Write-Host ''
Write-Host 'Website:      http://localhost:3000'
Write-Host 'ML API docs:  http://127.0.0.1:8002/docs'
Write-Host 'Close a window to stop that part.'
