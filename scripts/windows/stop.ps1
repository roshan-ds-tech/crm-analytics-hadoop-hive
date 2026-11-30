# Stop the web apps started by start.ps1 (only the processes recorded in logs\*.pid).
. (Join-Path $PSScriptRoot 'common.ps1')

Step 'Stopping the web apps'
foreach ($name in @('api', 'streamlit')) {
    $pidFile = Join-Path $Root "logs\$name.pid"
    if (-not (Test-Path $pidFile)) { continue }
    $procId = (Get-Content $pidFile | Select-Object -First 1).Trim()
    if (Get-Process -Id $procId -ErrorAction SilentlyContinue) {
        # /T also stops the child process: a venv python.exe on Windows launches the real interpreter
        taskkill /PID $procId /T /F | Out-Null
        Ok "$name stopped (pid $procId)"
    }
    Remove-Item $pidFile -Force
}
Ok 'Done'
