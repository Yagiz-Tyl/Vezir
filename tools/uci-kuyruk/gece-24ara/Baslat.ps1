# Ustayi kendi basina yasayan gizli bir surec olarak baslatir (Claude uygulamasi kapansa da surer).
param([string]$Betik = 'usta.ps1')
$G = $PSScriptRoot
$r = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$G\$Betik`""; CurrentDirectory = $G }
if ($r.ReturnValue -ne 0) { Write-Host "Baslatilamadi: $($r.ReturnValue)"; exit 1 }
Start-Sleep 20
Get-Content "$G\durum.txt" -Tail 6
