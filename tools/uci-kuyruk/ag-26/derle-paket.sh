#!/bin/bash
# Ağ paketi 26'nın exe'leri: derle-paket.sh <çıkış klasörü>  (Linux; clang, lld, mingw-w64)
# Ad: <ağ>-<arama>.exe. ağ: t (CVN5), k (CVN6), tq/kq: aynısı + piyon çiftleri + vezirli çıkış kovası (CVN7).
# arama: y-1 (96c67f5'ten beri varsayılan arama), y-0 (y-1 eksi ortak düzeltme tabloları). Paketteki main exe'leri (önceki arama) 25 Ara birleştirmesinden önceki kaynakla derlendi, burada üretilmez. Hepsi aynı kaynaktan ve aynı yolla derlenir.
# Profil ağları (tam ağ dosyaları): T, K, TQ, KQ ortam değişkenleri. k için gerçek ağ yoksa eğitimsiz ağ yeter (DERINLIK_K=8).
# Çıktı: motorlar/ (test, tablo 2^22), bot/ (yalnız yeni ağ, 2^25). Exe'ler ağsızdır, ağ EvalFile ya da vezir-ag.nnue ile gelir.
set -e
KOK_D=$(cd "$(dirname "$0")/../../.." && pwd); O=$(realpath -m "$1"); C=$KOK_D/cengine; mkdir -p "$O/motorlar" "$O/bot"
YENI=$(tr "\n" " " < "$KOK_D/tools/uci-kuyruk/gece-25ara/yeni-bayraklar.txt"); ORTAK="-DCORR_ORTAK=1 -DNMPTEK=1"
s32() { od -An -tu4 -j"$2" -N4 "$1" | tr -d ' '; }
birer() { # <ağ adı> <ağ dosyası> <arama adı> [bayraklar]
  local g=$1 AG n=$1-$3 W F B=128 OZ=0 EK="" D=${DERINLIK:-12}; AG=$(realpath "$2"); shift 3; W=$(mktemp -d); cp "$C"/*.h "$C"/*.c "$C"/pgo-konumlar.txt "$W"; mkdir "$W/gen"
  case "$(head -c4 "$AG")" in CVN5) B=64;; CVN7) OZ=$(s32 "$AG" 72);; esac
  case "$g" in k*) EK=-mavx512vnni; D=${DERINLIK_K:-8};; esac
  head -c $B "$AG" > "$W/bos.nnue"
  cat > "$W/gen/uci-net.h" <<N
#ifdef _WIN32
__asm__(".section .rdata,\"dr\"\n.balign 64\nuci_net:\n.incbin \"$W/bos.nnue\"\nuci_net_end:\n.byte 0\n.text\n");
#else
__asm__(".section .rodata\n.balign 64\nuci_net:\n.incbin \"$W/bos.nnue\"\nuci_net_end:\n.byte 0\n.text\n");
#endif
extern const unsigned char uci_net[] __attribute__((visibility("hidden"))), uci_net_end[] __attribute__((visibility("hidden")));
#define uci_net_len ((unsigned int)(uci_net_end - uci_net))
N
  F="-O3 -march=${ARCH:-x86-64-v4} $EK -DSMP=1 -DSMP_TD_MAX=12 -DNNUE_H=1024 -DNNUE_BUCKETS=10 -DNNUE_HM=1 -DNNUE_OUT=$(s32 "$AG" 16) -DNNUE_ACT=$(s32 "$AG" 20) -DNNUE_THR=$(s32 "$AG" 56) -DNNUE_HT=512 -DNNUE_PP=$((OZ & 1)) -DNNUE_VK=$((OZ >> 1 & 1)) -DNNUE_R50=$((OZ >> 2 & 1)) -fno-strict-aliasing -w $*"
  cd "$W"; clang $F -DTT_BITS=22 -DPGO_GEN -fprofile-instr-generate uci.c -o olc -lpthread -lm
  { echo uci; echo "setoption name EvalFile value $AG"; while read -r f; do echo ucinewgame; echo "position fen $f"; echo "go depth $D"; done < pgo-konumlar.txt; echo quit; } | LLVM_PROFILE_FILE=ham ./olc > /dev/null
  llvm-profdata merge -o p.prof ham
  local yer="motorlar:22"; case "$g" in *q) yer="$yer bot:25";; esac
  for x in $yer; do
    clang --target=x86_64-w64-mingw32 -fuse-ld=lld $F -DTT_BITS=${x#*:} -fprofile-instr-use=p.prof -static -Wl,--stack,16777216 uci.c -o "$O/${x%:*}/$n.exe" -lpthread -lm; done
  cd /; rm -r "$W"; echo "$n"
}
uclu() { local p s=0; for a in "y-0 $YENI -DCORR_ORTAK=0 -DNMPTEK=0" "y-1 $YENI $ORTAK"; do birer "$1" "$2" $a & p="$p $!"; done; for i in $p; do wait $i || s=1; done; return $s; }
uclu t "$T"; uclu tq "$TQ"; uclu k "$K"; uclu kq "$KQ"
ls -la "$O/motorlar" "$O/bot"
