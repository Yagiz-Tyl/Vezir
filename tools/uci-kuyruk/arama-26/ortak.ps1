# Ortak islevler (usta.ps1 bunu yukler). Tum yollar TAM yol: kuyruk.ps1 klasor degistirir, goreli yol guvenilmez.
$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'
if (-not $K) { $K = Split-Path $PSScriptRoot }   # vezir-windows klasoru
$G = "$K\arama-26"; $E = "$K\egitim-gpu"; $B = "$K\VezirBOT"; $ESKI = "$K\ag-26"
$ozet = "$G\sonuclar\ozet.txt"; $ag = "$B\vezir-ag.nnue"
Set-Location $G
function Durum($s) { $l = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') $s"; $l | Out-File -Append -Encoding ascii "$G\durum.txt"; Write-Host $l }
# DIKKAT: PowerShell 5.1'de tek surecte (BotSurec).Count bos doner (23 Ara hatasi); hep @(BotSurec).Count
function BotSurec { Get-CimInstance Win32_Process -Filter "Name='node.exe'" | ? { [string]$_.CommandLine -like '*lichess-bot*' } }
function BotAcik { return (@(BotSurec).Count -gt 0) }
function BotMotoru { @(Get-Process vezir-uci -ErrorAction SilentlyContinue | ? { $_.Path -like "$B\*" }).Count -gt 0 }
function UykuYok {
  try {
    Add-Type -Namespace Vz -Name Uyku -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint f);'
    [void][Vz.Uyku]::SetThreadExecutionState([uint32]2147483649)
  } catch {}
}
# Bot oyundayken kapatilmaz: motor sureci (her oyunda yeni acilir) yok olana kadar beklenir, 3 sn ust uste yoksa oyun yok demektir
function BotuKapat {
  if (-not (BotAcik)) { Durum 'bot zaten kapali'; return $true }
  Durum 'bot acik: surdurdugu oyunun bitmesi bekleniyor'
  $yok = 0
  for ($w = 0; $w -lt 10800; $w++) {
    if (Test-Path "$G\DUR.txt") { Durum 'DUR.txt: baslanmadi, bot acik birakildi'; return $false }
    if (BotMotoru) { $yok = 0 } else { $yok++ }
    if ($yok -ge 3) { break }
    Start-Sleep 1
  }
  if ($yok -lt 3) { Durum 'bot 3 saatte bosa cikmadi, baslanmadi'; return $false }
  BotSurec | % { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  Start-Sleep 5
  if (BotAcik) { Durum 'HATA: bot kapanmadi, baslanmadi'; return $false }
  Durum 'bot kapatildi (oyun yokken)'
  return $true
}
# Yalniz bu isin baslattigi surecler
function IsleriDurdur {
  Get-CimInstance Win32_Process | ? { $_.Name -eq 'powershell.exe' -and [string]$_.CommandLine -like '*arama-26\kuyruk.ps1*' } | % { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  Get-Process fastchess -ErrorAction SilentlyContinue | ? { $_.Path -like "$G\*" } | Stop-Process -Force -ErrorAction SilentlyContinue
  Start-Sleep 2
  Get-Process | ? { $_.Path -like "$G\motorlar\*" } | Stop-Process -Force -ErrorAction SilentlyContinue
  Start-Sleep 3
}
# $true: devam; $false: erken bitir (bot acilsin)
function Devam {
  if (Test-Path "$G\DUR.txt") { Durum 'DUR.txt: her sey durduruldu, bot acilmadi'; IsleriDurdur; exit }
  if (Test-Path "$G\BOTU-AC.txt") { return $false }
  if (BotAcik) { Durum 'bot disaridan acilmis: is durduruldu (bot ve test ayni anda olmaz)'; IsleriDurdur; exit }
  return $true
}
function Karar($ad) {
  if (-not (Test-Path $ozet)) { return '' }
  $s = Get-Content $ozet -Encoding UTF8 | ? { $_ -match "^\S+ \S+ $([regex]::Escape($ad)) \(" } | Select-Object -Last 1
  if (-not $s) { return '' }
  if ($s -match ': KABUL') { return 'KABUL' } elseif ($s -match ': RED') { return 'RED' } elseif ($s -match ': karar yok') { return 'KARARSIZ' }
  return ''
}
# Bir testi (yoksa/yarimsa) oynatir; sonuc KABUL / RED / KARARSIZ / HATA / DURDU
function Test-Oyna($ad, $yeni, $eski, $tc, $elo0, $elo1, $enCok, $is, $es, $yeniAgi, $eskiAgi) {
  $k = Karar $ad
  if ($k -and (Test-Path "$G\sonuclar\$ad.bitti")) { return $k }
  $t = [ordered]@{ ad = $ad; yeni = "motorlar/$yeni"; eski = "motorlar/$eski"; tc = $tc; sprt = @($elo0, $elo1); enCok = $enCok; is = $is; es = $es
    yeniSecenek = @{ EvalFile = $yeniAgi }; eskiSecenek = @{ EvalFile = $eskiAgi } }
  for ($deneme = 1; $deneme -le 3; $deneme++) {
    if (-not (Devam)) { return 'DURDU' }
    [IO.File]::WriteAllText("$G\kuyruk.json", '[' + ($t | ConvertTo-Json -Depth 5) + ']')
    Durum "test $ad ($yeni / $eski, $tc, is $is) deneme $deneme"
    $p = Start-Process powershell.exe -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File $G\kuyruk.ps1" -WorkingDirectory $G -WindowStyle Hidden -PassThru
    while (-not $p.HasExited) { Start-Sleep 15; if (-not (Devam)) { IsleriDurdur; return 'DURDU' } }
    $k = Karar $ad
    if ($k -and (Test-Path "$G\sonuclar\$ad.bitti")) { $satir = Get-Content $ozet -Encoding UTF8 | ? { $_ -like "* $ad (*" } | Select-Object -Last 1; Durum "test $ad sonuc: $k | $satir"; return $k }
    Durum "test $ad beklenmedik bitti"; IsleriDurdur
  }
  return 'HATA'
}
function MotorDene($exe, $kls, $agDosya) {
  $gir = "$G\dene-giris.txt"; $cik = "$G\dene-cikis.txt"
  $ek = if ($agDosya) { "setoption name EvalFile value $agDosya`n" } else { '' }
  [IO.File]::WriteAllText($gir, "uci`n$($ek)position fen r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1`neval`ngo depth 12`n" + ("isready`n" * 3))
  $p = Start-Process $exe -WorkingDirectory $kls -RedirectStandardInput $gir -RedirectStandardOutput $cik -WindowStyle Hidden -PassThru
  if (-not $p.WaitForExit(60000)) { $p.Kill(); Durum "motor denemesi bitmedi: $exe"; return $false }
  $o = Get-Content $cik
  $tamam = ([bool]($o -match '^bestmove [a-h][1-8]') -and -not ($o -match 'EvalFile yuklenemedi') -and ($agDosya -or -not ($o -match 'yuklenemedi')))
  if (-not $tamam) { Durum "motor denemesi KALDI $(Split-Path $exe -Leaf): $(($o | Select-Object -Last 4) -join ' | ')" }
  return $tamam
}
# Iki motor kendi aglariyla ayni konumda ayni dugum sayisini veriyor mu (egitimsiz yeni ag = taban ag)
function AyniHamle($m1, $a1, $m2, $a2) {
  $d = @()
  foreach ($x in @(@($m1, $a1), @($m2, $a2))) {
    if (-not (MotorDene $x[0] $G $x[1])) { return $false }
    $s = Get-Content "$G\dene-cikis.txt" | ? { $_ -match '^info depth 12 .*nodes (\d+)' } | Select-Object -Last 1
    $d += [regex]::Match([string]$s, 'nodes (\d+)').Groups[1].Value
  }
  Durum "baslangic agi taban agla ayni mi: $($d[0]) / $($d[1]) dugum"
  return ($d[0] -and $d[0] -eq $d[1])
}
# Botu $exe ile acar; olmazsa eski exe'ye doner. Bir kez acilinca ikinci kez denemez.
function BotuAc($exe, $yeniAg) {
  if (BotAcik) { Durum 'bot zaten acik'; return }
  $yedek = "$B\vezir-uci-yedek-arama26.exe"
  if ($exe) {
    Durum "bot hazirlaniyor: $(Split-Path $exe -Leaf)"
    if (-not (Test-Path $yedek)) { Copy-Item "$B\vezir-uci.exe" $yedek }
    Copy-Item $exe "$B\vezir-uci.exe" -Force
    if ($yeniAg) {
      if (-not (Test-Path "$B\vezir-ag-yedek-arama26.nnue")) { Copy-Item $ag "$B\vezir-ag-yedek-arama26.nnue" }
      Copy-Item $yeniAg $ag -Force; Durum "bot agi: $(Split-Path $yeniAg -Leaf)"
    }
    if (-not (MotorDene "$B\vezir-uci.exe" $B '')) { Durum 'yeni motor denemeyi gecemedi, eski exe geri kondu'; Copy-Item $yedek "$B\vezir-uci.exe" -Force
      if ($yeniAg) { Copy-Item "$B\vezir-ag-yedek-arama26.nnue" $ag -Force } }
  } else { Durum 'yeni surum yok, bot bugunku exe ile acilacak' }
  $gun = "$B\bot-gunluk.txt"; $once = if (Test-Path $gun) { (Get-Item $gun).Length } else { 0 }
  for ($i = 1; $i -le 3; $i++) {
    if (BotAcik) { break }
    if ($i % 2) { Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = "cmd /c `"$B\Botu-Baslat-11.bat`""; CurrentDirectory = $B } | Out-Null }
    else { Start-Process explorer.exe -ArgumentList "$B\Botu-Baslat-11.bat" }
    for ($w = 0; $w -lt 18; $w++) { Start-Sleep 5; if (BotAcik) { break } }
  }
  if (-not (BotAcik)) { Durum 'HATA: bot acilamadi'; return }
  for ($w = 0; $w -lt 24; $w++) { if ((Test-Path $gun) -and (Get-Item $gun).Length -gt $once) { Durum "BOT ACILDI, gunluge yaziyor"; return }; Start-Sleep 5 }
  Durum 'bot sureci acik ama 2 dakikada gunluge yazmadi: pencereye bak'
}
