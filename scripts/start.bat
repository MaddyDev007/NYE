@echo off
setlocal enabledelayedexpansion
rem Eve Night: start everything on a Windows Control laptop.
rem   scripts\start.bat           start the apps
rem   scripts\start.bat tunnel    start the apps + a Cloudflare link for phones on other networks
rem   scripts\start.bat reset     clear test data first, then start
cd /d "%~dp0.."

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Install Node.js 18 or newer from https://nodejs.org and run this again.
  pause
  exit /b 1
)

if not exist node_modules (
  echo Installing packages, first time only...
  call npm install --no-fund --no-audit
)

if not exist .env (
  copy .env.example .env >nul
  echo Made a .env file. Open .env to set CONTROL_KEY, ROOM_SIZE and the login mail.
  echo You can also go on now: without mail, login codes show in Control.
)

if /i "%1"=="reset" (
  set /p ok=Clear all event data - logins, polls, media, sessions? Type yes:
  if /i "!ok!"=="yes" (call npm run --silent reset) else (echo Not cleared.)
)

if /i "%1"=="tunnel" (
  where cloudflared >nul 2>nul
  if errorlevel 1 (
    echo cloudflared is not installed, so no tunnel. Phones on the same Wi-Fi can still join.
  ) else (
    echo Opening the tunnel in a new window. Share the https://....trycloudflare.com link it shows.
    start "Eve Night tunnel" cloudflared tunnel --no-autoupdate --url http://localhost:3000
  )
)

echo.
echo Starting Eve Night... press Ctrl+C to stop
node src\index.js
pause
