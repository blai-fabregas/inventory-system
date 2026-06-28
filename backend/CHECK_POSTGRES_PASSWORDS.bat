@echo off
echo Checking common PostgreSQL connections...
echo.
set PSQL="C:\Program Files\PostgreSQL\18\bin\psql.exe"
if not exist %PSQL% (
  echo PostgreSQL 18 psql.exe not found at %PSQL%.
  echo If you installed another PostgreSQL version, edit this BAT file path.
  pause
  exit /b
)

echo Trying port 5433 password CPELAB...
set PGPASSWORD=CPELAB
%PSQL% -h 127.0.0.1 -p 5433 -U postgres -d postgres -c "SELECT current_user, current_database();"

echo.
echo Trying port 5433 password 050912...
set PGPASSWORD=050912
%PSQL% -h 127.0.0.1 -p 5433 -U postgres -d postgres -c "SELECT current_user, current_database();"

echo.
echo Trying port 5432 password CPELAB...
set PGPASSWORD=CPELAB
%PSQL% -h 127.0.0.1 -p 5432 -U postgres -d postgres -c "SELECT current_user, current_database();"

echo.
echo Trying port 5432 password 050912...
set PGPASSWORD=050912
%PSQL% -h 127.0.0.1 -p 5432 -U postgres -d postgres -c "SELECT current_user, current_database();"

echo.
echo If one attempt printed current_user/current_database, use that port/password in backend\.env.
pause
