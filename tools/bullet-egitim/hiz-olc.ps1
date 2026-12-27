# Egiticinin hiz denemesi: birkac ayari sirayla kisa sure kosar, konum/sn tablosu yazar (10-15 dakika).
# Hicbir kayda ya da aga dokunmaz: ayri gecici klasorde calisir (sonunda silinir), KAYITSIZ=1 ile dosya yazdirmaz, -Ag yalniz okunur.
# Egitim ya da mac surerken calistirma: olcum bozulur (script surec gorurse durur; -Zorla ile gecilir).
#   powershell -ExecutionPolicy Bypass -File hiz-olc.ps1 -Klasor C:\...\egitim-gpu -Ag C:\...\VezirBOT\vezir-ag.nnue
# -Klasor: veri dosyalarinin (*.binpack) ve CUDA DLL'lerinin klasoru. Exe'ler bu script'in yaninda aranir:
#   vezir-egit.exe (bugunku), vezir-egit-yeni.exe (bullet 23 Aralik), vezir-egit-satirca.exe (bullet deneme dali; YALNIZ hiz icin). Olmayan atlanir.
# -Ag: baslangic agi (CVN5 -> t, CVN6 -> k, CVN7 -> basliktan). Verilmezse rastgele baslar; o zaman geri yayilim seyrekligi gercegi yansitmaz.
param(
  [string]$Klasor = $PSScriptRoot,
  [string]$Ag = "",
  [string]$Mimari = "",        # t ya da k; bos: agdan, ag yoksa t
  [string[]]$Veri = @(),       # bos: klasordeki en buyuk .binpack
  [int]$Parti = 400,           # superbatch basina 16384'luk yigin; her ayar 3 superbatch, ilki sayilmaz
  [int]$Dakika = 15,           # bu sure dolunca yeni ayara baslanmaz
  [string]$Yalniz = "",        # yalniz adi bu duzenli ifadeye uyan ayarlar
  [switch]$K25r,               # k25r tarifiyle olc: Ranger, piyon cifti / vezir kovasi / seyreltme kapali
  [switch]$Zorla
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$buKlasor = $PSScriptRoot
$inv = [Globalization.CultureInfo]::InvariantCulture

if (-not $Zorla) {
  $s = @(Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.ProcessName -like 'vezir-egit*' -or $_.ProcessName -eq 'fastchess' })
  if ($s.Count) { Write-Host "Egitim ya da mac suruyor ($($s[0].ProcessName)): once o bitsin (ya da -Zorla)"; exit 1 }
}
if ($Veri.Count -eq 0) {
  $v = Get-ChildItem $Klasor -Filter *.binpack | Sort-Object Length -Descending | Select-Object -First 1
  if (-not $v) { Write-Host "EKSIK: $Klasor klasorunde .binpack yok (-Klasor ya da -Veri ver)"; exit 1 }
  $Veri = @($v.FullName)
}
$Veri = @($Veri | ForEach-Object { (Resolve-Path $_).Path })
if ($Ag) {
  $Ag = (Resolve-Path $Ag).Path
  $f = [IO.File]::OpenRead($Ag); $x = New-Object byte[] 128; [void]$f.Read($x, 0, 128); $f.Close()
  $imza = [Text.Encoding]::ASCII.GetString($x, 0, 4)
  $am = switch ($imza) { 'CVN5' { 't' } 'CVN6' { 'k' } 'CVN7' { if ($x[20] -eq 2) { 'k' } else { 't' } } default { '' } }
  if ($imza -eq 'CVN7') { $agR50 = ($x[72] -band 4) -ne 0 }
  if (-not $am) { Write-Host "UYARI: ag $imza, baslangic olamaz; rastgele baslanacak"; $Ag = '' }
  elseif ($Mimari -and $Mimari -ne $am) { Write-Host "UYARI: ag $am mimarisinde, $Mimari icin rastgele baslanacak"; $Ag = '' }
  else { $Mimari = $am }
}
if (-not $Mimari) { $Mimari = 't' }
if (-not $Ag) { $agR50 = $false }

$temel = [ordered]@{ H = '1024'; HT = '512'; WDL = '0'; LR = '0.0004'; EVAL_SCALE = '400'; IS = '6'; ESLEME = '6'; PP = '1'; VK = '1'
  BASLA = $Ag; IYILESTIRICI = 'adamw'; SEYREK = $(if ($Mimari -eq 'k') { '0.005' } else { '0' }); SEYRELT = '0.7'; SEYRELT_ESIK = '1000'; KAYITSIZ = '1'
  R50 = $(if ($agR50) { '1' } else { '' }) }   # agdaki ozellik egitimde de acik olmali
