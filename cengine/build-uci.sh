#!/bin/bash
# Yerel UCI motoru: dist/vezir-uci (Linux) ve dist/vezir-uci.exe (Windows, x86-64; mingw-w64 varsa).
#   cengine/build-uci.sh [ag.nnue]   (varsayılan: nets/cv-nnue-1024kt-leela4.nnue, dosyanın içine gömülür; gizli katman boyu ağ başlığından okunur)
# Hash 2^TT_BITS × 16 bayt (varsayılan 24 → 256 MB), en çok 8 iş parçacığı. ARCH: x86-64-v3 (AVX2, 2015 sonrası işlemciler).
set -e
NET=$(realpath "${1:-$(dirname "$0")/nets/cv-nnue-1024kt-leela4.nnue}")
[ -n "$PGO" ] && PGO=$(realpath "$PGO")
H=$(od -An -tu4 -j4 -N4 "$NET" | tr -d ' ')
NETDEF="-DNNUE_H=$H"   # "CVN2"+: şah kovası ve ayna, "CVN3"+: çıkış kovası ve aktivasyon da başlıktan ("CVN4": şah kovalı)
MAGIC=$(head -c4 "$NET")
case "$MAGIC" in CVN2|CVN3|CVN4|CVN5) NETDEF="$NETDEF -DNNUE_BUCKETS=$(od -An -tu4 -j8 -N4 "$NET" | tr -d ' ') -DNNUE_HM=$(od -An -tu4 -j12 -N4 "$NET" | tr -d ' ')";; esac
case "$MAGIC" in CVN3|CVN4|CVN5) NETDEF="$NETDEF -DNNUE_OUT=$(od -An -tu4 -j16 -N4 "$NET" | tr -d ' ') -DNNUE_ACT=$(od -An -tu4 -j20 -N4 "$NET" | tr -d ' ')";; esac
case "$MAGIC" in CVN5) NETDEF="$NETDEF -DNNUE_THR=$(od -An -tu4 -j56 -N4 "$NET" | tr -d ' ') -DNNUE_HT=$(od -An -tu4 -j60 -N4 "$NET" | tr -d ' ')";; esac   # tehdit girdileri
cd "$(dirname "$0")"
mkdir -p gen dist
if [ "$(uname)" = "Darwin" ]; then
{ echo "static const unsigned char uci_net[] = {"; od -An -v -tu1 "$NET" | awk '{for(i=1;i<=NF;i++) printf "%s,", $i; print ""}'; echo "};"; echo "static const unsigned int uci_net_len = sizeof uci_net;"; } > gen/uci-net.h
else
# Linux/Windows: ağ .incbin ile gömülür (büyük ağlarda C dizisi derlemeyi dakikalara çıkarıyor)
cat > gen/uci-net.h <<NETH
#ifdef _WIN32
__asm__(".section .rdata,\"dr\"\n.balign 64\nuci_net:\n.incbin \"$NET\"\nuci_net_end:\n.byte 0\n.text\n");
#else
__asm__(".section .rodata\n.balign 64\nuci_net:\n.incbin \"$NET\"\nuci_net_end:\n.byte 0\n.text\n");
#endif
extern const unsigned char uci_net[] __attribute__((visibility("hidden"))), uci_net_end[] __attribute__((visibility("hidden")));
#define uci_net_len ((unsigned int)(uci_net_end - uci_net))
NETH
fi
BASE="-O3 -DSMP=1 -DSMP_TD_MAX=12 -DTT_BITS=${TT_BITS:-24} $NETDEF -fno-strict-aliasing $EXTRA"
if [ "$(uname)" = "Darwin" ]; then
  # macOS: Xcode komut satırı araçları (clang) gerekir: xcode-select --install
  if [ "$(uname -m)" = "arm64" ]; then CPU="${MAC_CPU:--mcpu=native}"; else CPU="${MAC_CPU:--march=native}"; fi
  clang $BASE $CPU uci.c -o dist/vezir-uci -lpthread -lm
  echo "dist/vezir-uci (macOS $(uname -m))"
  exit 0
fi
FLAGS="$BASE -march=${ARCH:-x86-64-v3}"
# PGO=<dosya>: profille derleme (clang). Dosya yoksa önce ölçüm derlemesi pgo-konumlar.txt'yi arayıp profili oraya yazar;
# aynı profil Windows derlemesinde de kullanılır (işlemci hedefinden bağımsız). Bu makine ARCH'ı çalıştırabilmeli.
# Gömülen ağ boş başlıksa (yalnız ilk 64 bayt; ağ exe'nin yanındaki vezir-ag.nnue'dan gelir) ölçüm ağı PGO_AG=<tam yol> ile verilir.
if [ -n "$PGO" ]; then
  if [ ! -f "$PGO" ]; then
    P=$(mktemp -d)
    clang $FLAGS -DPGO_GEN -fprofile-instr-generate uci.c -o "$P/olc" -lpthread -lm
    { echo uci; [ -z "$PGO_AG" ] || echo "setoption name EvalFile value $PGO_AG"; while read -r f; do echo ucinewgame; echo "position fen $f"; echo "go depth 12"; done < pgo-konumlar.txt; echo quit; } | LLVM_PROFILE_FILE="$P/ham" "$P/olc" > /dev/null
    llvm-profdata merge -o "$PGO" "$P/ham"
    rm -r "$P"
  fi
  FLAGS="$FLAGS -fprofile-instr-use=$PGO"
  CC=clang
fi
${CC:-gcc} $FLAGS uci.c -o dist/vezir-uci -lpthread -lm
echo "dist/vezir-uci"
# Windows: clang (mingw hedefi) tercih edilir; mingw GCC _Thread_local'ı yazılımla taklit ettiği için yavaştır (emutls).
if command -v x86_64-w64-mingw32-gcc >/dev/null; then
  if [ -z "$WIN_CC" ] && command -v clang >/dev/null && command -v ld.lld >/dev/null; then WIN_CC="clang --target=x86_64-w64-mingw32 -fuse-ld=lld"; fi
  ${WIN_CC:-x86_64-w64-mingw32-gcc} $FLAGS -static -Wl,--stack,16777216 uci.c -o dist/vezir-uci.exe -lpthread -lm
  echo "dist/vezir-uci.exe (${WIN_CC:-x86_64-w64-mingw32-gcc})"
fi
