@echo off
REM ============================================================
REM  Shows your verification / password-reset codes while building.
REM  (During development, codes are written here instead of a real inbox.)
REM  Double-click this AFTER you sign up, then use the newest code.
REM ============================================================
cd /d "%~dp0"

if not exist "backend\DEV-EMAILS.txt" (
  echo.
  echo  No codes yet.
  echo  Sign up or request a password reset first, then run this again.
  echo.
  pause
  exit /b 0
)

echo.
echo ================= YOUR CODES (newest at the BOTTOM) =================
echo.
type "backend\DEV-EMAILS.txt"
echo.
echo ====================================================================
echo  Use the code on the LAST line for your email address.
echo  Codes expire 10 minutes after they are sent.
echo.
pause
