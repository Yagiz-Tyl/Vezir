# Cok katmanli ag (mimari k): sifirdan egitim (~9 saat), uyum denetimleri, bugunku aga karsi mac, bot acilisi.
# Usta bittikten SONRA, bilgisayar uzun sure bosken baslatilir: Baslat.ps1 -Betik egit-k.ps1 (ya da Ag-Egitimi-Baslat.bat).
# Yeniden baslatilabilir (son kayittan surer). BOTU-AC.txt / DUR.txt ustadaki gibi.
param([int]$Son = 200)
. "$PSScriptRoot\ortak.ps1"
$mx = New-Object System.Threading.Mutex($false, 'Local\vezir-gece-24')
if (-not $mx.WaitOne(0)) { Durum 'zaten calisiyor, cikildi'; exit }
UykuYok
Remove-Item "$G\BOTU-AC.txt", "$G\DUR.txt" -ErrorAction SilentlyContinue
$egitici = "$E\vezir-egit-k.exe"; $motorK = "$G\motorlar\vezir-k.exe"
$kabul = if (Test-Path "$G\kabul.txt") { (Get-Content "$G\kabul.txt" | Select-Object -First 1).Trim() } else { '' }
if (-not (Test-Path "$G\kabul.txt")) { Durum 'kabul.txt yok: once usta bitmeli'; exit 1 }
$taban = if ($kabul) { "$kabul.exe" } else { 'main.exe' }
if (-not (Test-Path $egitici)) { Copy-Item "$G\egitici\vezir-egit.exe" $egitici }
if (-not (BotuKapat)) { exit 1 }
$ek = "$G\motorlar\k-$kabul.exe"; $bk = "$G\bot\k-$kabul.exe"; $r = ''
# Once egitilmemis agla birkac saniyelik denetim: egitici ile motor ayni agi ayni okuyor mu?
if (AgDenetim 'k' 'k0' 0 $motorK $egitici) {
  if (AgEgit 'k' 'k1024' 0 $Son '' '0.001' '0' $motorK $egitici) {
    if ((Test-Path $ek) -and (Test-Path $bk)) { $r = Test-Oyna 'ag-k-24' "k-$kabul.exe" $taban '8+0.08' 0 5 4000 1 10 "$E\k1024.nnue" $ag }
    else { Durum "EKSIK: $ek ya da $bk (agin maci icin derlenmeli)" }
  }
} else { Durum 'UYUMSUZ: egitim baslatilmadi' }
IsleriDurdur
Remove-Item "$G\BOTU-AC.txt" -ErrorAction SilentlyContinue
if ($r -eq 'KABUL') { BotuAc $bk "$E\k1024.nnue" } else { BotuAc '' '' }
Durum 'AG EGITIMI BITTI'
