# Ortak islevler (usta.ps1 bunu yukler). Tum yollar TAM yol: kuyruk.ps1 klasor degistirir, goreli yol guvenilmez.
$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'
if (-not $K) { $K = Split-Path $PSScriptRoot }   # vezir-windows klasoru
$G = "$K\gece-25ara"; $E = "$K\egitim-gpu"; $B = "$K\VezirBOT"; $ESKI = "$K\gece-24ara"
$ozet = "$G\sonuclar\ozet.txt"; $ag = "$B\vezir-ag.nnue"
$agSha = '6A05E006'   # t1024-bt4 (botun bugunku agi) SHA-256 bas kismi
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
  Get-CimInstance Win32_Process | ? { $_.Name -eq 'powershell.exe' -and [string]$_.CommandLine -like '*gece-25ara\kuyruk.ps1*' } | % { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  Get-Process fastchess -ErrorAction SilentlyContinue | ? { $_.Path -like "$G\*" } | Stop-Process -Force -ErrorAction SilentlyContinue
  Start-Sleep 2
  Get-Process | ? { $_.Path -like "$G\motorlar\*" } | Stop-Process -Force -ErrorAction SilentlyContinue
  Get-Process vezir-egit-k25 -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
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
  [IO.File]::WriteAllText($gir, "uci`n$($ek)position fen r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 0 1`neval`ngo depth 12`n" + ("isready`n" * 3))
  $p = Start-Process $exe -WorkingDirectory $kls -RedirectStandardInput $gir -RedirectStandardOutput $cik -WindowStyle Hidden -PassThru
  if (-not $p.WaitForExit(60000)) { $p.Kill(); Durum "motor denemesi bitmedi: $exe"; return $false }
  $o = Get-Content $cik
  $tamam = ([bool]($o -match '^bestmove [a-h][1-8]') -and -not ($o -match 'EvalFile yuklenemedi') -and ($agDosya -or -not ($o -match 'yuklenemedi')))
  if (-not $tamam) { Durum "motor denemesi KALDI $(Split-Path $exe -Leaf): $(($o | Select-Object -Last 4) -join ' | ')" }
  return $tamam
}
# Botu $exe ile acar; olmazsa eski exe'ye doner. Bir kez acilinca ikinci kez denemez.
function BotuAc($exe, $yeniAg) {
  if (BotAcik) { Durum 'bot zaten acik'; return }
  $yedek = "$B\vezir-uci-yedek-2512.exe"
  if (-not $exe -and $yeniAg) { $exe = "$B\vezir-uci.exe.eski"; Copy-Item "$B\vezir-uci.exe" $exe -Force }
  if ($exe) {
    Durum "bot hazirlaniyor: $(Split-Path $exe -Leaf)"
    if (-not (Test-Path $yedek)) { Copy-Item "$B\vezir-uci.exe" $yedek }
    Copy-Item $exe "$B\vezir-uci.exe" -Force
    if ($yeniAg) {
      if (-not (Test-Path "$B\vezir-ag-yedek-2512.nnue")) { Copy-Item $ag "$B\vezir-ag-yedek-2512.nnue" }
      Copy-Item $yeniAg $ag -Force; Durum "bot agi: $(Split-Path $yeniAg -Leaf)"
    }
    if (-not (MotorDene "$B\vezir-uci.exe" $B '')) { Durum 'yeni motor denemeyi gecemedi, eski exe geri kondu'; Copy-Item $yedek "$B\vezir-uci.exe" -Force
      if ($yeniAg) { Copy-Item "$B\vezir-ag-yedek-2512.nnue" $ag -Force } }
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

# --- ag egitimi (mimari t; k icin -mim k) ---
function AgDenetim($mim, $ad, $kayit, $motor, $egitici) {
  Push-Location $E
  $c = & powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$G\dene-karsilastir.ps1" -Mimari $mim -Ad $ad -Kayit $kayit -Veri 'test80-2024-01-jan-2tb7p.min-v2.v6.relabel-BT4-tf13tune-histfix.binpack' -Motor $motor -H 1024 -HT 512 -Egitici $egitici 2>&1
  $kod = $LASTEXITCODE; Pop-Location
  $c | Out-File -Append -Encoding utf8 "$G\dene-ag.log"
  Durum "uyum denetimi $ad-$kayit kod $kod : $(($c | Select-Object -Last 2) -join ' / ')"
  return ($kod -eq 0 -and [bool]($c -match 'UYUMLU:'))
}
# Egitim gercekten ogreniyor mu: kayip dusmeli (NaN/inf olmamali), agin verdigi degerler makul buyuklukte olmali (olu ag ~0 verir)
function AgSaglik($ad, $kayit) {
  $k = @(Get-Content "$G\egit-$ad.log" -ErrorAction SilentlyContinue | % { ($_ -replace "$([char]27)\[[0-9;]*m", '') } | ? { $_ -match 'running loss ([0-9.]+)' } | % { [double]::Parse($Matches[1], [Globalization.CultureInfo]::InvariantCulture) })
  $o = Get-Content "$G\dene-ag.log" -ErrorAction SilentlyContinue | ? { $_ -match 'ortalama \|.*?\| ([0-9.]+) cp' } | % { [double]::Parse(([regex]::Match($_, 'ortalama \|.*?\| ([0-9.]+) cp').Groups[1].Value), [Globalization.CultureInfo]::InvariantCulture) } | Select-Object -Last 1
  $iyi1 = ($k.Count -lt 5) -or ($k[-1] -lt 0.97 * $k[0])
  $iyi2 = ($o -ge 30 -and $o -le 3000)
  Durum "egitim sagligi $ad-$kayit : kayip $(if ($k.Count) { "$($k[0]) -> $($k[-1])" } else { 'okunamadi' }), ortalama deger $o cp"
  return ($iyi1 -and $iyi2)
}
# $kaynak doluysa ilk kayit oradan kopyalanir (surdurme). $true: ag hazir ve motorla uyumlu
function AgEgit($mim, $ad, $bas, $son, $kaynak, $lr, $wdl, $motor, $egitici, $iyi, $seyrek) {
  $script:agNeden = ''
  $boy = 43322016
  if ($mim -eq 't') { $boy = (Get-Item $ag).Length }
  $cik = "$E\$ad.nnue"
  if ((Test-Path $cik) -and (Get-Item $cik).Length -eq $boy) { return (AgDenetim $mim $ad $son $motor $egitici) }
  $v = @('02-feb', '01-jan' | % { "test80-2024-$_-2tb7p.min-v2.v6.relabel-BT4-tf13tune-histfix.binpack" })
  foreach ($x in $v) { if (-not (Test-Path "$E\$x")) { Durum "EKSIK veri: $x"; return $false } }
  $bos = (Get-PSDrive C).Free / 1GB
  if ($bos -lt 6) { Durum "disk az: $([int]$bos) GB, egitim yapilmadi"; return $false }
  if ($kaynak -and -not (Test-Path "$E\checkpoints\$ad-$bas\optimiser_state")) {
    if (-not (Test-Path "$E\checkpoints\$kaynak\optimiser_state")) { Durum "EKSIK kayit: $kaynak"; return $false }
    Copy-Item "$E\checkpoints\$kaynak" "$E\checkpoints\$ad-$bas" -Recurse
  }
  $env:H = '1024'; $env:HT = '512'; $env:WDL = "$wdl"; $env:LR = "$lr"; $env:EVAL_SCALE = '400'; $env:IS = '6'; $env:ESLEME = '6'; $env:KAYIT = '10'
  Remove-Item Env:KOVALAR, Env:PARTI, Env:DENE, Env:DENE_KAYIT, Env:OLCEK -ErrorAction SilentlyContinue
  $env:IYILESTIRICI = $iyi; $env:SEYREK = "$seyrek"
  $denet = @(($bas + 10), ($bas + 40))
  for ($deneme = 1; $deneme -le 3; $deneme++) {
    $s = Get-ChildItem "$E\checkpoints" -Directory | ? { $_.Name -match "^$ad-(\d+)$" -and $_.Name -ne "$ad-0" -and (Test-Path "$($_.FullName)\optimiser_state") } | % { [int]($_.Name -replace '.*-', '') } | Sort-Object | Select-Object -Last 1
    if ($s) { $env:DEVAM = "$s" } else { Remove-Item Env:DEVAM -ErrorAction SilentlyContinue }
    Durum "egitim $ad ($mim): $([int]$s) -> $son, LR $lr, WDL $wdl, $iyi, seyrek $seyrek"
    $p = Start-Process cmd.exe -ArgumentList "/c $egitici egit $mim $ad $son $($v -join ' ') >> $G\egit-$ad.log 2>&1" -WorkingDirectory $E -WindowStyle Hidden -PassThru
    while (-not $p.HasExited) {
      Start-Sleep 20
      if (-not (Devam)) { $script:agNeden = 'DURDU'; IsleriDurdur; return $false }
      # kayip sayisi bozulduysa (NaN) saatleri bosa harcama
      if ((Get-Content "$G\egit-$ad.log" -Tail 5 -ErrorAction SilentlyContinue) -match 'loss.{0,24}(nan|inf)') { $script:agNeden = 'BOZUK'; Durum 'egitim bozuldu (kayip NaN), durduruldu'; IsleriDurdur; return $false }
      $kl = @(Get-ChildItem "$E\checkpoints" -Directory | ? { $_.Name -match "^$ad-(\d+)$" } | Sort-Object { [int]($_.Name -replace '.*-', '') })
      if ($kl.Count -gt 2) { $kl[0..($kl.Count - 3)] | % { Remove-Item "$($_.FullName)\optimiser_state" -Recurse -Force -ErrorAction SilentlyContinue } }
      # 10. ve 40. kayitta uyum ve saglik denetimi: bozuksa saatleri bosa harcama
      if ($denet.Count -and (Test-Path "$E\checkpoints\$ad-$($denet[0])\optimiser_state")) {
        Start-Sleep 20; $dk = $denet[0]; $denet = @($denet | Select-Object -Skip 1)
        if (-not (AgDenetim $mim $ad $dk $motor $egitici) -or -not (AgSaglik $ad $dk)) { $script:agNeden = 'BOZUK'; Durum "egitim $ad $dk. adimda denetimi gecemedi, durduruldu"; IsleriDurdur; return $false }
      }
    }
    if ((Test-Path $cik) -and (Get-Item $cik).Length -eq $boy) { return (AgDenetim $mim $ad $son $motor $egitici) }
    Durum "egitim beklenmedik bitti (deneme $deneme)"
  }
  return $false
}
