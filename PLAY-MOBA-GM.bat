@echo off
setlocal
cd /d "%~dp0"
title MOBA GM Reborn 0.12.0 - Local server
where node >nul 2>&1
if errorlevel 1 goto no_node
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 20 ? 0 : 1)"
if errorlevel 1 goto no_node
node tools/check-setup.cjs dependencies
if errorlevel 1 goto install
node tools/check-setup.cjs build
if errorlevel 1 goto build
goto play
:install
echo Installing updated dependencies. Internet access is required.
call npm install --legacy-peer-deps --no-fund --no-audit
if errorlevel 1 goto failed
node tools/check-setup.cjs stamp
if errorlevel 1 goto failed
:build
call npm run build
if errorlevel 1 goto failed
:play
call npm start
if errorlevel 1 goto failed
exit /b 0
:no_node
echo Install Node.js 20 or newer from https://nodejs.org/ then try again.
pause
exit /b 1
:failed
echo Setup or launch failed. Copy the first error above for troubleshooting.
pause
exit /b 1
