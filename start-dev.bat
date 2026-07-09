@echo off
REM ============================================================
REM  KeepSell - start everything for local development.
REM  Just double-click this file.
REM  Starts: (1) database + helpers, (2) backend, (3) worker, (4) website.
REM ============================================================
cd /d "%~dp0"

echo.
echo ==== Starting KeepSell (local) ====
echo.

echo [1/4] Starting the database, Redis and virus scanner (Docker)...
docker compose up -d
if errorlevel 1 (
  echo.
  echo  ^!^! Could not start Docker services. Is Docker Desktop open?
  echo     Open the "Docker Desktop" app, wait until it says "running", then run this again.
  echo.
  pause
  exit /b 1
)
echo     (Note: the virus scanner may take a few minutes to be ready the first time.)

echo.
echo [2/4] Opening the backend window...
start "KeepSell Backend" cmd /k "cd /d "%~dp0backend" ^&^& venv\Scripts\python.exe manage.py runserver"

echo [3/4] Opening the background worker window (virus scans)...
start "KeepSell Worker" cmd /k "cd /d "%~dp0backend" ^&^& venv\Scripts\python.exe -m celery -A config worker --pool=solo --loglevel=info"

echo [4/4] Opening the website window...
start "KeepSell Website" cmd /k "cd /d "%~dp0" ^&^& npm run dev"

echo.
echo ==== Done ====
echo Three new windows opened (Backend + Worker + Website). Keep them open while you use the site.
echo.
echo Open the website here:      http://localhost:5173
echo Open your admin panel here: http://localhost:5173/admin/dashboard
echo.
echo To stop everything later: close those three windows, then double-click stop-dev.bat
echo.
pause
