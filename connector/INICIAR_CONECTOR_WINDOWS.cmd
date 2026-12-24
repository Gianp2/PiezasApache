@echo off
setlocal
cd /d "%~dp0LabelStudioConnector"
echo Label Studio Industrial - Conector CAD 3
where dotnet >nul 2>&1
if errorlevel 1 (
  echo No se encontro .NET SDK 8, 9 o 10 de 64 bits.
  pause
  exit /b 1
)
set "CONNECTOR_FRAMEWORK="
for /f "tokens=1 delims=." %%V in ('dotnet --list-sdks') do (
  if "%%V"=="8" set "CONNECTOR_FRAMEWORK=net8.0-windows"
  if "%%V"=="9" set "CONNECTOR_FRAMEWORK=net9.0-windows"
  if "%%V"=="10" set "CONNECTOR_FRAMEWORK=net10.0-windows"
)
if not defined CONNECTOR_FRAMEWORK (
  echo Instala .NET SDK 8, 9 o 10 de 64 bits y ejecuta este archivo nuevamente.
  pause
  exit /b 1
)
echo Usando %CONNECTOR_FRAMEWORK%. Mantene esta ventana abierta.
echo Diagnostico: http://127.0.0.1:5187/health
dotnet run --no-launch-profile -p:ConnectorFramework=%CONNECTOR_FRAMEWORK%
pause
