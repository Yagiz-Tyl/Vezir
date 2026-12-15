#!/bin/bash
# Gece UCI kuyruğunun motorlarını derler (Windows .exe, mingw-w64; ağ gömülü).
#   tools/uci-kuyruk/derle.sh <çıktı-klasörü> [aday-kaynak-klasörü]
# ARCH varsayılanı x86-64-v3 (AVX2/BMI2/FMA/POPCNT; NNUE elle AVX2 yolunu kullanır).
# Çıktı: <çıktı>/motorlar/vezir-<ad>.exe (test, 1 iş parçacığı, TT 2^21 = 32 MB) ve <çıktı>/vezir-uci.exe (bot, TT 2^25 = 512 MB).
# İkinci klasör verilirse (ör. değişiklikten önceki commit'in çalışma ağacı) oradan motorlar/vezir-eski.exe derlenir (hız karşılaştırması).
set -e
OUT=$(realpath -m "$1"); CAND=${2:+$(realpath "$2")}
ROOT=$(realpath "$(dirname "$0")/../..")
NET=${NET:-$ROOT/cengine/nets/cv-nnue-512-leela.nnue}
H=$(od -An -tu4 -j4 -N4 "$NET" | tr -d ' ')
# Derleyici: clang (mingw hedefi, lld) varsa o. mingw GCC iş parçacığına özel değişkenleri (_Thread_local) yazılımla taklit
# eder (her erişimde __emutls_get_address çağrısı); clang Windows'un kendi TLS'ini kullanır. Arama ikisinde aynıdır.
# GCC ile derlemek için: CC=x86_64-w64-mingw32-gcc
if [ -z "$CC" ]; then
  if command -v clang >/dev/null && command -v ld.lld >/dev/null; then CC="clang --target=x86_64-w64-mingw32 -fuse-ld=lld"; else CC=$(command -v x86_64-w64-mingw32-gcc-posix || echo x86_64-w64-mingw32-gcc); fi
fi
ARCH=${ARCH:-x86-64-v3}
mkdir -p "$OUT/motorlar"
net_header() { # $1 = cengine klasörü
  mkdir -p "$1/gen"
  { echo "static const unsigned char uci_net[] = {"; od -An -v -tu1 "$NET" | awk '{for(i=1;i<=NF;i++) printf "%s,", $i; print ""}'; echo "};"; echo "static const unsigned int uci_net_len = sizeof uci_net;"; } > "$1/gen/uci-net.h"
}
build() { # $1 = cengine klasörü, $2 = çıktı, $3 = TT_BITS, sonra ek bayraklar
  local dir=$1 out=$2 tt=$3; shift 3
  $CC -O3 -march=$ARCH -DSMP=1 -DSMP_TD_MAX=12 -DTT_BITS=$tt -DNNUE_H=$H -fno-strict-aliasing -static -Wl,--stack,16777216 \
    "$@" "$dir/uci.c" -o "$out" -lpthread -lm
  echo "$(basename "$out") $*"
}
net_header "$ROOT/cengine"
build "$ROOT/cengine" "$OUT/vezir-uci.exe" 25
build "$ROOT/cengine" "$OUT/motorlar/vezir-base.exe" 21
build "$ROOT/cengine" "$OUT/motorlar/vezir-tmnodes.exe" 21 -DTMNODES=1
# 14 Ara adayları (notlar/guclu-motorlar-karsilastirma-2026-12-14.md)
build "$ROOT/cengine" "$OUT/motorlar/vezir-rfp.exe" 21 -DRFP_WIDE=1
build "$ROOT/cengine" "$OUT/motorlar/vezir-nmp.exe" 21 -DNMP_BIG=1
build "$ROOT/cengine" "$OUT/motorlar/vezir-chk.exe" 21 -DCHK_EXT_D=6
if [ -n "$CAND" ]; then
  net_header "$CAND/cengine"
  build "$CAND/cengine" "$OUT/motorlar/vezir-eski.exe" 21
fi
