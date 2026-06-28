@echo off
echo Stopping Node processes...
taskkill /F /IM node.exe >nul 2>nul

echo Going to frontend folder...
cd /d "%~dp0frontend"

echo Forcing official npm registry...
call npm.cmd config set registry https://registry.npmjs.org/
call npm.cmd config delete proxy >nul 2>nul
call npm.cmd config delete https-proxy >nul 2>nul
call npm.cmd cache clean --force

echo Removing broken install files...
rmdir /s /q node_modules >nul 2>nul
del /f /q package-lock.json >nul 2>nul

echo Installing frontend packages...
call npm.cmd install --registry=https://registry.npmjs.org/

if %errorlevel% neq 0 (
  echo.
  echo INSTALL FAILED. Please check your internet connection, then run this file again.
  pause
  exit /b %errorlevel%
)

echo.
echo Frontend install complete.
echo Run: npm.cmd run dev
pause
