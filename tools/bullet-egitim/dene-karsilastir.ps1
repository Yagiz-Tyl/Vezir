# Şah kovalı ağ (mimari c; tehdit girdili t için -Mimari t -HT n) için uçtan uca denetim: eğiticinin kendi değerlendirmesi ile motorun aynı ağla verdiği
# değer aynı mı? Bir kontrol noktası (checkpoints\<Ad>-<Kayit>) motorun ağına çevrilir, veriden örnek konumlar alınır,
# iki taraf karşılaştırılır. Eğitim sürerken de çalıştırılabilir (GPU'yu kısa süre paylaşır).
#   powershell -ExecutionPolicy Bypass -File dene-karsilastir.ps1 -Ad c1536 -Kayit 10 -Veri veri\x.binpack -Motor vezir-uci-c1536.exe -H 1536
# -Kayit 0 (yalnız t ve k): eğitilmemiş rastgele ağla denetim, uzun eğitimden önce birkaç saniyede.
# Motor exe'si o ağın boyutlarıyla (H, kova sayısı) derlenmiş olmalı; ağ EvalFile ile verilir.
param(
  [Parameter(Mandatory = $true)][string]$Ad,
  [Parameter(Mandatory = $true)][int]$Kayit,
  [Parameter(Mandatory = $true)][string]$Veri,
  [Parameter(Mandatory = $true)][string]$Motor,
  [int]$H = 1024,
  [int]$HT = 0,
  [string]$Mimari = "c",
  [string]$Egitici = ".\vezir-egit.exe",
  [int]$Adet = 300
)
$ErrorActionPreference = 'Stop'
$fenDosya = "dene-fen.txt"
& $Egitici ornek $Veri $Adet 997 | ForEach-Object { ($_ -split ';')[0] } | Set-Content -Encoding ascii $fenDosya
$fenler = @(Get-Content $fenDosya)
if ($fenler.Count -eq 0) { throw "veriden örnek konum alınamadı" }

$env:H = "$H"; if ($HT -gt 0) { $env:HT = "$HT" }; $env:DENE = $fenDosya; $env:DENE_KAYIT = "$Kayit"
try { $egiticiDeger = @(& $Egitici egit $Mimari $Ad ([math]::Min($Kayit, 1)) $Veri | Where-Object { $_ -match "`t" }) }
finally { Remove-Item Env:DENE, Env:DENE_KAYIT -ErrorAction SilentlyContinue }
$ag = (Resolve-Path $(if ($Kayit -eq 0) { "$Ad.nnue" } else { "$Ad-$Kayit.nnue" })).Path

# Komutlar dosyadan, 100 konumluk parçalarla verilir (PowerShell borusu yerel exe'yle takılabiliyor; eski
# exe'lerde komut kuyruğu 256 satırda taşıyordu). Parça başına en çok 3 dk beklenir.
$komutDosya = Join-Path (Get-Location) 'dene-komut.txt'; $ciktiDosya = Join-Path (Get-Location) 'dene-cikti.txt'
$cikti = @()
for ($bas = 0; $bas -lt $fenler.Count; $bas += 100) {
  $komut = @("uci", "setoption name EvalFile value $ag", "isready")
  foreach ($f in $fenler[$bas..([math]::Min($bas + 99, $fenler.Count - 1))]) { $komut += "position fen $f"; $komut += "eval" }
  $komut += "quit"
  [IO.File]::WriteAllLines($komutDosya, [string[]]$komut)
  $p = Start-Process -FilePath $Motor -RedirectStandardInput $komutDosya -RedirectStandardOutput $ciktiDosya -NoNewWindow -PassThru
  if (-not $p.WaitForExit(180000)) { $p.Kill(); throw "motor 3 dakikada bitmedi" }
  $cikti += @(Get-Content $ciktiDosya)
}
if ($cikti -match 'EvalFile yuklenemedi') { throw "motor ağı yükleyemedi (exe bu ağın boyutlarıyla derlenmemiş olabilir): $ag" }
# Her FEN için bir satır: "info string eval N" ya da "info string gecersiz konum" (motorun kabul etmediği konum atlanır)
$motorDeger = @($cikti | Where-Object { $_ -match '^info string (eval -?\d+|gecersiz konum)' } | ForEach-Object { if ($_ -match 'eval (-?\d+)') { [double]$Matches[1] } else { [double]::NaN } })
if ($motorDeger.Count -ne $fenler.Count -or $egiticiDeger.Count -ne $fenler.Count) { throw "sayı tutmuyor: fen $($fenler.Count), eğitici $($egiticiDeger.Count), motor $($motorDeger.Count)" }

$topFark = 0.0; $enFark = 0.0; $topDeger = 0.0
$n = 0
for ($i = 0; $i -lt $fenler.Count; $i++) {
  if ([double]::IsNaN($motorDeger[$i])) { continue }
  $n++
  $e = [double](($egiticiDeger[$i] -split "`t")[1])
  $fark = [math]::Abs($e - $motorDeger[$i])
  $topFark += $fark; $topDeger += [math]::Abs($e)
  if ($fark -gt $enFark) { $enFark = $fark }
}
if ($n -lt 50) { throw "karşılaştırılabilen konum çok az: $n" }
$ortFark = $topFark / $n; $ortDeger = $topDeger / $n
"konum $n, ortalama |değer| $([math]::Round($ortDeger, 1)) cp, ortalama fark $([math]::Round($ortFark, 2)) cp, en büyük fark $([math]::Round($enFark, 1)) cp"
if ($ortFark -le 3 + 0.05 * $ortDeger) { "UYUMLU: motor ağı eğiticiyle aynı okuyor" } else { "UYUMSUZ: motor ile eğitici farklı değerlendiriyor, eğitimi durdurup incele"; exit 1 }
