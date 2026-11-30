# Shared helpers for the Windows scripts (Windows PowerShell 5.1 or PowerShell 7+).
$ErrorActionPreference = 'Continue'   # native tools write to stderr; we check exit codes ourselves
$Root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
Set-Location $Root
$env:PYTHONUTF8 = '1'                 # console-safe output from the Python modules
$VPy = Join-Path $Root '.venv\Scripts\python.exe'
New-Item -ItemType Directory -Force -Path (Join-Path $Root 'logs') | Out-Null

function Step($m) { Write-Host "`n==> $m" -ForegroundColor Yellow }
function Ok($m)   { Write-Host "  [ok] $m" -ForegroundColor Green }
function Warn($m) { Write-Host "  [!]  $m" -ForegroundColor DarkYellow }
function Fail($m) { Write-Host "  [x]  $m" -ForegroundColor Red; exit 1 }

function Invoke-Checked {
    # Run a native command; stop the script if it fails.
    param([string]$What, [scriptblock]$Command)
    & $Command
    if ($LASTEXITCODE -ne 0) { Fail "$What failed (exit code $LASTEXITCODE)" }
}

function Get-EnvValue([string]$Name, [string]$Default) {
    $file = Join-Path $Root '.env'
    if (-not (Test-Path $file)) { $file = Join-Path $Root '.env.example' }
    foreach ($line in Get-Content $file) {
        if ($line -match "^\s*$Name\s*=\s*(\S+)") { return $Matches[1] }
    }
    return $Default
}

function Test-Port([int]$Port) {
    try {
        $c = New-Object System.Net.Sockets.TcpClient
        $c.Connect('127.0.0.1', $Port); $c.Close(); return $true
    } catch { return $false }
}
