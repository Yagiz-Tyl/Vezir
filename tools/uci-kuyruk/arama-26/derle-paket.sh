#!/bin/bash
# Arama paketi 26'nın exe'leri: derle-paket.sh <çıkış klasörü>  (Linux; clang, lld, mingw-w64)
# Ad: <ağ>-<sürüm>.exe. ağ: t (CVN5), k (CVN6), tq/kq (CVN7: piyon çiftleri + vezirli çıkış kovası).
# sürüm: h = bugünkü arama, yalnız hızlı (9216070: düğümleri y-1 ile birebir aynı); z-0 = yeni arama (sayilar.txt); z-1 = z-0 + çok çekirdek paketi; sonda s = zor hamlede daha uzun düşünme.
# Profil ağları (tam ağ dosyaları): T, K, TQ, KQ ortam değişkenleri. k için gerçek ağ yoksa eğitimsiz ağ yeter (DERINLIK_K=8).
# Çıktı: motorlar/ (test, tablo 2^22), bot/ (2^25). Exe'ler ağsızdır, ağ EvalFile ya da vezir-ag.nnue ile gelir.
set -e
KOK_D=$(cd "$(dirname "$0")/../../.." && pwd); O=$(realpath -m "$1"); C=$KOK_D/cengine; mkdir -p "$O/motorlar" "$O/bot"
SAYI=$(tr "\n" " " < "$(dirname "$0")/sayilar.txt")
CEK="-DCONT_ORTAK=1 -DPIYON_ORTAK=1 -DSURE_OY=1 -DLMR_GURULTU=1 -DARASONUC=1 -DPENCERE_SMP=2 -DSMP_HATA=1"; SERT="-DSURE_SERT=1"
s32() { od -An -tu4 -j"$2" -N4 "$1" | tr -d ' '; }
birer() { # <ağ adı> <ağ dosyası> <sürüm> [bayraklar]
  local g=$1 AG n=$1-$3 W F B=128 OZ=0 EK="" D=${DERINLIK:-12}; AG=$(realpath "$2"); shift 3; W=$(mktemp -d); cp "${S:-$C}"/*.h "${S:-$C}"/*.c "$C"/pgo-konumlar.txt "$W"; mkdir "$W/gen"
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
  for x in motorlar:22 bot:25; do
    clang --target=x86_64-w64-mingw32 -fuse-ld=lld $F -DTT_BITS=${x#*:} -fprofile-instr-use=p.prof -static -Wl,--stack,16777216 uci.c -o "$O/${x%:*}/$n.exe" -lpthread -lm; done
  cd /; rm -r "$W"; echo "$n"
}
ag() { # <ağ adı> <ağ dosyası>: beş sürüm yan yana
  local p s=0 i; S=$HIZ/cengine birer "$1" "$2" h & p=$!; birer "$1" "$2" z-0 $SAYI & p="$p $!"; birer "$1" "$2" z-1 $SAYI $CEK & p="$p $!"
  birer "$1" "$2" z-0s $SAYI $SERT & p="$p $!"; birer "$1" "$2" z-1s $SAYI $CEK $SERT & p="$p $!"; for i in $p; do wait $i || s=1; done; return $s; }
HIZ=$(mktemp -d); git -C "$KOK_D" archive 9216070 cengine | tar x -C "$HIZ" --exclude=nets
ag t "$T"; ag tq "$TQ"; ag k "$K"; ag kq "$KQ"
rm -r "$HIZ"
ls -la "$O/motorlar" "$O/bot"
