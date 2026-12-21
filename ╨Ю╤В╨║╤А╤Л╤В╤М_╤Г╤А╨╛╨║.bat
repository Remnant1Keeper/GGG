@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title Flowchart Builder — Theory Lesson

if exist "%~dp0serve.py" (
  where py.exe >nul 2>nul
  if not errorlevel 1 (
    start "Flowchart Builder Theory Server" py.exe -3 "%~dp0serve.py"
    exit /b 0
  )
  where python.exe >nul 2>nul
  if not errorlevel 1 (
    start "Flowchart Builder Theory Server" python.exe "%~dp0serve.py"
    exit /b 0
  )
)

rem Резервный вариант: локальный сервер на встроенном Windows PowerShell.
where powershell.exe >nul 2>nul
if errorlevel 1 (
  echo Не найден Python или Windows PowerShell.
  echo Установите Python 3 либо запустите урок через локальный HTTP-сервер.
  pause
  exit /b 1
)

if not exist "%~dp0serve.ps1" (
  echo Не найден serve.ps1. Распакуйте архив полностью.
  pause
  exit /b 1
)
start "Flowchart Builder Theory Server" powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -NoExit -File "%~dp0serve.ps1"
exit /b 0
