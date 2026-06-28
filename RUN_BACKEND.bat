@echo off
cd /d "%~dp0backend"
echo Installing backend packages if needed...
if not exist node_modules call npm.cmd install --registry=https://registry.npmjs.org/
echo Starting backend on http://localhost:5000 ...
call npm.cmd run dev
pause
