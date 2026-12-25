#!/bin/bash
# Gece 25 Aralık paketinin exe'leri: derle-paket.sh <çıkış klasörü>  (Linux; clang, lld, mingw-w64). KAG=<mimari k ağı> gerekli (profil için).
# main: bugünkü bot (dd18a50); y-0: yeni arama + hizalı bellek; y-1: y-0 + ortak düzeltme tabloları. k- önekliler çok katmanlı ağ ile (VNNI'li).
# Ağsız Windows exe'leri: motorlar/ test (tablo 2^22), bot/ (2^25).
set -e
KOK_D=$(cd "$(dirname "$0")/../../.." && pwd); O=$(realpath -m "$1"); C=$KOK_D/cengine; mkdir -p "$O/motorlar" "$O/bot"
YENI=${YENI:-$(tr "\n" " " < "$(dirname "$0")/yeni-bayraklar.txt")} ; ORTAK="-DCORR_ORTAK=1 -DNMPTEK=1"   # yeni-bayraklar.txt: geçen bayraklar + SPSA sayıları
birer() { # <ad> <kaynak> <ağ> <ACT> <başlık boyu> [bayraklar]
  local n=$1 S=$2 AG=$3 ACT=$4 B=$5 W F; shift 5; W=$(mktemp -d); cp "$S"/*.h "$S"/*.c "$S"/pgo-konumlar.txt "$W"; mkdir "$W/gen"; head -c "$B" "$AG" > "$W/bos.nnue"
  cat > "$W/gen/uci-net.h" <<N
#ifdef _WIN32
__asm__(".section .rdata,\"dr\"\n.balign 64\nuci_net:\n.incbin \"$W/bos.nnue\"\nuci_net_end:\n.byte 0\n.text\n");
#else
__asm__(".section .rodata\n.balign 64\nuci_net:\n.incbin \"$W/bos.nnue\"\nuci_net_end:\n.byte 0\n.text\n");
#endif
extern const unsigned char uci_net[] __attribute__((visibility("hidden"))), uci_net_end[] __attribute__((visibility("hidden")));
#define uci_net_len ((unsigned int)(uci_net_end - uci_net))
N
  F="-O3 -march=${ARCH:-x86-64-v4} $EK -DSMP=1 -DSMP_TD_MAX=12 -DNNUE_H=1024 -DNNUE_BUCKETS=10 -DNNUE_HM=1 -DNNUE_OUT=8 -DNNUE_ACT=$ACT -DNNUE_THR=53564 -DNNUE_HT=512 -fno-strict-aliasing -w $*"
  cd "$W"; clang $F -DTT_BITS=22 -DPGO_GEN -fprofile-instr-generate uci.c -o olc -lpthread -lm
  { echo uci; echo "setoption name EvalFile value $AG"; while read -r f; do echo ucinewgame; echo "position fen $f"; echo "go depth ${DERINLIK:-12}"; done < pgo-konumlar.txt; echo quit; } | LLVM_PROFILE_FILE=ham ./olc > /dev/null
  llvm-profdata merge -o p.prof ham
  for x in "motorlar 22" "bot 25"; do set -- $x
    clang --target=x86_64-w64-mingw32 -fuse-ld=lld $F -DTT_BITS=$2 -fprofile-instr-use=p.prof -static -Wl,--stack,16777216 uci.c -o "$O/$1/$n.exe" -lpthread -lm; done
  cd /; rm -r "$W"; echo "$n"
}
BT4=$C/nets/cv-nnue-1024kt-bt4.nnue; KAG=$(realpath "$KAG")
ANA=$(mktemp -d); git -C "$KOK_D" archive dd18a50 cengine | tar x -C "$ANA"
ikili() { local n=$1 S=$2; shift 2; birer $n "$S" "$BT4" 1 64 "$@"; EK=-mavx512vnni DERINLIK=8 birer k-$n "$S" "$KAG" 2 128 "$@"; }
ikili main "$ANA/cengine" & ikili y-0 "$C" $YENI -DCORR_ORTAK=0 -DNMPTEK=0 & ikili y-1 "$C" $YENI $ORTAK & wait
rm -r "$ANA"; ls "$O/motorlar" "$O/bot"