if ($K25r) { $temel.LR = '0.001'; $temel.IYILESTIRICI = 'ranger'; $temel.PP = ''; $temel.VK = ''; $temel.SEYRELT = ''; $temel.SEYRELT_ESIK = '' }
# Bu script'in degistirdigi ya da egiticiyi etkileyen her degisken; sonunda eski haline doner
$degiskenler = @($temel.Keys) + 'PARTI', 'YIGIN', 'SIRALA', 'KARMA_MB', 'CPU_OLC', 'BULLET_CUDA_GRAPH', 'KOVALAR', 'OLCEK', 'KAYIT', 'DEVAM', 'DENE', 'DENE_KAYIT', 'LR_DUZEN', 'ISINMA', 'SABIT', 'DENGE', 'SONUM'
$eskiOrtam = @{}
foreach ($d in $degiskenler) { $eskiOrtam[$d] = [Environment]::GetEnvironmentVariable($d) }
$eskiYol = $env:PATH

function Ayar($ad, $exe, $ek) { New-Object PSObject -Property @{ ad = $ad; exe = $exe; ek = $ek } }
$bugun = 'vezir-egit.exe'; $yeni = 'vezir-egit-yeni.exe'; $satirca = 'vezir-egit-satirca.exe'
# En cok sey ogreten once: sure dolarsa sondakiler atlanir
$ayarlar = @(
  (Ayar 'bugunku' $bugun @{}),
  (Ayar 'sirala' $bugun @{ SIRALA = '1' }),
  (Ayar 'yeni' $yeni @{}),
  (Ayar 'yeni+sirala' $yeni @{ SIRALA = '1' }),
  (Ayar 'satirca' $satirca @{}),
  (Ayar 'satirca+sirala' $satirca @{ SIRALA = '1' }),
  (Ayar 'yeni+sirala+yigin32k' $yeni @{ SIRALA = '1'; YIGIN = '32768' }),
  (Ayar 'yalniz-islemci' $bugun @{ CPU_OLC = '1'; KARMA_MB = '128' }),
  (Ayar 'yigin32k' $bugun @{ YIGIN = '32768' }),
  (Ayar 'yeni+sirala+yigin64k' $yeni @{ SIRALA = '1'; YIGIN = '65536' }),
  (Ayar 'yeni-graphsiz' $yeni @{ BULLET_CUDA_GRAPH = '0' }),
  (Ayar 'vk0' $bugun @{ VK = '0' }),
  (Ayar 'is3-esleme3' $bugun @{ IS = '3'; ESLEME = '3' }),
  (Ayar 'bugunku-tekrar' $bugun @{})
)
if ($Yalniz) { $ayarlar = @($ayarlar | Where-Object { $_.ad -match $Yalniz }) }

