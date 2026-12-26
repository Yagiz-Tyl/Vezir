# ag-26 bitince (durum.txt son satiri USTA BITTI, mac sonuclanmis) arama paketini kendiliginden baslatir. Baslatma: Baslat.ps1 -Betik Bekle.ps1
# Vazgecmek icin: arama-26\IPTAL.txt olustur. En cok 48 saat bekler. Bilgisayar yeniden acilirsa bekleyici olur, yeniden baslatilmali.
. "$PSScriptRoot\ortak.ps1"
# 'evet': ag maci sonuclandi. 'erken': BOTU-AC ile yarida kesildi (o da USTA BITTI yazar), bot istendigi icin acik kalmali
function OncekiBitti {
  $l = @(Get-Content "$ESKI\durum.txt" -ErrorAction SilentlyContinue | ? { $_.Trim() })
  if (-not $l.Count -or $l[-1] -notmatch 'USTA BITTI') { return 'hayir' }
  if ($l -match 'test ag-26 sonuc:') { return 'evet' }
  return 'erken'
}
$mx = New-Object System.Threading.Mutex($false, 'Local\vezir-arama-26-bekle')
if (-not $mx.WaitOne(0)) { Durum 'zaten bekliyor, cikildi'; exit }
Remove-Item "$G\IPTAL.txt" -ErrorAction SilentlyContinue
UykuYok
$soylendi = $false
Durum "ag-26 paketinin bitmesi bekleniyor (pid $PID)"
for ($w = 0; $w -lt 2880; $w++) {
  if (Test-Path "$G\IPTAL.txt") { Durum 'IPTAL.txt: beklemekten vazgecildi'; exit }
  $bitti = OncekiBitti
  if ($bitti -eq 'erken' -and -not $soylendi) { $soylendi = $true; Durum 'ag-26 mac bitmeden bot icin kapatilmis: bot kapatilmaz, ag-26 surdurulup bitene kadar bekleniyor' }
  if ($bitti -eq 'evet') {
    Durum 'ag-26 bitti, arama paketi baslatiliyor'
    Start-Sleep 60   # eski usta sureci kapansin
    & powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$G\usta.ps1"
    exit
  }
  Start-Sleep 60
}
Durum '48 saatte bitmedi, beklemekten vazgecildi'
