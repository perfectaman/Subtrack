@echo off
rem Rend SubTrack accessible depuis vos appareils Tailscale, en HTTPS et sans l'exposer a Internet.
cd /d "%~dp0"

set "TS=%ProgramFiles%\Tailscale\tailscale.exe"
if not exist "%TS%" (
  echo Tailscale n'est pas installe. Suivez docs\acces-iphone.md, etape 1.
  pause
  exit /b 1
)

"%TS%" status >nul 2>&1
if errorlevel 1 (
  echo Tailscale n'est pas connecte. Ouvrez-le pres de l'horloge et connectez-vous.
  pause
  exit /b 1
)

docker info >nul 2>&1
if errorlevel 1 (
  echo Docker ne repond pas. Ouvrez Docker Desktop, attendez "Engine running", puis relancez ce fichier.
  pause
  exit /b 1
)

if not exist .env (
  echo Le fichier .env est absent. Lancez d'abord SubTrack avec demarrer.cmd.
  pause
  exit /b 1
)

set "WEB_PORT=3000"
for /f "tokens=2 delims==" %%p in ('findstr /b "WEB_PORT=" .env') do set "WEB_PORT=%%p"

echo Activation de l'acces prive. Si un lien s'affiche, ouvrez-le et acceptez d'activer HTTPS.
"%TS%" serve --bg %WEB_PORT%
if errorlevel 1 (
  echo L'activation a echoue. La configuration de SubTrack n'a pas ete modifiee.
  pause
  exit /b 1
)

rem HTTPS est pret : cookies chiffres seulement, et plus d'acces direct par le reseau local.
powershell -NoProfile -Command "$p = Join-Path (Get-Location) '.env'; $t = [IO.File]::ReadAllText($p); $t = $t -replace '(?m)^WEB_BIND=[^\r\n]*', 'WEB_BIND=127.0.0.1' -replace '(?m)^COOKIE_SECURE=[^\r\n]*', 'COOKIE_SECURE=true'; [IO.File]::WriteAllText($p, $t)"
if errorlevel 1 (
  echo Le fichier .env n'a pas pu etre modifie.
  pause
  exit /b 1
)

docker compose up -d --wait
if errorlevel 1 (
  echo SubTrack n'a pas redemarre. Journaux de l'API :
  docker compose logs --tail 40 api
  pause
  exit /b 1
)

echo.
echo Voici l'adresse a ouvrir dans Safari sur l'iPhone :
"%TS%" serve status
pause
