@echo off
rem Double-click or run from cmd / PowerShell. Runs setup.ps1 without changing the execution policy.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0setup.ps1" %*
if errorlevel 1 pause
