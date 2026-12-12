@echo off
cd /d "%~dp0"
echo Keep this window open while reviewing the archive.
echo For an offline sample open http://127.0.0.1:4174/
python scripts\run-preview.py --open
if errorlevel 1 pause
