@echo off
rem Demarre SubTrack sous Windows. Docker Desktop doit etre ouvert.
cd /d "%~dp0"

docker info >nul 2>&1
if errorlevel 1 (
  echo Docker ne repond pas. Ouvrez Docker Desktop, attendez "Engine running", puis relancez ce fichier.
  pause
  exit /b 1
)

if not exist .env (
  echo Le fichier .env est absent. Suivez docs\installation.md, etapes 2 et 3.
  pause
  exit /b 1
)

echo Demarrage de SubTrack. La premiere fois, comptez plusieurs minutes.
docker compose up --build -d --wait
if errorlevel 1 (
  echo.
  echo Le demarrage a echoue. Journaux de l'API :
  docker compose logs --tail 40 api
  pause
  exit /b 1
)

set "WEB_PORT=3000"
for /f "tokens=2 delims==" %%p in ('findstr /b "WEB_PORT=" .env') do set "WEB_PORT=%%p"
echo SubTrack est pret : http://localhost:%WEB_PORT%
start "" "http://localhost:%WEB_PORT%"
pause
