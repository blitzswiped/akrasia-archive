@echo off
cd /d "%~dp0"
echo Keep this window open while using the archive preview.
python scripts\run-ink.py --open
if errorlevel 1 pause
