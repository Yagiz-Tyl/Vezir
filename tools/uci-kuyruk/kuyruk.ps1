# Gece UCI kuyruğu: kuyruk.json'daki maçları sırayla fastchess ile oynatır (yerel exe'ler, SPRT).
# Kaldığı yerden sürer: biten maçlar sonuclar\<ad>.bitti ile atlanır, yarım kalan maç sonuclar\<ad>.json'dan devam eder.
# Özet: sonuclar\ozet.txt. Ayarlar: $env:UCI_ES (aynı anda oyun, varsayılan 10).
$ErrorActionPreference = 'Continue'
Set-Location -LiteralPath $PSScriptRoot
$es = if ($env:UCI_ES) { [int]$env:UCI_ES } else { 10 }
New-Item -ItemType Directory -Force sonuclar | Out-Null
$node = $null
foreach ($c in @((Join-Path $PSScriptRoot '..\Chess Bot\.node\node.exe'), (Join-Path $PSScriptRoot '.node\node.exe'))) { if (Test-Path -LiteralPath $c) { $node = (Resolve-Path -LiteralPath $c).Path; break } }
if (-not $node) { $cmd = Get-Command node.exe -ErrorAction SilentlyContinue; if ($cmd) { $node = $cmd.Source } }
$q = Get-Content kuyruk.json -Raw -Encoding UTF8 | ConvertFrom-Json
foreach ($t in $q) {
  $ad = $t.ad
  if (Test-Path "sonuclar\$ad.bitti") { continue }
  $cfg = "sonuclar\$ad.json"
  $out = "sonuclar\$ad.txt"
  "`n=== $ad başladı: $(Get-Date -Format 'yyyy-MM-dd HH:mm') ===" | Tee-Object -FilePath $out -Append
  if (Test-Path $cfg) {
    $a = @('-config', "file=$cfg", "outname=$cfg")
  } else {
    if ($t.eski -eq 'wasm') {
      if (-not $node) { "Node.js bulunamadı, $ad atlandı" | Tee-Object -FilePath $out -Append; continue }
      $eski = @('-engine', "cmd=$node", "args=$(Join-Path $PSScriptRoot 'wasm-uci.mjs')", 'name=wasm')
    } else { $eski = @('-engine', "cmd=$(Join-Path $PSScriptRoot ($t.eski -replace '/', '\'))", 'name=base') }
    $rounds = [math]::Ceiling($t.enCok / 2)
    $a = @('-engine', "cmd=$(Join-Path $PSScriptRoot ($t.yeni -replace '/', '\'))", "name=$ad") + $eski + @(
      '-each', "tc=$($t.tc)", 'proto=uci', 'option.Threads=1', 'option.Move Overhead=20',
      '-openings', 'file=uho-50k.epd', 'format=epd', 'order=random',
      '-rounds', "$rounds", '-games', '2', '-repeat', '-concurrency', "$es",
      '-sprt', "elo0=$($t.sprt[0])", "elo1=$($t.sprt[1])", 'alpha=0.05', 'beta=0.05', 'model=logistic',
      '-resign', 'movecount=3', 'score=600', '-draw', 'movenumber=34', 'movecount=8', 'score=20',
      '-recover', '-ratinginterval', '50',
      '-pgnout', "file=sonuclar\$ad.pgn", '-config', "outname=$cfg")
  }
  & .\fastchess.exe @a 2>&1 | Tee-Object -FilePath $out -Append
  $code = $LASTEXITCODE
  $txt = Get-Content $out -Raw -Encoding UTF8
  $elo = ([regex]::Matches($txt, 'Elo: [^\r\n]*') | Select-Object -Last 1).Value
  $llr = ([regex]::Matches($txt, 'LLR: [^\r\n]*') | Select-Object -Last 1).Value
  $res = ([regex]::Matches($txt, 'Games: [^\r\n]*') | Select-Object -Last 1).Value
  $karar = if ($txt -match 'H1 was accepted|H1 accepted') { 'KABUL' } elseif ($txt -match 'H0 was accepted|H0 accepted') { 'RED' } else { 'karar yok' }
  "$(Get-Date -Format 'yyyy-MM-dd HH:mm') $ad ($($t.tc)): $karar | $elo | $llr | $res (çıkış $code)" | Add-Content -Path 'sonuclar\ozet.txt' -Encoding UTF8
  if ($code -eq 0) { New-Item -ItemType File -Force "sonuclar\$ad.bitti" | Out-Null } else { break }
}
"Kuyruk bitti: $(Get-Date -Format 'yyyy-MM-dd HH:mm')" | Add-Content -Path 'sonuclar\ozet.txt' -Encoding UTF8
