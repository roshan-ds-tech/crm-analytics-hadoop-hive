# Windows setup (web apps): Python venv + packages, React build, dataset, model check.
# Hadoop/Hive do not run natively on Windows - for the full pipeline use WSL2 (see README).
. (Join-Path $PSScriptRoot 'common.ps1')

Step 'Checking prerequisites'
$PyExe = $null; $PyArgs = @()
foreach ($cand in @('py -3.13', 'py -3.12', 'py -3.11', 'python', 'python3')) {
    $parts = $cand.Split(' ')
    $exe = $parts[0]
    $pargs = @(); if ($parts.Length -gt 1) { $pargs = $parts[1..($parts.Length - 1)] }
    if (-not (Get-Command $exe -ErrorAction SilentlyContinue)) { continue }
    $ver = & $exe @pargs -c "import sys; print(sys.version_info[0]*100 + sys.version_info[1])" 2>$null
    if ($LASTEXITCODE -eq 0 -and "$ver" -match '^\d+$' -and [int]$ver -ge 311) { $PyExe = $exe; $PyArgs = $pargs; break }
}
if (-not $PyExe) { Fail 'Python 3.11+ not found. Install it from https://www.python.org/downloads/ (tick "Add python.exe to PATH") or: winget install Python.Python.3.12' }
Ok ("Python: " + (& $PyExe @PyArgs --version))

if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Fail 'Node.js not found. Install Node.js 22 LTS or newer: https://nodejs.org or: winget install OpenJS.NodeJS.LTS' }
$nodeVer = (node --version).TrimStart('v')
$nv = $nodeVer.Split('.') | ForEach-Object { [int]$_ }
if ($nv[0] -lt 22 -or ($nv[0] -eq 22 -and $nv[1] -lt 22)) { Fail "Node.js $nodeVer is too old; the website needs Node.js 22.22+ (22 LTS or newer)" }
Ok "Node.js $nodeVer"

if (-not (Test-Path (Join-Path $Root '.env'))) { Copy-Item (Join-Path $Root '.env.example') (Join-Path $Root '.env'); Ok 'created .env from .env.example' }

Step 'Python virtual environment (.venv)'
if (-not (Test-Path $VPy)) { Invoke-Checked 'Creating the venv' { & $PyExe @PyArgs -m venv .venv } }
Invoke-Checked 'pip upgrade' { & $VPy -m pip install --quiet --upgrade pip }
Invoke-Checked 'pip install' { & $VPy -m pip install --quiet -r requirements.txt }
Ok 'Python packages installed'

Step 'React website (npm ci + build)'
Push-Location (Join-Path $Root 'frontend')
Invoke-Checked 'npm ci' { npm ci --silent }
Invoke-Checked 'npm run build' { npm run build }
Pop-Location
Ok 'frontend\dist built'

Step 'Dataset (UCI Bank Marketing, CC BY 4.0)'
Invoke-Checked 'Dataset download' { & $VPy -m pipeline.download_dataset | Out-Null }
Ok 'dataset downloaded and validated'

Step 'Model compatibility'
Invoke-Checked 'Model check' { & $VPy -m ml.ensure_model }

Write-Host "`nSetup complete. Start the website and dashboard with:  scripts\windows\start.cmd" -ForegroundColor Green
