# Gece 24 Ara paketi: arama testleri sirayla, sonra bot kabul edilenlerle acilir. Baslatma: Testleri-Baslat.bat (ya da Baslat.ps1).
# Yeniden baslatilabilir: biten testler atlanir, yarim kalan kaldigi yerden surer.
# Testi yarida kesip botu acmak icin: gece-24ara\BOTU-AC.txt olustur. Her seyi durdurmak icin: DUR.txt.
param([switch]$Kuru, [switch]$AgYok)   # -AgYok: sondaki ag egitimi yapilmaz; -Kuru: yalniz denetler: hicbir mac baslatmaz, bota dokunmaz
. "$PSScriptRoot\ortak.ps1"
$plan = Get-Content "$G\paketler.json" -Raw -Encoding UTF8 | ConvertFrom-Json
$aileler = [ordered]@{ a = @($plan.ince); y = @($plan.yedek) }   # a: buyuk paket + ince ayarlar, y: buyuk paket gecmezse tek tek
function Denetle {
  $ok = $true
  foreach ($d in 'fastchess.exe', 'uho-50k.epd') { if (-not (Test-Path "$G\$d")) { Copy-Item "$ESKI\$d" "$G\$d" -ErrorAction SilentlyContinue }; if (-not (Test-Path "$G\$d")) { Durum "EKSIK: $d"; $ok = $false } }
  if (-not (Test-Path $ag)) { Durum "EKSIK: $ag"; return $false }
  $h = (Get-FileHash $ag -Algorithm SHA256).Hash
  if (-not $h.StartsWith($agSha)) { Durum "ag beklenen dosya degil ($($h.Substring(0,8)))"; $ok = $false }
  if (-not (MotorDene "$G\motorlar\main.exe" $G $ag)) { $ok = $false }
  foreach ($f in $aileler.Keys) {
    $n = $aileler[$f].Count; $bek = [math]::Pow(2, $n)
    foreach ($kl in 'motorlar', 'bot') {
      $say = @(Get-ChildItem "$G\$kl" -Filter "$f-*.exe").Count
      if ($say -ne $bek) { Durum "exe sayisi tutmuyor: $kl $f $say, beklenen $bek"; $ok = $false }
      foreach ($x in @(('0' * $n), ('1' * $n))) { if (-not (MotorDene "$G\$kl\$f-$x.exe" $G $ag)) { $ok = $false } }
    }
  }
  return $ok
}
# Bir ailenin testlerini sirayla oynatir: her test, o ana kadar gecenlerin ustune. Donen: gecenlerin 0/1 dizisi
function Aile($f) {
  $l = $aileler[$f]; $n = $l.Count; $gecen = '0' * $n
  for ($i = 0; $i -lt $n; $i++) {
    $p = $l[$i]; $yeni = $gecen.Substring(0, $i) + '1' + $gecen.Substring($i + 1)
    $r = Test-Oyna $p.ad "$f-$yeni.exe" "$f-$gecen.exe" $p.tc $p.elo0 $p.elo1 $p.enCok $(if ($p.is) { $p.is } else { 1 }) $(if ($p.es) { $p.es } else { 10 }) $ag $ag
    if ($r -eq 'DURDU') { $script:sur = $false; break }
    if ($r -eq 'KABUL') { $gecen = $yeni; Durum "gecti: $($p.ad)" }
  }
  return $gecen
}
if ($Kuru) { if (Denetle) { Durum 'KURU DENETIM: hepsi hazir' } else { Durum 'KURU DENETIM: eksik var' }; exit }
$mx = New-Object System.Threading.Mutex($false, 'Local\vezir-gece-24')
if (-not $mx.WaitOne(0)) { Durum 'zaten calisiyor, cikildi'; exit }
UykuYok
New-Item -ItemType Directory -Force "$G\sonuclar" | Out-Null
Durum "usta basladi (pid $PID)"
Remove-Item "$G\BOTU-AC.txt", "$G\DUR.txt" -ErrorAction SilentlyContinue
if (-not (Denetle)) { Durum 'on denetim kaldi: hicbir sey baslatilmadi, bota dokunulmadi'; exit 1 }
if (-not (BotuKapat)) { exit 1 }
$sur = $true; $kabul = ''; $p = $plan.buyuk
$r = Test-Oyna $p.ad "a-$('0' * $aileler.a.Count).exe" 'main.exe' $p.tc $p.elo0 $p.elo1 $p.enCok 1 10 $ag $ag
if ($r -eq 'KABUL') { $kabul = "a-$(Aile 'a')" }
elseif ($r -ne 'DURDU') { $tek = Aile 'y'; if ($tek -match '1') { $kabul = "y-$tek" } }
else { $sur = $false }
"$kabul" | Out-File -Encoding ascii "$G\kabul.txt"
Durum "ARAMA TESTLERI BITTI, gecen surum: $(if ($kabul) { $kabul } else { 'yok' })"
# Son adim: bugunku agi oyun sonuclariyla kisa sure daha egit (yaklasik 1,5 saat), sonra o agi sinayan mac
$yeniAg = ''
if ($sur -and -not $AgYok) {
  $x = if ($kabul) { "$kabul.exe" } else { 'main.exe' }
  if (AgEgit 't' 't1024-w' 210 240 't1024-bt4-210' '0.0025' '0.3' "$E\sprt-t\motorlar\vezir-t.exe" "$E\vezir-egit-t.exe") {
    $r = Test-Oyna 'ag-w-24' $x $x '8+0.08' 0 5 4000 1 10 "$E\t1024-w.nnue" $ag
    if ($r -eq 'KABUL') { $yeniAg = "$E\t1024-w.nnue" }
  }
}
IsleriDurdur
Remove-Item "$G\BOTU-AC.txt" -ErrorAction SilentlyContinue
BotuAc $(if ($kabul) { "$G\bot\$kabul.exe" } else { '' }) $yeniAg
Durum 'USTA BITTI'
