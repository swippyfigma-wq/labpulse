@echo off
chcp 65001 >nul
title LabPulse - local server
cd /d "%~dp0"
set "PORT=8080"

echo.
echo   LabPulse - local static server
echo   Folder: %CD%
echo.

where python >nul 2>nul
if not errorlevel 1 goto run_python

where py >nul 2>nul
if not errorlevel 1 goto run_py

where node >nul 2>nul
if not errorlevel 1 goto run_node

echo   Python and Node were not found.
echo   Opening login.html directly - this is enough to view the design.
echo   To share a link with others, install Python (python.org) or Node.js.
echo.
start "" "login.html"
pause
exit /b

:run_python
echo   Starting Python server... (Ctrl+C to stop)
echo   Local:   http://localhost:%PORT%/login.html
echo   Others:  http://YOUR-IP:%PORT%/login.html   (find IP: ipconfig)
echo.
start "" "http://localhost:%PORT%/login.html"
python -m http.server %PORT% --bind 0.0.0.0
goto end

:run_py
echo   Starting Python server... (Ctrl+C to stop)
echo   Local:   http://localhost:%PORT%/login.html
echo   Others:  http://YOUR-IP:%PORT%/login.html   (find IP: ipconfig)
echo.
start "" "http://localhost:%PORT%/login.html"
py -m http.server %PORT% --bind 0.0.0.0
goto end

:run_node
node "tools\serve.js" %PORT%
goto end

:end
echo.
echo   Server stopped.
pause
