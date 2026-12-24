@echo off
rem Cok katmanli ag egitimi: bot oyunu bitince kapanir, egitim ve mac biter, bot yeni surumle acilir.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0Baslat.ps1" -Betik egit-k.ps1
pause
