@echo off
cd /d "%~dp0"
python -c "import openpyxl, PIL" 2>nul || python -m pip install --quiet openpyxl pillow
python tools\update.py
echo.
pause
