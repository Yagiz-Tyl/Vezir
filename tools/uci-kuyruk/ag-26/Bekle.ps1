# 25 Aralik paketi bitince (durum.txt son satiri USTA BITTI) ag paketini kendiliginden baslatir. Baslatma: Baslat.ps1 -Betik Bekle.ps1
# Vazgecmek icin: ag-26\IPTAL.txt olustur. En cok 48 saat bekler.
. "$PSScriptRoot\ortak.ps1"
# 'evet': son ag maci sonuclandi ya da ag basarisiz bitti. 'erken': BOTU-AC ile yarida kesildi (o da USTA BITTI yazar), bot istendigi icin acik kalmali
function OncekiBitti {
  $l = @(Get-Content "$ESKI\durum.txt" -ErrorAction SilentlyContinue | ? { $_.Trim() })
  if (-not $l.Count -or $l[-1] -notmatch 'USTA BITTI') { return 'hayir' }
  if ($l -match 'test ag-k-25 sonuc:') { return 'evet' }
  $bas = 0; for ($i = 0; $i -lt $l.Count; $i++) { if ($l[$i] -match 'usta basladi|AdamW ile bastan') { $bas = $i } }
  if ($l[$bas..($l.Count - 1)] -match 'UYUMSUZ:|adimda denetimi gecemedi|egitim bozuldu|motor denemesi KALDI|beklenmedik bitti \(deneme 3\)|test ag-k-25 beklenmedik|EKSIK veri|disk az') { return 'evet' }
  return 'erken'
}
$mx = New-Object System.Threading.Mutex($false, 'Local\vezir-ag-26-bekle')
if (-not $mx.WaitOne(0)) { Durum 'zaten bekliyor, cikildi'; exit }
Remove-Item "$G\IPTAL.txt" -ErrorAction SilentlyContinue
UykuYok
$soylendi = $false
Durum "25 Aralik paketinin bitmesi bekleniyor (pid $PID)"
for ($w = 0; $w -lt 2880; $w++) {
  if (Test-Path "$G\IPTAL.txt") { Durum 'IPTAL.txt: beklemekten vazgecildi'; exit }
  $bitti = OncekiBitti
  if ($bitti -eq 'erken' -and -not $soylendi) { $soylendi = $true; Durum '25 Aralik paketi testler bitmeden bot icin kapatilmis: bot kapatilmaz, paketin surdurulup bitmesi bekleniyor' }
  if ($bitti -eq 'evet') {
    Durum '25 Aralik paketi bitti, ag paketi baslatiliyor'
    Start-Sleep 60   # eski usta sureci kapansin
    & powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$G\usta.ps1"
    exit
  }
  Start-Sleep 60
}
Durum '48 saatte bitmedi, beklemekten vazgecildi'
