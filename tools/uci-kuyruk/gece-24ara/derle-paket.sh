#!/bin/bash
# Gece 24 Aralık paketinin exe'lerini derler: derle-paket.sh <çıkış klasörü>  (Linux; clang, lld, mingw-w64 gerekir)
# Ağsız Windows exe'leri (ağ EvalFile ile ya da yandaki vezir-ag.nnue'dan): motorlar/ test (tablo 2^22), bot/ (2^25), her biri
# kendi bayraklarıyla alınan profille. Adlar: main, a-<kök><ortak>, y-<6 paket>; k- önekliler çok katmanlı ağ (KAG=<ağ> verilirse).
set -e
KOK_D=$(cd "$(dirname "$0")/../../.." && pwd); O=$(realpath -m "$1"); C=$KOK_D/cengine; mkdir -p "$O/motorlar" "$O/bot"
HEPSI="-DTT_KORU=1 -DTT_KUME=1 -DLMR2=1 -DBUDA2=1 -DKES2=1 -DPROBCUT=1 -DGERIBAK=1 -DGEC2=1 -DSE2=1 -DSAHSIZ=1 -DQS2=1 -DHIZ2=1"
# Bayraklar artık varsayılan açık: tek tek paketler önce hepsini kapatır, sonra kendi bayraklarını açar
KAPALI="-DTT_KORU=0 -DTT_KUME=0 -DLMR2=0 -DBUDA2=0 -DKES2=0 -DPROBCUT=0 -DGERIBAK=0 -DGEC2=0 -DSE2=0 -DSAHSIZ=0 -DQS2=0 -DHIZ2=0 -DKOK=0"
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
  F="-O3 -march=${ARCH:-x86-64-v4} -DSMP=1 -DSMP_TD_MAX=12 -DNNUE_H=1024 -DNNUE_BUCKETS=10 -DNNUE_HM=1 -DNNUE_OUT=8 -DNNUE_ACT=$ACT -DNNUE_THR=53564 -DNNUE_HT=512 -fno-strict-aliasing -w $*"
  cd "$W"; clang $F -DTT_BITS=22 -DPGO_GEN -fprofile-instr-generate uci.c -o olc -lpthread -lm
  { echo uci; echo "setoption name EvalFile value $AG"; while read -r f; do echo ucinewgame; echo "position fen $f"; echo "go depth ${DERINLIK:-12}"; done < pgo-konumlar.txt; echo quit; } | LLVM_PROFILE_FILE=ham ./olc > /dev/null
  llvm-profdata merge -o p.prof ham
  for x in "motorlar 22" "bot 25"; do set -- $x
    clang --target=x86_64-w64-mingw32 -fuse-ld=lld $F -DTT_BITS=$2 -fprofile-instr-use=p.prof -static -Wl,--stack,16777216 uci.c -o "$O/$1/$n.exe" -lpthread -lm; done
  cd /; rm -r "$W"; echo "$n"
}
BT4=$C/nets/cv-nnue-1024kt-bt4.nnue
ANA=$(mktemp -d); git -C "$KOK_D" archive 690d790 cengine | tar x -C "$ANA"; birer main "$ANA/cengine" "$BT4" 1 64; rm -r "$ANA"
for b in 00 01 10 11; do E=; [ ${b:0:1} = 1 ] && E="$E -DKOK=1"; [ ${b:1:1} = 1 ] && E="$E -DCORR_ORTAK=1"
  birer a-$b "$C" "$BT4" 1 64 $HEPSI $E
  [ -z "$KAG" ] || DERINLIK=8 birer k-a-$b "$C" "$(realpath "$KAG")" 2 128 $HEPSI $E
done
P=("-DHIZ2=1 -DTT_KORU=1 -DTT_KUME=1" "-DGEC2=1" "-DLMR2=1" "-DKES2=1 -DPROBCUT=1 -DGERIBAK=1" "-DSE2=1 -DSAHSIZ=1" "-DQS2=1 -DKOK=1")
for ((i = 0; i < 64; i++)); do a= E=$KAPALI
  for ((j = 0; j < 6; j++)); do if ((i >> (5 - j) & 1)); then a+=1 E+=" ${P[j]}"; else a+=0; fi; done
  birer y-$a "$C" "$BT4" 1 64 $E
done
[ -z "$KAG" ] || cp "$O/motorlar/k-a-00.exe" "$O/motorlar/vezir-k.exe"
