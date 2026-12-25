# Gece 25 Ara paketi (tek kapanis): yeni arama -> cok cekirdekte ortak tablolar -> cok katmanli ag (egitim + mac) -> bot gecenlerle acilir.
# Baslatma: Testleri-Baslat.bat (ya da Baslat.ps1). Yeniden baslatilabilir: biten adim atlanir, yarim kalan kaldigi yerden surer.
# Yarida kesip botu acmak icin: gece-25ara\BOTU-AC.txt olustur. Her seyi durdurmak icin: DUR.txt.
param([switch]$Kuru, [switch]$AgYok, [int]$Son = 200)   # -Kuru: yalniz denetler, mac yok, bota dokunmaz; -AgYok: ag egitimi yapilmaz
. "$PSScriptRoot\ortak.ps1"
$egitici = "$E\vezir-egit-k25.exe"
function Denetle {
  $ok = $true
  foreach ($d in 'fastchess.exe', 'uho-50k.epd') { if (-not (Test-Path "$G\$d")) { Copy-Item "$ESKI\$d" "$G\$d" -ErrorAction SilentlyContinue }; if (-not (Test-Path "$G\$d")) { Durum "EKSIK: $d"; $ok = $false } }
  foreach ($d in 'kuyruk.ps1', 'dene-karsilastir.ps1') { if (-not (Test-Path "$G\$d")) { Durum "EKSIK: $d"; $ok = $false } }
  if (-not (Test-Path $ag)) { Durum "EKSIK: $ag"; return $false }
  $h = (Get-FileHash $ag -Algorithm SHA256).Hash
  if (-not $h.StartsWith($agSha)) { Durum "ag beklenen dosya degil ($($h.Substring(0,8)))"; $ok = $false }
  foreach ($x in 'main', 'y-0', 'y-1') { if (-not (MotorDene "$G\motorlar\$x.exe" $G $ag)) { $ok = $false } }
  foreach ($x in 'y-0', 'y-1') { if (-not (MotorDene "$G\bot\$x.exe" $G $ag)) { $ok = $false } }
  if (-not $AgYok) {
    foreach ($x in 'main', 'y-0', 'y-1') { foreach ($kl in 'motorlar', 'bot') { if (-not (Test-Path "$G\$kl\k-$x.exe")) { Durum "EKSIK: $kl\k-$x.exe"; $ok = $false } } }
    if (-not (Test-Path "$G\egitici\vezir-egit.exe")) { Durum 'EKSIK: egitici'; $ok = $false }
    foreach ($a in '02-feb', '01-jan') { if (-not (Test-Path "$E\test80-2024-$a-2tb7p.min-v2.v6.relabel-BT4-tf13tune-histfix.binpack")) { Durum "EKSIK veri: $a"; $ok = $false } }
    $bos = [int]((Get-PSDrive C).Free / 1GB); if ($bos -lt 6) { Durum "disk az: $bos GB"; $ok = $false }
  }
  return $ok
}
if ($Kuru) { if (Denetle) { Durum 'KURU DENETIM: hepsi hazir' } else { Durum 'KURU DENETIM: eksik var' }; exit }
$mx = New-Object System.Threading.Mutex($false, 'Local\vezir-gece-25')
if (-not $mx.WaitOne(0)) { Durum 'zaten calisiyor, cikildi'; exit }
UykuYok
New-Item -ItemType Directory -Force "$G\sonuclar" | Out-Null
Durum "usta basladi (pid $PID)"
Remove-Item "$G\BOTU-AC.txt", "$G\DUR.txt" -ErrorAction SilentlyContinue
if (-not (Denetle)) { Durum 'on denetim kaldi: hicbir sey baslatilmadi, bota dokunulmadi'; exit 1 }
if (-not (BotuKapat)) { exit 1 }
$sur = $true; $taban = 'main'; $yeniAg = ''; $botExe = ''
# 1) Yeni arama + hiz, bugunku bota karsi (tek cekirdek)
$r = Test-Oyna 'arama-25' 'y-0.exe' 'main.exe' '8+0.08' 0 5 4000 1 10 $ag $ag
if ($r -eq 'KABUL') { $taban = 'y-0' } elseif ($r -eq 'DURDU') { $sur = $false }
# 2) Cekirdeklerin ortak ogrenmesi (4 cekirdek): bu motorda ancak yeni arama gectiyse
if ($sur -and $taban -eq 'y-0') {
  $r = Test-Oyna 'ortak-25' 'y-1.exe' 'y-0.exe' '4+0.04' 0 5 2400 4 3 $ag $ag
  if ($r -eq 'KABUL') { $taban = 'y-1' } elseif ($r -eq 'DURDU') { $sur = $false }
}
$taban | Out-File -Encoding ascii "$G\kabul.txt"
Durum "ARAMA TESTLERI BITTI, gecen surum: $taban"
if ($taban -ne 'main') { $botExe = "$G\bot\$taban.exe" }
# 3) Cok katmanli ag: sifirdan egitim (~9-10 saat), uyum denetimleri, bugunku aga karsi mac
if ($sur -and -not $AgYok) {
  Copy-Item "$G\egitici\vezir-egit.exe" $egitici -Force
  $motorK = "$G\motorlar\k-main.exe"
  if (AgDenetim 'k' 'k25d' 0 $motorK $egitici) {
    # k motorlarinin hepsi bu agi okuyup hamle uretebiliyor mu (saatlerce egitimden once)
    foreach ($x in "motorlar\k-$taban", "bot\k-$taban") { if (-not (MotorDene "$G\$x.exe" $G "$E\k25d.nnue")) { $sur = $false } }
    $adK = 'k25r'; $tamam = $false; $kaldi = "$G\k25r.kaldi"
    if ($sur -and -not (Test-Path $kaldi)) {
      $tamam = AgEgit 'k' $adK 0 $Son '' '0.001' '0' $motorK $egitici 'ranger' '0.005'
      # Ranger ekran kartinda ilk kez deneniyor: basta bozulursa bilinen iyilestiriciyle bastan (sonradan bozulursa sure kalmaz, bot acilir)
      if (-not $tamam -and $script:agNeden -ne 'DURDU') { if (Test-Path "$E\checkpoints\k25r-50") { $sur = $false } else { 'kaldi' | Out-File -Encoding ascii $kaldi } }
    }
    if ($sur -and -not $tamam -and (Test-Path $kaldi)) { Durum 'Ranger basta kaldi, AdamW ile bastan'; $adK = 'k25a'; $tamam = AgEgit 'k' $adK 0 $Son '' '0.001' '0' $motorK $egitici 'adamw' '0.005' }
    if ($tamam) {
      $r = Test-Oyna 'ag-k-25' "k-$taban.exe" "$taban.exe" '8+0.08' 0 5 4000 1 10 "$E\$adK.nnue" $ag
      if ($r -eq 'KABUL') { $yeniAg = "$E\$adK.nnue"; $botExe = "$G\bot\k-$taban.exe" }
    }
  } else { Durum 'UYUMSUZ: egitim baslatilmadi' }
}
IsleriDurdur
Remove-Item "$G\BOTU-AC.txt" -ErrorAction SilentlyContinue
BotuAc $botExe $yeniAg
Durum 'USTA BITTI'
