@echo off
setlocal
set "PROJECT_ROOT=%~dp0..\.."
set "HELPER=%PROJECT_ROOT%\.playwright-deps"
set "PYTHONPATH=%HELPER%"
if not exist "%HELPER%\playwright" (
  echo Installing the browser helper for this project...
  python -m pip install --target "%HELPER%" playwright==1.65.3
  if errorlevel 1 exit /b 1
)
python "%~dp0bulk_bandlab_export.py" --output "%PROJECT_ROOT%\bandlab downloading\BandLab Backup New" %*
echo.
echo Press any key to close this window.
pause >nul
