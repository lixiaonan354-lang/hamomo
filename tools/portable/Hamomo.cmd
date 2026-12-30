@echo off
setlocal
cd /D "%~dp0"
".\runtime\node.exe" ".\start.mjs" %*
if errorlevel 1 pause
