@echo off
setlocal
cd /d "%~dp0"
node examples\write-review.cjs
pause
