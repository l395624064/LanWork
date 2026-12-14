@echo off
setlocal
cd /d "%~dp0"
node examples\workbench.cjs --open %*
if errorlevel 1 pause
