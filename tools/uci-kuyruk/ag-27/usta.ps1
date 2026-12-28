# Ag paketi 27: sifirdan yeni ag (k25r tarifi), dort aylik veriyle; botun o anki agina karsi mac; ardindan duzeltme tablosu maci (corr3-27, motor). Bot gecenlerle acilir.
# Sira: eksik iki ay iner (bot acikken) -> bot kapanir -> egitim hizi denemesi -> egitim -> ag maci -> motor maci -> bot acilir.
# Baslatma: Testleri-Baslat.bat (ya da Baslat.ps1). Yeniden baslatilabilir: indirme, egitim ve mac kaldigi yerden surer.
# Yarida kesip botu acmak icin: ag-27\BOTU-AC.txt olustur. Yalniz ag macini gecmek icin: AG-GEC.txt. Her seyi durdurmak icin: DUR.txt.
param([switch]$Kuru, [switch]$YalnizVeri, [int]$Son = 240, [string]$Lr = '0.001', [string]$Hiz = '15M')   # -Kuru: yalniz denetler; -YalnizVeri: yalniz indirir, bota dokunmaz; -Hiz: indirme hiz siniri
. "$PSScriptRoot\ortak.ps1"
$enAzBos = 8   # GB: egitim kayitlari icin indirmeden sonra kalmasi gereken bos yer
$egitici = "$E\vezir-egit-r27.exe"; $ad = 'r27'
function OncekiSuruyor {
  return (@(Get-CimInstance Win32_Process | ? { $_.Name -eq 'powershell.exe' -and [string]$_.CommandLine -match '(gece-25ara|ag-26|arama-26)\\(usta|Bekle|sirada-bekle)\.ps1' }).Count -gt 0)
}
# Botun exe'si arama-26'nin hangi surumu (icerik karsilastirmasi); mac ayni surumun kucuk tablolu exe'siyle oynanir
function MacMotoru {
  $h = (Get-FileHash "$B\vezir-uci.exe" -Algorithm SHA256).Hash
  foreach ($d in @(Get-ChildItem "$ESKI\bot" -Filter 'k-*.exe' -ErrorAction SilentlyContinue)) {
    if ((Get-FileHash $d.FullName -Algorithm SHA256).Hash -eq $h -and (Test-Path "$ESKI\motorlar\$($d.Name)")) { return $d.Name }
  }
  return ''
}
# Duzeltme tablosu maci: iki exe yan yana derlendi, taban botun k-z-0s'i ile ayni aramayi yapar; bot baska motordaysa ya da exe'ler bozuksa mac atlanir
$corrOzet = @{ 'motorlar\k-corr3.exe' = 'b9c19710913c7d0c34a0ae3b908650e2dc82be268aac61a30c3236699b7c0c21'; 'motorlar\k-taban.exe' = 'cfb7eae8a01b84117d5c7331970c67e7b251870cd1801187074293ad5407eebe'; 'bot\k-corr3.exe' = '2063999f28815bff1d9b0a0a3abb210f8b929a1fdff72a0c000cbf407f9073f3' }
function CorrHazir {
  if ($script:motor -ne 'k-z-0s.exe') { Durum "corr3-27 atlanacak: botun motoru k-z-0s degil"; return $false }
  foreach ($d in $corrOzet.Keys) {
    if (-not (Test-Path "$G\$d") -or (Get-FileHash "$G\$d" -Algorithm SHA256).Hash -ne $corrOzet[$d]) { Durum "corr3-27 atlanacak: $d eksik ya da farkli"; return $false }
    if (-not (MotorDene "$G\$d" $G $script:tabanAg)) { Durum 'corr3-27 atlanacak'; return $false }
  }
  Durum 'corr3-27 hazir'; return $true
}
function Denetle {
  $ok = $true
  if (OncekiSuruyor) { Durum 'onceki paket hala calisiyor ya da sirada bekliyor: once o bitmeli'; return $false }
  New-Item -ItemType Directory -Force "$G\motorlar" | Out-Null
  foreach ($d in 'fastchess.exe', 'uho-50k.epd') { if (-not (Test-Path "$G\$d")) { Copy-Item "$ESKI\$d" "$G\$d" -ErrorAction SilentlyContinue }; if (-not (Test-Path "$G\$d")) { Durum "EKSIK: $d"; $ok = $false } }
  foreach ($d in 'kuyruk.ps1', 'dene-karsilastir.ps1', 'egitici\vezir-egit.exe', 'egitici\hiz-olc.ps1') { if (-not (Test-Path "$G\$d")) { Durum "EKSIK: $d"; $ok = $false } }
  if (-not (Test-Path $ag)) { Durum "EKSIK: $ag"; return $false }
  # Taban bir kez secilir ve yazilir: is yarida kalip surdurulurse degismesin
  if (Test-Path "$G\taban.txt") { $script:motor = (Get-Content "$G\taban.txt" -TotalCount 1).Trim(); $script:tabanAg = "$G\taban.nnue" }
  else {
    $f = [IO.File]::OpenRead($ag); $x = New-Object byte[] 4; [void]$f.Read($x, 0, 4); $f.Close()
    if ([Text.Encoding]::ASCII.GetString($x) -ne 'CVN6' -or (Get-Item $ag).Length -ne $agBoyu) { Durum 'botun agi k25r biciminde degil: paket yeniden hazirlanmali'; return $false }
    $script:motor = MacMotoru
    if (-not $script:motor) { Durum "botun motoru arama-26'dakilerden degil: paket yeniden hazirlanmali"; return $false }
    Copy-Item "$ESKI\motorlar\$($script:motor)" "$G\motorlar\$($script:motor)" -Force
    $script:tabanAg = $ag
    if (-not $Kuru -and -not $YalnizVeri) { Copy-Item $ag "$G\taban.nnue" -Force; $script:tabanAg = "$G\taban.nnue"; $script:motor | Out-File -Encoding ascii "$G\taban.txt" }
  }
  Durum "taban: botun agi, motor $($script:motor)"
  if (-not (MotorDene "$G\motorlar\$($script:motor)" $G $script:tabanAg)) { $ok = $false }
  $script:corr = CorrHazir   # eksikse yalniz bu mac atlanir, egitim surer
  # Yer: inecek dosyalar + egitim payi. Yetmiyorsa hic baslanmaz
  $gerek = $enAzBos
  foreach ($a in $aylar) {
    if (Test-Path "$E\$($a.ad)") { continue }
    $var = if (Test-Path "$E\$($a.ad).part") { (Get-Item "$E\$($a.ad).part").Length } else { 0 }
    $gerek += [math]::Max([double]0, [double](1.02 * $a.boy - $var)) / 1GB; Durum "inecek: $($a.ay)"
  }
  $bos = BosGB; Durum "disk: $([int]$bos) GB bos, $([math]::Ceiling($gerek)) GB gerek"
  if ($bos -lt $gerek) { Durum 'DISK YETMIYOR: once yer acilmali'; $ok = $false }
  return $ok
}
if ($Kuru) { if (Denetle) { Durum 'KURU DENETIM: hepsi hazir' } else { Durum 'KURU DENETIM: eksik var' }; exit }
$mx = New-Object System.Threading.Mutex($false, 'Local\vezir-ag-27')
if (-not $mx.WaitOne(0)) { Durum 'zaten calisiyor, cikildi'; exit }
UykuYok
New-Item -ItemType Directory -Force "$G\sonuclar" | Out-Null
Durum "usta basladi (pid $PID)"
Remove-Item "$G\BOTU-AC.txt", "$G\DUR.txt" -ErrorAction SilentlyContinue
if (-not (Denetle)) { Durum 'on denetim kaldi: hicbir sey baslatilmadi, bota dokunulmadi'; exit 1 }
if (-not (VeriIndir)) { Durum 'veri hazir degil: egitim baslatilmadi, bota dokunulmadi'; exit 1 }
if ($YalnizVeri) { Durum 'VERI HAZIR'; exit }
if (-not (BotuKapat)) { exit 1 }
$yeniAg = ''; $m = "$G\motorlar\$motor"
$ayar = HizSec
if ($ayar -ne 'DURDU') {
  Copy-Item $(if ($ayar -eq 'eski') { "$E\vezir-egit-k25.exe" } else { "$G\egitici\vezir-egit.exe" }) $egitici -Force
  AgOrtam $Lr ($ayar -eq 'sirala')
  # 1) Egitimsiz denetim: egitici ile motor ayni rastgele agi ayni okumali. Surdururken atlanir
  $hazir = (Test-Path "$G\denetim0.tamam") -or (AgDenetim 'r27d' 0 $m $egitici)
  if (-not $hazir) { Durum 'DENETIM KALDI: egitim baslatilmadi' }
  else {
    'tamam' | Out-File -Encoding ascii "$G\denetim0.tamam"
    # 2) Egitim, 3) botun agina karsi mac (iki tarafta ayni motor)
    if (AgEgit $ad $Son $m $egitici) {
      Durum "AG HAZIR: $E\$ad.nnue (buluta kopyalanirsa orada da denenir)"
      if ((Test-Oyna 'ag-27' $motor $motor '8+0.08' 0 5 5000 1 10 "$E\$ad.nnue" $tabanAg) -eq 'KABUL') { $yeniAg = "$E\$ad.nnue" }
    }
  }
}
# 4) Motor maci: o an gecerli agla, iki tarafta ayni ag. BOTU-AC.txt varsa atlanir. Hata duzeltmesi: gerilemiyorsa alinir
$yeniExe = ''
if ($corr) {
  $macAg = if ($yeniAg) { $yeniAg } else { $tabanAg }
  if ((Test-Oyna 'corr3-27' 'k-corr3.exe' 'k-taban.exe' '4+0.04' -10 0 3000 4 3 $macAg $macAg) -eq 'KABUL') { $yeniExe = "$G\bot\k-corr3.exe" }
}
IsleriDurdur
Remove-Item "$G\BOTU-AC.txt" -ErrorAction SilentlyContinue
BotuAc $yeniAg $yeniExe
Durum 'USTA BITTI'
