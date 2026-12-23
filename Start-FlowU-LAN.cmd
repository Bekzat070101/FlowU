@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
where node.exe >nul 2>&1
if errorlevel 1 (
    echo Install Node.js 24 or newer, then close and reopen this window.
    pause
    exit /b 1
)
node.exe scripts\start-lan.mjs %*
set "result=%errorlevel%"
if not "%result%"=="0" pause
exit /b %result%
