@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"
title MaYang 408 Kaoyan Assistant

rem ---- locate node.exe: PATH first, then Doubao runtime bundle ----
set "NODE_EXE="
for /f "delims=" %%i in ('where node 2^>nul') do if not defined NODE_EXE set "NODE_EXE=%%i"
if not defined NODE_EXE (
  for /d %%d in ("%LOCALAPPDATA%\Doubao\User Data\sandbox_runtime\bases\*") do (
    if exist "%%d\node\node.exe" if not defined NODE_EXE set "NODE_EXE=%%d\node\node.exe"
  )
)
if not defined NODE_EXE (
  echo [ERROR] Node.js not found. Please install Node.js 18+ from https://nodejs.org and run again.
  pause
  exit /b 1
)
echo Using Node: !NODE_EXE!

if not exist "node_modules\express" (
  echo Installing dependencies ^(npm install^) ...
  call npm install
)

echo.
echo   Server: http://localhost:3000
echo   Keep this window OPEN while using the site. Press Ctrl+C or close the window to stop.
echo.
start "" "http://localhost:3000"
"!NODE_EXE!" server.js
echo.
echo Server stopped.
pause