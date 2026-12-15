# vezir-egit.exe'nin ihtiyaç duyduğu CUDA 12.9 çalışma zamanı DLL'lerini NVIDIA'nın resmi sunucusundan indirir
# ve bu klasöre koyar (CUDA Toolkit kurmaya gerek kalmaz). Sürücü (nvcuda.dll) zaten Windows'ta yüklü.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$burasi = Split-Path -Parent $MyInvocation.MyCommand.Path
$taban = 'https://developer.download.nvidia.com/compute/cuda/redist/'
$liste = Invoke-RestMethod ($taban + 'redistrib_12.9.1.json')
$gecici = Join-Path $env:TEMP 'vezir-cuda-dll'
New-Item -ItemType Directory -Force $gecici | Out-Null
foreach ($p in 'cuda_cudart', 'cuda_nvrtc', 'libcublas') {
  $yol = $liste.$p.'windows-x86_64'.relative_path
  $zip = Join-Path $gecici (Split-Path $yol -Leaf)
  Write-Host "indiriliyor: $yol"
  Invoke-WebRequest ($taban + $yol) -OutFile $zip
  $acik = Join-Path $gecici $p
  Expand-Archive $zip -DestinationPath $acik -Force
  Get-ChildItem $acik -Recurse -Filter *.dll | Where-Object { $_.FullName -match '\\bin\\' } | ForEach-Object {
    Copy-Item $_.FullName $burasi -Force; Write-Host "  $($_.Name)"
  }
  Remove-Item $zip
}
Remove-Item $gecici -Recurse -Force
Write-Host 'tamam'
