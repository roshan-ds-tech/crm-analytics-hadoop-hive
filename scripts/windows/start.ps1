# Start the React website (FastAPI) and the Streamlit dashboard on Windows.
# Without Hadoop/Hive both run in "offline report mode" on the committed results of the last Hive run.
param([switch]$NoBrowser)
. (Join-Path $PSScriptRoot 'common.ps1')

if (-not (Test-Path $VPy)) { Fail 'Python environment missing. Run scripts\windows\setup.cmd first' }
if (-not (Test-Path (Join-Path $Root 'frontend\dist\index.html'))) { Fail 'React build missing. Run scripts\windows\setup.cmd first' }
$ApiPort = [int](Get-EnvValue 'API_PORT' '8600')
$StPort  = [int](Get-EnvValue 'STREAMLIT_PORT' '8501')

function Start-App([string]$Name, [int]$Port, [string[]]$Arguments) {
    if (Test-Port $Port) { Ok "$Name already running on port $Port"; return }
    $p = Start-Process -FilePath $VPy -ArgumentList $Arguments -WorkingDirectory $Root -WindowStyle Hidden `
        -RedirectStandardOutput (Join-Path $Root "logs\$Name.out.log") `
        -RedirectStandardError (Join-Path $Root "logs\$Name.log") -PassThru
    Set-Content -Path (Join-Path $Root "logs\$Name.pid") -Value $p.Id
    for ($i = 0; $i -lt 90; $i++) {
        if (Test-Port $Port) { Ok "$Name is listening on port $Port"; return }
        if ($p.HasExited) { break }
        Start-Sleep -Seconds 1
    }
    Fail "$Name did not start - see logs\$Name.log"
}

Step 'Starting the web apps'
Start-App 'api' $ApiPort @('-m', 'uvicorn', 'api.main:app', '--host', '127.0.0.1', '--port', "$ApiPort")
Start-App 'streamlit' $StPort @('-m', 'streamlit', 'run', 'app/main.py', '--server.port', "$StPort",
    '--server.address', '127.0.0.1', '--server.headless', 'true')

Write-Host ''
Ok "React website (FastAPI):  http://localhost:$ApiPort"
Ok "Streamlit dashboard:      http://localhost:$StPort"
Ok "API docs (Swagger):       http://localhost:$ApiPort/docs"
Write-Host '  Stop them with scripts\windows\stop.cmd'
if (-not $NoBrowser) { Start-Process "http://localhost:$ApiPort" }
