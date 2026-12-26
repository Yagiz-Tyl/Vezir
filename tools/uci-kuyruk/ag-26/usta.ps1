# Ag paketi 26: botun o anki agindan baslayan yeni ag (piyon ciftleri + vezirli cikis kovasi + konum seyreltme + yeni LR duzeni),
# o anki aga karsi mac, sonra bot gecenle acilir. 25 Aralik paketinden SONRA calisir; taban agi (t ya da k) ve aramayi (main, y-0, y-1) kendisi bulur.
# Baslatma: Testleri-Baslat.bat (ya da Baslat.ps1). Yeniden baslatilabilir: egitim ve mac kaldigi yerden surer.
# Yarida kesip botu acmak icin: ag-26\BOTU-AC.txt olustur. Her seyi durdurmak icin: DUR.txt.
param([switch]$Kuru, [int]$Son = 120, [string]$Lr = '0.0004', [string]$SecArama = "", [switch]$OncekiniBirak)   # -Kuru: yalniz denetler, bota dokunmaz; -SecArama main|y-0|y-1: aramayi elle sec; -OncekiniBirak: 25 Aralik paketi yarim kaldiysa da basla
. "$PSScriptRoot\ortak.ps1"
$egitici = "$E\vezir-egit-q26.exe"
# Botun ag dosyasinin basi: CVN5 -> t, CVN6 -> k
function TabanMimari($yol) {
  $f = [IO.File]::OpenRead($yol); $x = New-Object byte[] 4; [void]$f.Read($x, 0, 4); $f.Close()
  switch ([Text.Encoding]::ASCII.GetString($x)) { 'CVN5' { 't' } 'CVN6' { 'k' } default { '' } }
}
# Botun exe'si 25 Aralik paketindekilerden hangisi (icerik karsilastirmasi); taninmazsa bos
function BotAramasi {
  $h = (Get-FileHash "$B\vezir-uci.exe" -Algorithm SHA256).Hash
  $l = [ordered]@{ "$K\gece-24ara\bot\a-10.exe" = 'main'; "$K\gece-24ara\bot\k-a-10.exe" = 'main' }
  foreach ($x in 'main', 'y-0', 'y-1') { $l["$ESKI\bot\$x.exe"] = $x; $l["$ESKI\bot\k-$x.exe"] = $x }
  foreach ($d in $l.Keys) { if ((Test-Path $d) -and (Get-FileHash $d -Algorithm SHA256).Hash -eq $h) { return $l[$d] } }
  return ''
}
function OncekiSuruyor {
  return (@(Get-CimInstance Win32_Process | ? { $_.Name -eq 'powershell.exe' -and [string]$_.CommandLine -like '*gece-25ara\usta.ps1*' }).Count -gt 0)
}
function Denetle {
  $ok = $true
  if (OncekiSuruyor) { Durum '25 Aralik paketi hala calisiyor: once o bitmeli'; return $false }
  $eg = "$ESKI\durum.txt"   # duraklatilmis paket saati gelince surer: iki is ayni anda calismasin
  if ((Test-Path $eg) -and -not $OncekiniBirak -and -not ((Get-Content $eg | ? { $_.Trim() } | Select-Object -Last 1) -match 'USTA BITTI')) { Durum '25 Aralik paketi yarim (durum.txt USTA BITTI ile bitmiyor): once onu bitir ya da -OncekiniBirak ile basla'; return $false }
  foreach ($d in 'fastchess.exe', 'uho-50k.epd') { if (-not (Test-Path "$G\$d")) { Copy-Item "$ESKI\$d" "$G\$d" -ErrorAction SilentlyContinue }; if (-not (Test-Path "$G\$d")) { Durum "EKSIK: $d"; $ok = $false } }
  foreach ($d in 'kuyruk.ps1', 'dene-karsilastir.ps1', 'egitici\vezir-egit.exe') { if (-not (Test-Path "$G\$d")) { Durum "EKSIK: $d"; $ok = $false } }
  foreach ($x in $veri) { if (-not (Test-Path "$E\$x")) { Durum "EKSIK veri: $x"; $ok = $false } }
  $bos = [int]((Get-PSDrive C).Free / 1GB); if ($bos -lt 6) { Durum "disk az: $bos GB"; $ok = $false }
  if (-not $ok) { return $false }
  # Secim bir kez yapilir ve dosyaya yazilir: is yarida kalip surdurulurse taban degismesin
  if (Test-Path "$G\taban.txt") { $script:mim, $script:arama = (Get-Content "$G\taban.txt" -TotalCount 1).Trim() -split ' ' }
  else {
    if (-not (Test-Path $ag)) { Durum "EKSIK: $ag"; return $false }
    $script:mim = TabanMimari $ag
    if (-not $script:mim) { Durum 'botun agi taninmadi (CVN5 ya da CVN6 degil)'; return $false }
    $script:arama = if ($SecArama) { $SecArama } else { BotAramasi }
    if ('main', 'y-0', 'y-1' -notcontains $script:arama) { Durum "botun motoru 25 Aralik paketindekilerden degil: paket yeni aramayla yeniden derlenmeli (ya da -SecArama main|y-0|y-1)"; return $false }
    if (-not $Kuru) { Copy-Item $ag "$G\taban.nnue" -Force; "$($script:mim) $($script:arama)" | Out-File -Encoding ascii "$G\taban.txt" }
  }
  $script:tabanAg = if (Test-Path "$G\taban.nnue") { "$G\taban.nnue" } else { $ag }
  $m = $script:mim; $a = $script:arama
  Durum "taban: ag mimarisi $m, arama $a"
  if (-not (MotorDene "$G\motorlar\$m-$a.exe" $G $script:tabanAg)) { $ok = $false }
  foreach ($kl in 'motorlar', 'bot') { if (-not (Test-Path "$G\$kl\$($m)q-$a.exe")) { Durum "EKSIK: $kl\$($m)q-$a.exe"; $ok = $false } }
  return $ok
}
if ($Kuru) { if (Denetle) { Durum 'KURU DENETIM: hepsi hazir' } else { Durum 'KURU DENETIM: eksik var' }; exit }
$mx = New-Object System.Threading.Mutex($false, 'Local\vezir-ag-26')
if (-not $mx.WaitOne(0)) { Durum 'zaten calisiyor, cikildi'; exit }
UykuYok
New-Item -ItemType Directory -Force "$G\sonuclar" | Out-Null
Durum "usta basladi (pid $PID)"
Remove-Item "$G\BOTU-AC.txt", "$G\DUR.txt" -ErrorAction SilentlyContinue
if (-not (Denetle)) { Durum 'on denetim kaldi: hicbir sey baslatilmadi, bota dokunulmadi'; exit 1 }
if (-not (BotuKapat)) { exit 1 }
$eskiM = "$mim-$arama.exe"; $yeniM = "$($mim)q-$arama.exe"; $ad = "q26$mim"
$botExe = ''; $yeniAg = ''
Copy-Item "$G\egitici\vezir-egit.exe" $egitici -Force
AgOrtam $mim $tabanAg $Lr $(if ($mim -eq 'k') { '0.005' } else { '0' })
# 1) Egitimsiz denetim: yeni ag baslangicta taban agla ayni degerleri vermeli, motorlar onu okuyabilmeli
$hazir = AgDenetim $mim "q26$($mim)d" 0 "$G\motorlar\$yeniM" $egitici
if ($hazir) { foreach ($x in "motorlar\$yeniM", "bot\$yeniM") { if (-not (MotorDene "$G\$x" $G "$E\q26$($mim)d.nnue")) { $hazir = $false } } }
if ($hazir -and -not (AyniHamle "$G\motorlar\$eskiM" $tabanAg "$G\motorlar\$yeniM" "$E\q26$($mim)d.nnue")) { $hazir = $false }
# 2) Egitim, 3) taban aga karsi mac
if (-not $hazir) { Durum 'DENETIM KALDI: egitim baslatilmadi' }
elseif (AgEgit $mim $ad $Son "$G\motorlar\$yeniM" $egitici) {
  $r = Test-Oyna 'ag-26' $yeniM $eskiM '8+0.08' 0 5 5000 1 10 "$E\$ad.nnue" $tabanAg
  if ($r -eq 'KABUL') { $yeniAg = "$E\$ad.nnue"; $botExe = "$G\bot\$yeniM" }
}
IsleriDurdur
Remove-Item "$G\BOTU-AC.txt" -ErrorAction SilentlyContinue
BotuAc $botExe $yeniAg
Durum 'USTA BITTI'
