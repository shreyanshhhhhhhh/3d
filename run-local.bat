@echo off
title Aurelia Cinema 3D - Local Launcher
cd /d "%~dp0"

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo Node.js is required to run this app. Please install Node.js LTS from https://nodejs.org/
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Installing dependencies...
  call npm install
)

echo Starting Aurelia Cinema 3D on http://localhost:5173 ...
start "" "http://localhost:5173"
call npm run dev -- --port 5173
