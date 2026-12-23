@echo off
chcp 65001 >nul
rem Gece UCI test kuyrugu (fastchess, yerel exe). Kapatilirsa yeniden calistirinca kaldigi yerden surer.
title Vezir gece UCI kuyrugu
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0kuyruk.ps1"
echo.
echo Kuyruk durdu ya da bitti. Ozet: sonuclar\ozet.txt
pause
