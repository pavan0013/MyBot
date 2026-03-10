@echo off
setlocal

cd /d "%~dp0"

echo ==============================================
echo APSIS One-Click Start (Build + Preview)
echo ==============================================
echo.

where npm >nul 2>nul
if errorlevel 1 (
  echo [ERROR] npm not found. Install Node.js first.
  echo https://nodejs.org/
  pause
  exit /b 1
)

echo [1/3] Installing dependencies...
call npm install
if errorlevel 1 goto :fail

echo.
echo [2/3] Building production app...
call npm run build
if errorlevel 1 goto :fail

echo.
echo [3/3] Starting preview server...
echo Open the URL shown below in your browser (http://localhost:4173)
echo Press Ctrl+C to stop the server.
echo.
call npm run preview -- --host 0.0.0.0 --port 4173
if errorlevel 1 goto :fail

goto :end

:fail
echo.
echo [FAILED] Startup process failed. Check the error above.
pause
exit /b 1

:end
endlocal
