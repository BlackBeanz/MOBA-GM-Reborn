@echo off
setlocal
cd /d "%~dp0"
call npm install --legacy-peer-deps --no-fund --no-audit
if errorlevel 1 goto failed
node tools/check-setup.cjs stamp
if errorlevel 1 goto failed
call npm run build
if errorlevel 1 goto failed
echo Build completed. Run PLAY-MOBA-GM.bat.
pause
exit /b 0
:failed
echo Build failed. Copy the first error above.
pause
exit /b 1
