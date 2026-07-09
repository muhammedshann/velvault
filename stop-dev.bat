@echo off
REM ============================================================
REM  KeepSell - stop the local database.
REM  (Also close the "Backend" and "Website" windows to fully stop.)
REM  Your data is kept safe.
REM ============================================================
cd /d "%~dp0"

echo Stopping the database...
docker compose stop

echo.
echo Database stopped (your data is kept).
echo If the "Backend", "Worker" and "Website" windows are still open, close them too.
echo.
pause
