@echo off
setlocal
cd /d "%~dp0"
if not exist "local-proof\Akrasia-Ink.html" python direction\build.py
if not exist "local-proof\Akrasia-Ink.html" (
  echo The local study could not open. Check direction\REVIEW.md.
  pause
  exit /b 1
)
start "" "%~dp0local-proof\Akrasia-Ink.html"