$gecici = Join-Path ([IO.Path]::GetTempPath()) "vezir-hiz-olc-$PID"
New-Item -ItemType Directory -Force $gecici | Out-Null
$sonuc = Join-Path $buKlasor 'hiz-olc-sonuc.txt'
$nsmi = Get-Command nvidia-smi -ErrorAction SilentlyContinue
$satirlar = @()
$bas = Get-Date
function Yaz($s) { Write-Host $s; $s | Out-File -Append -Encoding ascii $sonuc }
Yaz "=== $(Get-Date -Format 'yyyy-MM-dd HH:mm') mimari $Mimari, baslangic $(if ($Ag) { Split-Path $Ag -Leaf } else { 'rastgele' }), parti $Parti, veri $(($Veri | ForEach-Object { Split-Path $_ -Leaf }) -join ' ')"
Yaz ('{0,-24} {1,10} {2,8} {3,10} {4,8} {5,8} {6,9}' -f 'ayar', 'konum/sn', 'fark', 'kayip', 'cekirdek', 'gpu%', 'gpubellek%')
$taban = 0.0
try {
  $env:PATH = $Klasor + [IO.Path]::PathSeparator + $buKlasor + [IO.Path]::PathSeparator + $eskiYol
  foreach ($a in $ayarlar) {
    if (((Get-Date) - $bas).TotalMinutes -ge $Dakika) { Yaz "sure doldu: $($a.ad) ve sonrasi atlandi"; break }
    $exe = Join-Path $buKlasor $a.exe
    if (-not (Test-Path $exe)) { Yaz ('{0,-24} {1}' -f $a.ad, "atlandi ($($a.exe) yok)"); continue }
    foreach ($d in $degiskenler) { [Environment]::SetEnvironmentVariable($d, $null) }
    foreach ($d in $temel.Keys) { if ($temel[$d]) { [Environment]::SetEnvironmentVariable($d, $temel[$d]) } }
    foreach ($d in $a.ek.Keys) { [Environment]::SetEnvironmentVariable($d, $a.ek[$d]) }
    # yigin buyurse superbatch'teki konum sayisi ayni kalsin
    $yigin = if ($a.ek.ContainsKey('YIGIN')) { [int]$a.ek['YIGIN'] } else { 16384 }
    $env:PARTI = [string][int][Math]::Max(1, $Parti * 16384 / $yigin)
    $cikti = Join-Path $gecici 'cikti.txt'; $hata = Join-Path $gecici 'hata.txt'
    $arg = 'egit ' + $Mimari + ' hiz-olc 3 ' + (($Veri | ForEach-Object { '"' + $_ + '"' }) -join ' ')
    $p = Start-Process $exe -ArgumentList $arg -WorkingDirectory $gecici -RedirectStandardOutput $cikti -RedirectStandardError $hata -NoNewWindow -PassThru
    $null = $p.Handle
    $t0 = Get-Date; $cpu = 0.0; $gpu = @(); $bel = @(); $asildi = $false
    while (-not $p.HasExited) {
      Start-Sleep -Milliseconds 1000
      try { $p.Refresh(); $cpu = $p.TotalProcessorTime.TotalSeconds / [Math]::Max(1, ((Get-Date) - $t0).TotalSeconds) } catch { }
      if ($nsmi) {
        $u = @()
        try { $u = @(& $nsmi.Source '--query-gpu=utilization.gpu,utilization.memory' '--format=csv,noheader,nounits') } catch { }
        if ($u.Count -and [string]$u[0] -match '^\s*(\d+)\s*,\s*(\d+)') { $gpu += [int]$Matches[1]; $bel += [int]$Matches[2] }
      }
      if (((Get-Date) - $t0).TotalSeconds -gt 240) { $asildi = $true; $p.Kill(); break }
    }
    $p.WaitForExit()
    $metin = @(Get-Content $cikti -ErrorAction SilentlyContinue | ForEach-Object { $_ -replace "$([char]27)\[[0-9;]*[A-Za-z]", '' })
    $hizlar = @(); $kayip = ''
    foreach ($l in $metin) {
      if ($l -match 'superbatch (\d+) \| time .*?\| (\d+) pos/sec \| total') { if ([int]$Matches[1] -ge 2) { $hizlar += [double]::Parse($Matches[2], $inv) } }
      if ($l -match 'running loss ([0-9.]+|NaN|inf)') { $kayip = $Matches[1] }
    }
    if ($hizlar.Count -eq 0) {
      $son = @(Get-Content $hata -ErrorAction SilentlyContinue | Where-Object { $_.Trim() -and $_ -notmatch 'RUST_BACKTRACE' } | Select-Object -Last 1)
      Yaz ('{0,-24} {1}' -f $a.ad, "HATA$(if ($asildi) { ' (240 sn asildi)' }): $son")
      continue
    }
    # iki superbatch esit konum: ortalama hiz harmonik ortalamadir
    $h = $hizlar.Count / (($hizlar | ForEach-Object { 1.0 / $_ } | Measure-Object -Sum).Sum)
    if ($a.ad -eq 'bugunku') { $taban = $h }
    $fark = if ($taban -gt 0) { ([Math]::Round(100 * ($h / $taban - 1), 1)).ToString('+0.0;-0.0;0.0', $inv) + '%' } else { '-' }
    $ort = { param($l) if ($l.Count -gt 4) { [string][int](($l | Select-Object -Last ([int]($l.Count / 2)) | Measure-Object -Average).Average) } else { '-' } }
    Yaz ('{0,-24} {1,10} {2,8} {3,10} {4,8} {5,8} {6,9}' -f $a.ad, [string][int]$h, $fark, $kayip, $cpu.ToString('0.0', $inv), (& $ort $gpu), (& $ort $bel))
  }
} finally {
  if ($p -and -not $p.HasExited) { try { $p.Kill() } catch { } }
  foreach ($d in $degiskenler) { [Environment]::SetEnvironmentVariable($d, $eskiOrtam[$d]) }
  $env:PATH = $eskiYol
  Start-Sleep 1
  Remove-Item $gecici -Recurse -Force -ErrorAction SilentlyContinue
}
Yaz "bitti, $([int]((Get-Date) - $bas).TotalMinutes) dakika. bugunku ile bugunku-tekrar arasindaki fark olcum gurultusudur."
Write-Host "tablo: $sonuc"
