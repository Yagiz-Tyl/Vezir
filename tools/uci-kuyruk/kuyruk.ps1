# Gece UCI kuyruğu: kuyruk.json'daki maçları sırayla fastchess ile oynatır (yerel exe'ler).
# Kaldığı yerden sürer: biten maçlar sonuclar\<ad>.bitti ile atlanır, yarım kalan maç sonuclar\<ad>.json'dan devam eder.
# Alanlar: ad, yeni, eski, bekle (önce oluşması beklenen dosya), bekleDk, es (eşzamanlı oyun) ("wasm" = WASM köprüsü), tc (ya da taraf başına yeniTc/eskiTc), yeniSecenek/eskiSecenek
# (UCI seçenekleri, ör. {"Contempt": 20}), is (motor başına iş parçacığı, varsayılan 1), sprt [elo0, elo1] (yoksa sabit oyun sayısı), enCok.
# Özet: sonuclar\ozet.txt. Ayarlar: $env:UCI_ES (aynı anda oyun, varsayılan 10); test başına "es" alanı bunu ezer.
$ErrorActionPreference = 'Continue'
Set-Location -LiteralPath $PSScriptRoot
$es = if ($env:UCI_ES) { [int]$env:UCI_ES } else { 10 }
New-Item -ItemType Directory -Force sonuclar | Out-Null
$node = $null
foreach ($c in @((Join-Path $PSScriptRoot '..\Chess Bot\.node\node.exe'), (Join-Path $PSScriptRoot '.node\node.exe'))) { if (Test-Path -LiteralPath $c) { $node = (Resolve-Path -LiteralPath $c).Path; break } }
if (-not $node) { $cmd = Get-Command node.exe -ErrorAction SilentlyContinue; if ($cmd) { $node = $cmd.Source } }
function Exe($p) { Join-Path $PSScriptRoot ($p -replace '/', '\') }
function Secenek($o) { $r = @(); if ($o) { foreach ($p in $o.PSObject.Properties) { $r += "option.$($p.Name)=$($p.Value)" } }; return $r }
$q = Get-Content kuyruk.json -Raw -Encoding UTF8 | ConvertFrom-Json
foreach ($t in $q) {
  $ad = $t.ad
  $isT = if ($t.is) { [int]$t.is } else { 1 }
  $esT = if ($t.es) { [int]$t.es } else { $es }
  if (Test-Path "sonuclar\$ad.bitti") { continue }
  if ($t.bekle) {
    # Dosya (ör. eğitilen ağ) hazır olana kadar bekle; en çok bekleDk dakika (varsayılan 180), yoksa atla (sonraki gece yeniden denenir)
    $dk = if ($t.bekleDk) { [int]$t.bekleDk } else { 180 }
    for ($w = 0; -not (Test-Path -LiteralPath $t.bekle) -and $w -lt $dk; $w++) { Start-Sleep 60 }
    if (-not (Test-Path -LiteralPath $t.bekle)) { "$(Get-Date -Format 'yyyy-MM-dd HH:mm') $ad atlandı: $($t.bekle) yok" | Add-Content -Path 'sonuclar\ozet.txt' -Encoding UTF8; continue }
    Start-Sleep 60
  }
  $cfg = "sonuclar\$ad.json"
  $out = "sonuclar\$ad.txt"
  $yeniTc = if ($t.yeniTc) { $t.yeniTc } else { $t.tc }
  $eskiTc = if ($t.eskiTc) { $t.eskiTc } else { $t.tc }
  "`n=== $ad başladı: $(Get-Date -Format 'yyyy-MM-dd HH:mm') ===" | Tee-Object -FilePath $out -Append
  if (Test-Path $cfg) {
    $a = @('-config', "file=$cfg", "outname=$cfg")
  } else {
    $yeni = @('-engine', "cmd=$(Exe $t.yeni)", "name=$ad", "tc=$yeniTc") + (Secenek $t.yeniSecenek)
    if ($t.eski -eq 'wasm') {
      if (-not $node) { "Node.js bulunamadı, $ad atlandı" | Tee-Object -FilePath $out -Append; continue }
      $eski = @('-engine', "cmd=$node", "args=$(Join-Path $PSScriptRoot 'wasm-uci.mjs')", 'name=wasm', "tc=$eskiTc")
    } else { $eski = @('-engine', "cmd=$(Exe $t.eski)", 'name=base', "tc=$eskiTc") }
    $eski += (Secenek $t.eskiSecenek)
    $sprt = @()
    if ($t.sprt) { $sprt = @('-sprt', "elo0=$($t.sprt[0])", "elo1=$($t.sprt[1])", 'alpha=0.05', 'beta=0.05', 'model=logistic') }
    $rounds = [math]::Ceiling($t.enCok / 2)
    $a = $yeni + $eski + @(
      '-each', 'proto=uci', "option.Threads=$isT", 'option.Move Overhead=20',
      '-openings', 'file=uho-50k.epd', 'format=epd', 'order=random',
      '-rounds', "$rounds", '-games', '2', '-repeat', '-concurrency', "$esT",
      '-resign', 'movecount=3', 'score=600', '-draw', 'movenumber=34', 'movecount=8', 'score=20',
      '-recover', '-ratinginterval', '50',
      '-pgnout', "file=sonuclar\$ad.pgn", '-config', "outname=$cfg") + $sprt
  }
  & .\fastchess.exe @a 2>&1 | Tee-Object -FilePath $out -Append
  $code = $LASTEXITCODE
  $txt = Get-Content $out -Raw -Encoding UTF8
  $elo = ([regex]::Matches($txt, 'Elo: [^\r\n]*') | Select-Object -Last 1).Value
  $llr = ([regex]::Matches($txt, 'LLR: [^\r\n]*') | Select-Object -Last 1).Value
  $res = ([regex]::Matches($txt, 'Games: [^\r\n]*') | Select-Object -Last 1).Value
  $karar = if (-not $t.sprt) { 'sabit oyun' } elseif ($txt -match 'H1 was accepted|H1 accepted') { 'KABUL' } elseif ($txt -match 'H0 was accepted|H0 accepted') { 'RED' } else { 'karar yok' }
  "$(Get-Date -Format 'yyyy-MM-dd HH:mm') $ad ($yeniTc / $eskiTc): $karar | $elo | $llr | $res (çıkış $code)" | Add-Content -Path 'sonuclar\ozet.txt' -Encoding UTF8
  if ($code -eq 0) { New-Item -ItemType File -Force "sonuclar\$ad.bitti" | Out-Null } else { break }
}
"Kuyruk bitti: $(Get-Date -Format 'yyyy-MM-dd HH:mm')" | Add-Content -Path 'sonuclar\ozet.txt' -Encoding UTF8
