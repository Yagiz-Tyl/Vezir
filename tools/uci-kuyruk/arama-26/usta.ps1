# Arama paketi 26: ag ayni kalir, yalniz motor degisir. Sirayla: yeni arama + hiz -> cok cekirdek -> sure plani; sonra bot gecenle acilir.
# ag-26 paketinden SONRA calisir; botun o anki agini (t, k, tq, kq) kendisi bulur, eski motoru ag-26 klasorunden alir.
# Baslatma: Testleri-Baslat.bat (ya da Baslat.ps1). Yeniden baslatilabilir: biten test atlanir, yarim kalan kaldigi yerden surer.
# Yarida kesip botu acmak icin: arama-26\BOTU-AC.txt olustur. Her seyi durdurmak icin: DUR.txt.
param([switch]$Kuru, [switch]$OncekiniBirak)   # -Kuru: yalniz denetler, bota dokunmaz; -OncekiniBirak: ag-26 yarim kaldiysa da basla
. "$PSScriptRoot\ortak.ps1"
# Botun agi: CVN5 -> t, CVN6 -> k, CVN7 -> piyon ciftli/vezirli hali (tq, kq). Bilinmeyen secenekli CVN7 taninmaz.
function AgMimari($yol) {
  $f = [IO.File]::OpenRead($yol); $x = New-Object byte[] 128; [void]$f.Read($x, 0, 128); $f.Close()
  switch ([Text.Encoding]::ASCII.GetString($x, 0, 4)) {
    'CVN5' { return 't' }
    'CVN6' { return 'k' }
    'CVN7' { if ($x[72] -ne 3) { return '' }; if ($x[20] -eq 2) { return 'kq' } else { return 'tq' } }
  }
  return ''
}
# Botun exe'si beklenen eski motor mu (icerik karsilastirmasi)
function BotEskiMi($m) {
  $h = (Get-FileHash "$B\vezir-uci.exe" -Algorithm SHA256).Hash
  foreach ($d in "$K\gece-25ara\bot\y-1.exe", "$K\gece-25ara\bot\k-y-1.exe", "$ESKI\bot\$m-y-1.exe") { if ((Test-Path $d) -and (Get-FileHash $d -Algorithm SHA256).Hash -eq $h) { return $true } }
  return $false
}
function OncekiSuruyor {
  return (@(Get-CimInstance Win32_Process | ? { $_.Name -eq 'powershell.exe' -and [string]$_.CommandLine -match '(gece-25ara|ag-26)\\(usta|Bekle|sirada-bekle)\.ps1' }).Count -gt 0)
}
function Denetle {
  $ok = $true
  if (OncekiSuruyor) { Durum 'onceki paket hala calisiyor ya da sirada bekliyor: once o bitmeli'; return $false }
  $eg = "$ESKI\durum.txt"
  if (-not $OncekiniBirak -and -not ((Test-Path $eg) -and (Get-Content $eg | ? { $_.Trim() } | Select-Object -Last 1) -match 'USTA BITTI')) { Durum 'ag-26 bitmemis (durum.txt USTA BITTI ile bitmiyor): once onu bitir ya da -OncekiniBirak ile basla'; return $false }
  foreach ($d in 'fastchess.exe', 'uho-50k.epd') { if (-not (Test-Path "$G\$d")) { Copy-Item "$ESKI\$d" "$G\$d" -ErrorAction SilentlyContinue }; if (-not (Test-Path "$G\$d")) { Durum "EKSIK: $d"; $ok = $false } }
  if (-not (Test-Path "$G\kuyruk.ps1")) { Durum 'EKSIK: kuyruk.ps1'; $ok = $false }
  if (-not (Test-Path $ag)) { Durum "EKSIK: $ag"; return $false }
  # Secim bir kez yapilir ve yazilir: is yarida kalip surdurulurse taban degismesin
  if (Test-Path "$G\taban.txt") { $script:mim = (Get-Content "$G\taban.txt" -TotalCount 1).Trim() }
  else {
    $script:mim = AgMimari $ag
    if (-not $script:mim) { Durum 'botun agi taninmadi'; return $false }
    if (-not (BotEskiMi $script:mim)) { Durum 'botun motoru beklenen surum (y-1) degil: paket yeniden derlenmeli'; return $false }
    if (-not $Kuru) { $script:mim | Out-File -Encoding ascii "$G\taban.txt" }
  }
  $m = $script:mim; Durum "ag mimarisi: $m"
  $e = "$ESKI\motorlar\$m-y-1.exe"
  if (Test-Path $e) { Copy-Item $e "$G\motorlar\$m-y-1.exe" -Force } else { Durum "EKSIK: $e"; return $false }
  if (-not (MotorDene "$G\motorlar\$m-y-1.exe" $G $ag)) { $ok = $false }
  foreach ($x in $surumler) { foreach ($kl in 'motorlar', 'bot') { if (-not (MotorDene "$G\$kl\$m-$x.exe" $G $ag)) { $ok = $false } } }
  # Hizlandirma aramayi degistirmez: eski ve hizli motor ayni dugumu vermeli (yeni ag yukleme yolu Windows'ta ilk kez deneniyor)
  if ($ok -and -not (AyniHamle "$G\motorlar\$m-y-1.exe" $ag "$G\motorlar\$m-h.exe" $ag)) { Durum 'hizli motor eskisiyle ayni aramayi yapmiyor'; $ok = $false }
  return $ok
}
$surumler = 'h', 'z-0', 'z-1', 'z-0s', 'z-1s'
if ($Kuru) { if (Denetle) { Durum 'KURU DENETIM: hepsi hazir' } else { Durum 'KURU DENETIM: eksik var' }; exit }
$mx = New-Object System.Threading.Mutex($false, 'Local\vezir-arama-26')
if (-not $mx.WaitOne(0)) { Durum 'zaten calisiyor, cikildi'; exit }
UykuYok
New-Item -ItemType Directory -Force "$G\sonuclar" | Out-Null
Durum "usta basladi (pid $PID)"
Remove-Item "$G\BOTU-AC.txt", "$G\DUR.txt" -ErrorAction SilentlyContinue
if (-not (Denetle)) { Durum 'on denetim kaldi: hicbir sey baslatilmadi, bota dokunulmadi'; exit 1 }
if (-not (BotuKapat)) { exit 1 }
$sur = $true; $taban = 'y-1'
# 1) Yeni arama + hiz (tek cekirdek). Kalirsa yalniz hizli motor denenir: ayni hamleler, daha cabuk
$r = Test-Oyna 'arama-26' "$mim-z-0.exe" "$mim-y-1.exe" '8+0.08' 0 5 4000 1 10 $ag $ag
if ($r -eq 'KABUL') { $taban = 'z-0' } elseif ($r -eq 'DURDU') { $sur = $false }
elseif ((Test-Oyna 'hiz-26' "$mim-h.exe" "$mim-y-1.exe" '8+0.08' 0 5 3000 1 10 $ag $ag) -eq 'KABUL') { $taban = 'h' }
# 2) Cok cekirdek paketi (4 cekirdek), 3) zor hamlede daha uzun dusunme: ancak yeni arama gectiyse
if ($sur -and $taban -eq 'z-0') {
  $r = Test-Oyna 'cekirdek-26' "$mim-z-1.exe" "$mim-z-0.exe" '4+0.04' 0 5 2400 4 3 $ag $ag
  if ($r -eq 'KABUL') { $taban = 'z-1' } elseif ($r -eq 'DURDU') { $sur = $false }
}
if ($sur -and $taban -like 'z-*') {
  $r = Test-Oyna 'sure-26' "$mim-$($taban)s.exe" "$mim-$taban.exe" '8+0.08' 0 5 4000 1 10 $ag $ag
  if ($r -eq 'KABUL') { $taban = "$($taban)s" }
}
$taban | Out-File -Encoding ascii "$G\kabul.txt"
Durum "TESTLER BITTI, gecen surum: $taban"
IsleriDurdur
Remove-Item "$G\BOTU-AC.txt" -ErrorAction SilentlyContinue
BotuAc $(if ($taban -ne 'y-1') { "$G\bot\$mim-$taban.exe" } else { '' }) ''
Durum 'USTA BITTI'
