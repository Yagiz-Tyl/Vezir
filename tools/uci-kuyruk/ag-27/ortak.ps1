# Ortak islevler (usta.ps1 bunu yukler). Tum yollar TAM yol: kuyruk.ps1 klasor degistirir, goreli yol guvenilmez.
$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'
if (-not $K) { $K = Split-Path $PSScriptRoot }   # vezir-windows klasoru
$G = "$K\ag-27"; $E = "$K\egitim-gpu"; $B = "$K\VezirBOT"; $ESKI = "$K\arama-26"
$ozet = "$G\sonuclar\ozet.txt"; $ag = "$B\vezir-ag.nnue"
# Egitici dosyalari bastan sona sirayla okur. adim: dosyadaki egitime giren konumlar kac adim eder (yaklasik, 100 milyon konum = 1 adim); surdururken nereden baslanacagi bundan
# boy: en az bayt (sunucu boyu soylemezse)
$aylar = @(
  @{ ay = '02-feb'; adim = 16; boy = 8.2e9 }, @{ ay = '03-mar'; adim = 20; boy = 10.5e9 },
  @{ ay = '01-jan'; adim = 17; boy = 9.1e9 }, @{ ay = '06-jun'; adim = 18; boy = 9.4e9 })
foreach ($a in $aylar) { $a.ad = "test80-2024-$($a.ay)-2tb7p.min-v2.v6.relabel-BT4-tf13tune-histfix.binpack" }
$adres = 'https://huggingface.co/datasets/xushawn/test80-bt4-relabel/resolve/main'
$agBoyu = 43322016   # k25r ile ayni bicim (CVN6)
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
  Get-CimInstance Win32_Process | ? { $_.Name -eq 'powershell.exe' -and [string]$_.CommandLine -like '*ag-27\kuyruk.ps1*' } | % { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  Get-Process fastchess -ErrorAction SilentlyContinue | ? { $_.Path -like "$G\*" } | Stop-Process -Force -ErrorAction SilentlyContinue
  Start-Sleep 2
  Get-Process | ? { $_.Path -like "$G\motorlar\*" } | Stop-Process -Force -ErrorAction SilentlyContinue
  Get-Process vezir-egit-r27 -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
  Get-Process | ? { $_.Path -like "$G\egitici\*" } | Stop-Process -Force -ErrorAction SilentlyContinue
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
# AG-GEC.txt: yalniz ag macini bitirir (bulut on elemesi agi kotu bulursa); sonraki mac yine oynanir
function AgGec($ad) {
  if ($ad -ne 'ag-27' -or -not (Test-Path "$G\AG-GEC.txt")) { return $false }
  Durum 'AG-GEC.txt: ag maci birakildi, yeni ag alinmayacak'; return $true
}
# Bir testi (yoksa/yarimsa) oynatir; sonuc KABUL / RED / KARARSIZ / HATA / DURDU
function Test-Oyna($ad, $yeni, $eski, $tc, $elo0, $elo1, $enCok, $is, $es, $yeniAgi, $eskiAgi) {
  $k = Karar $ad
  if ($k -and (Test-Path "$G\sonuclar\$ad.bitti")) { return $k }
  $t = [ordered]@{ ad = $ad; yeni = "motorlar/$yeni"; eski = "motorlar/$eski"; tc = $tc; sprt = @($elo0, $elo1); enCok = $enCok; is = $is; es = $es
    yeniSecenek = @{ EvalFile = $yeniAgi }; eskiSecenek = @{ EvalFile = $eskiAgi } }
  for ($deneme = 1; $deneme -le 3; $deneme++) {
    if (-not (Devam)) { return 'DURDU' }
    if (AgGec $ad) { return 'GECILDI' }
    [IO.File]::WriteAllText("$G\kuyruk.json", '[' + ($t | ConvertTo-Json -Depth 5) + ']')
    Durum "test $ad ($yeni / $eski, $tc, is $is) deneme $deneme"
    $p = Start-Process powershell.exe -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File $G\kuyruk.ps1" -WorkingDirectory $G -WindowStyle Hidden -PassThru
    while (-not $p.HasExited) { Start-Sleep 15; if (-not (Devam)) { IsleriDurdur; return 'DURDU' }; if (AgGec $ad) { IsleriDurdur; return 'GECILDI' } }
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
# Botu acar; once gecen agi, sonra gecen motoru koyar. Denemeyi gecemeyen parca geri alinir.
function BotuAc($yeniAg, $yeniExe) {
  if (BotAcik) { Durum 'bot zaten acik'; return }
  $yedek = "$B\vezir-ag-yedek-ag27.nnue"
  if ($yeniAg) {
    if (-not (Test-Path $yedek)) { Copy-Item $ag $yedek }
    Copy-Item $yeniAg $ag -Force; Durum "bot agi: $(Split-Path $yeniAg -Leaf)"
    if (-not (MotorDene "$B\vezir-uci.exe" $B '')) { Durum 'bot yeni agla denemeyi gecemedi, eski ag geri kondu'; Copy-Item $yedek $ag -Force }
  } else { Durum 'yeni ag yok, bot bugunku agiyla acilacak' }
  if ($yeniExe) {
    $yedekExe = "$B\vezir-uci-yedek-ag27.exe"
    if (-not (Test-Path $yedekExe)) { Copy-Item "$B\vezir-uci.exe" $yedekExe }
    Copy-Item $yeniExe "$B\vezir-uci.exe" -Force
    $kondu = (Get-FileHash $yeniExe).Hash -eq (Get-FileHash "$B\vezir-uci.exe").Hash
    if ($kondu -and (MotorDene "$B\vezir-uci.exe" $B '')) { Durum "bot motoru: $(Split-Path $yeniExe -Leaf)" }
    else { Durum 'yeni motor konamadi ya da denemeyi gecemedi, eski motor geri kondu'; Copy-Item $yedekExe "$B\vezir-uci.exe" -Force }
  } else { Durum 'motor degismedi' }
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

# --- veri ---
function BosGB { return ((Get-PSDrive C).Free / 1GB) }
# Sunucudaki boy ve SHA-256 (yonlendirme yanitindaki X-Linked-* basliklari); okunamazsa bos
function UzakBilgi($ad) {
  $b = @(& curl.exe -sI -m 60 "$adres/$ad" 2>$null)
  $boy = $b | ? { $_ -match '^x-linked-size:\s*(\d+)' } | % { [int64]([regex]::Match($_, '\d+').Value) } | Select-Object -Last 1
  $oz = $b | ? { $_ -match '^x-linked-etag:\s*"?([0-9a-f]{64})"?' } | % { [regex]::Match($_, '[0-9a-f]{64}').Value } | Select-Object -Last 1
  return @{ boy = $boy; oz = $oz }
}
# Eksik aylari indirir (bot acikken calisabilir: hiz sinirli). Yarim dosya .part adiyla durur ve kaldigi yerden surer.
function VeriIndir {
  foreach ($a in $aylar) {
    $h = "$E\$($a.ad)"; if (Test-Path $h) { continue }
    $u = UzakBilgi $a.ad; $boy = if ($u.boy) { $u.boy } else { $a.boy }
    $var = if (Test-Path "$h.part") { (Get-Item "$h.part").Length } else { 0 }
    $gerek = ($boy - $var) / 1GB + $enAzBos
    if ((BosGB) -lt $gerek) { Durum "disk yetmiyor: $([int](BosGB)) GB bos, $($a.ay) icin $([math]::Ceiling($gerek)) GB gerek"; return $false }
    Durum "indiriliyor: $($a.ad) ($([math]::Round($boy / 1GB, 1)) GB)"
    $tamam = $false
    for ($i = 1; $i -le 30 -and -not $tamam; $i++) {
      $var = if (Test-Path "$h.part") { (Get-Item "$h.part").Length } else { 0 }
      if ($u.boy -and $var -gt $u.boy) { Remove-Item "$h.part"; $var = 0 }   # yanlis eklenmis: bastan
      if (-not ($u.boy -and $var -eq $u.boy)) {
        $p = Start-Process curl.exe -ArgumentList "-sS -f -L -C - --speed-limit 1000 --speed-time 120 --limit-rate $Hiz -o `"$h.part`" `"$adres/$($a.ad)`"" -WorkingDirectory $E -RedirectStandardError "$G\indir-hata.txt" -WindowStyle Hidden -PassThru
        $null = $p.Handle
        while (-not $p.HasExited) {
          Start-Sleep 5
          if ((Test-Path "$G\DUR.txt") -or (Test-Path "$G\BOTU-AC.txt")) { $p.Kill(); Durum 'indirme durduruldu (kaldigi yerden surer)'; return $false }
        }
        $kod = $p.ExitCode
      } else { $kod = 0 }
      $var = if (Test-Path "$h.part") { (Get-Item "$h.part").Length } else { 0 }
      if ($u.boy) { $tamam = ($var -eq $u.boy) } else { $tamam = ($kod -eq 0 -and $var -ge $a.boy) }
      if ($tamam -and $u.oz) {
        Durum "ozet denetleniyor: $($a.ay)"
        if ((Get-FileHash "$h.part" -Algorithm SHA256).Hash -ne $u.oz) { Durum 'ozet tutmadi, bastan indirilecek'; Remove-Item "$h.part"; $tamam = $false }
      }
      if (-not $tamam) { Durum "indirme eksik (curl $kod, $([math]::Round($var / 1GB, 2)) GB), tekrar $i"; Start-Sleep 20 }
    }
    if (-not $tamam) { Durum "HATA: $($a.ay) indirilemedi"; return $false }
    Rename-Item "$h.part" $a.ad
    Durum "indi: $($a.ay)"
  }
  return $true
}
# --- egitim hizi denemesi: siralama acilsin mi. Sonuc bir kez yazilir, surdururken yeniden olculmez ---
# Yeni bullet surumu da olculur ama YALNIZ bilgi icin: egitim kalitesi sinanmadi.
function HizSec {
  $sec = "$G\hiz-secim.txt"
  if (Test-Path $sec) { return (Get-Content $sec -TotalCount 1).Trim() }
  Durum 'egitim hizi denemesi (~8 dakika)'
  $p = Start-Process powershell.exe -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File $G\egitici\hiz-olc.ps1 -Klasor $E -Ag $ag -K25r -Dakika 8 -Yalniz ^(bugunku|sirala|yeni|yeni.sirala|bugunku-tekrar)`$" -WorkingDirectory $G -WindowStyle Hidden -PassThru
  $null = $p.Handle; $t0 = Get-Date
  while (-not $p.HasExited) {
    Start-Sleep 5
    if (-not (Devam)) { $p.Kill(); IsleriDurdur; return 'DURDU' }
    if (((Get-Date) - $t0).TotalMinutes -gt 25) { $p.Kill(); IsleriDurdur; Durum 'hiz denemesi bitmedi, kesildi' }
  }
  $h = @{}
  Get-Content "$G\egitici\hiz-olc-sonuc.txt" -ErrorAction SilentlyContinue | % { if ($_ -match '^(\S+)\s+(\d{4,})\s') { $h[$Matches[1]] = [double]$Matches[2]; Durum "  $($Matches[1]): $($Matches[2]) konum/sn" } elseif ($_ -match 'HATA') { Durum "  $_" } }
  $duz = [math]::Max([double]$h['bugunku'], [double]$h['bugunku-tekrar'])
  $s = if ($duz -le 0) { 'eski' } elseif ([double]$h['sirala'] -gt 1.03 * $duz) { 'sirala' } else { 'duz' }
  if ($s -eq 'eski' -and -not (Test-Path "$E\vezir-egit-k25.exe")) { $s = 'duz' }
  $s | Out-File -Encoding ascii $sec
  Durum "egitim ayari: $s"
  return $s
}
# --- ag egitimi: sifirdan, k25r tarifi (mimari k, Ranger, kosinus) ---
function AgOrtam($lr, $sirala) {
  foreach ($d in 'KOVALAR', 'PARTI', 'DENE', 'DENE_KAYIT', 'OLCEK', 'DEVAM', 'PP', 'VK', 'R50', 'BASLA', 'SEYRELT', 'SEYRELT_ESIK', 'LR_DUZEN', 'ISINMA', 'SABIT', 'DENGE', 'SONUM', 'KAYITSIZ', 'YIGIN', 'KARMA_MB', 'CPU_OLC', 'SIRALA') { Remove-Item "Env:$d" -ErrorAction SilentlyContinue }
  $env:H = '1024'; $env:HT = '512'; $env:WDL = '0'; $env:LR = "$lr"; $env:EVAL_SCALE = '400'; $env:IS = '6'; $env:ESLEME = '6'; $env:KAYIT = '10'
  $env:IYILESTIRICI = 'ranger'; $env:SEYREK = '0.005'
  if ($sirala) { $env:SIRALA = '1' }
}
# Surdururken egitici veriyi yine bastan okur: kalinan adimin denk geldigi aydan baslat ki son aylar hic gorulmeden kalmasin
function VeriSirasi($s) {
  $top = ($aylar | % { $_.adim } | Measure-Object -Sum).Sum; $f = $s % $top; $i = 0
  while ($f -ge $aylar[$i].adim) { $f -= $aylar[$i].adim; $i++ }
  return @(0..($aylar.Count - 1) | % { $aylar[($i + $_) % $aylar.Count].ad })
}
# Denetim kalirsa bir kez daha denenir: gecici bir okuma hatasi butun geceyi bosa harcamasin; gercek uyumsuzluk iki kez de kalir
function AgDenetim($ad, $kayit, $motor, $egitici) {
  if (AgDenetimTek $ad $kayit $motor $egitici) { return $true }
  Durum 'denetim kaldi, bir kez daha deneniyor'; Start-Sleep 10
  return (AgDenetimTek $ad $kayit $motor $egitici)
}
function AgDenetimTek($ad, $kayit, $motor, $egitici) {
  Push-Location $E
  $c = & powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$G\dene-karsilastir.ps1" -Mimari k -Ad $ad -Kayit $kayit -Veri $aylar[0].ad -Motor $motor -H 1024 -HT 512 -Egitici $egitici 2>&1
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
# $true: ag hazir ve motorla uyumlu. Ortam degiskenleri AgOrtam ile kurulmus olmali.
function AgEgit($ad, $son, $motor, $egitici) {
  $cik = "$E\$ad.nnue"
  if ((Test-Path $cik) -and (Get-Item $cik).Length -eq $agBoyu) { return (AgDenetim $ad $son $motor $egitici) }
  if ((BosGB) -lt $enAzBos) { Durum "disk az: $([int](BosGB)) GB, egitim yapilmadi"; return $false }
  for ($deneme = 1; $deneme -le 3; $deneme++) {
    $s = [int](Get-ChildItem "$E\checkpoints" -Directory -ErrorAction SilentlyContinue | ? { $_.Name -match "^$ad-(\d+)$" -and $_.Name -ne "$ad-0" -and (Test-Path "$($_.FullName)\optimiser_state") } | % { [int]($_.Name -replace '.*-', '') } | Sort-Object | Select-Object -Last 1)
    $denet = @(10, 40 | ? { $_ -gt $s })   # surdururken gecilmis kayitlarin denetimi beklenmez
    if ($s) { $env:DEVAM = "$s" } else { Remove-Item Env:DEVAM -ErrorAction SilentlyContinue }
    $v = @(VeriSirasi $s)
    Durum "egitim $ad (k): $s -> $son, LR $env:LR, $env:IYILESTIRICI, sirala '$env:SIRALA', ilk ay $($v[0].Substring(12, 6))"
    $p = Start-Process cmd.exe -ArgumentList "/c $egitici egit k $ad $son $($v -join ' ') >> $G\egit-$ad.log 2>&1" -WorkingDirectory $E -WindowStyle Hidden -PassThru
    while (-not $p.HasExited) {
      Start-Sleep 20
      if (-not (Devam)) { IsleriDurdur; return $false }
      # kayip sayisi bozulduysa (NaN) saatleri bosa harcama
      if ((Get-Content "$G\egit-$ad.log" -Tail 5 -ErrorAction SilentlyContinue) -match 'loss.{0,24}(nan|inf)') { Durum 'egitim bozuldu (kayip NaN), durduruldu'; IsleriDurdur; return $false }
      # disk: surdurmeye yalniz son iki kayit yeter; eskilerde yalniz nicemlenmis ag kalir
      $kl = @(Get-ChildItem "$E\checkpoints" -Directory -ErrorAction SilentlyContinue | ? { $_.Name -match "^$ad-(\d+)$" } | Sort-Object { [int]($_.Name -replace '.*-', '') })
      if ($kl.Count -gt 2) { $kl[0..($kl.Count - 3)] | % { Remove-Item "$($_.FullName)\optimiser_state", "$($_.FullName)\raw.bin" -Recurse -Force -ErrorAction SilentlyContinue } }
      # 10. ve 40. kayitta uyum ve saglik denetimi: bozuksa saatleri bosa harcama
      if ($denet.Count -and (Test-Path "$E\checkpoints\$ad-$($denet[0])\optimiser_state")) {
        Start-Sleep 20; $dk = $denet[0]; $denet = @($denet | Select-Object -Skip 1)
        if (-not (AgDenetim $ad $dk $motor $egitici) -or -not (AgSaglik $ad $dk)) { Durum "egitim $ad $dk. adimda denetimi gecemedi, durduruldu"; IsleriDurdur; return $false }
      }
    }
    if ((Test-Path $cik) -and (Get-Item $cik).Length -eq $agBoyu) { return (AgDenetim $ad $son $motor $egitici) }
    Durum "egitim beklenmedik bitti (deneme $deneme)"
  }
  return $false
}
