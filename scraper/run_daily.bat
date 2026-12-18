@echo off
set PYTHONUTF8=1
cd /d "C:\Users\ranajit.dey\Documents\ticket_dashboard\ticket-portal\scraper"
if not exist data\logs mkdir data\logs
echo ===== %date% %time% ===== >> data\logs\daily.log
"C:\Users\ranajit.dey\AppData\Local\Programs\Python\Python314\python.exe" run_daily.py >> data\logs\daily.log 2>&1
echo exit code %errorlevel% >> data\logs\daily.log