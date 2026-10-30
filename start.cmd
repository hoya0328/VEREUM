@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js 24.22.1 or later 24.x is required.
  echo Download: https://nodejs.org/en/download
  pause
  exit /b 1
)
node scripts/run.mjs server.mjs
if errorlevel 1 pause
