@echo off
cd /d "%~dp0frontend"
echo Installing frontend packages if needed...
if not exist node_modules call npm.cmd install --registry=https://registry.npmjs.org/
echo Starting frontend on http://localhost:5173 ...
call npm.cmd run dev
pause
