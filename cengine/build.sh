#!/bin/bash
# C motorunu derler ve tek dosyalık JS modülü üretir: cengine/dist/cv-engine.mjs (varsa NNUE ağıyla birlikte).
#   cengine/build.sh [ag.nnue]
set -e
NETARG=${1:+$(realpath "$1")}
cd "$(dirname "$0")"
mkdir -p dist
# Gizli katman boyu ağ dosyasının başlığından okunur ("CVN1"/"CVN2", ardından int32 H); 256 dışındaysa motor ona göre derlenir
if [ -n "$NETARG" ]; then
  H=$(od -An -tu4 -j4 -N4 "$NETARG" | tr -d ' ')
  [ "$H" != "256" ] && export EXTRA="-DNNUE_H=$H $EXTRA"
  # "CVN2"+: şah kovası ve ayna; "CVN3"+: çıkış kovası ve aktivasyon da başlıktan ("CVN4": şah kovalı)
  MAGIC=$(head -c4 "$NETARG")
  case "$MAGIC" in CVN2|CVN3|CVN4|CVN5|CVN6)
    export EXTRA="-DNNUE_BUCKETS=$(od -An -tu4 -j8 -N4 "$NETARG" | tr -d ' ') -DNNUE_HM=$(od -An -tu4 -j12 -N4 "$NETARG" | tr -d ' ') $EXTRA";; esac
  case "$MAGIC" in CVN3|CVN4|CVN5|CVN6)
    export EXTRA="-DNNUE_OUT=$(od -An -tu4 -j16 -N4 "$NETARG" | tr -d ' ') -DNNUE_ACT=$(od -An -tu4 -j20 -N4 "$NETARG" | tr -d ' ') $EXTRA";; esac
  # "CVN5": tehdit girdileri (ağ çok büyür; WASM paketi için uygun olup olmadığı ayrıca ölçülmeli)
  case "$MAGIC" in CVN5|CVN6)
    export EXTRA="-DNNUE_THR=$(od -An -tu4 -j56 -N4 "$NETARG" | tr -d ' ') -DNNUE_HT=$(od -An -tu4 -j60 -N4 "$NETARG" | tr -d ' ') $EXTRA";; esac
fi
./build-wasm.sh dist/cvengine.wasm >/dev/null
if [ -n "$NETARG" ]; then node make-module.mjs dist/cvengine.wasm "$NETARG" dist/cv-engine.mjs; else node make-module.mjs dist/cvengine.wasm dist/cv-engine.mjs; fi
# Çok iş parçacıklı (Lazy SMP) sürüm: Lichess botu kullanır
./build-wasm-smp.sh dist/cvengine-smp.wasm >/dev/null
if [ -n "$NETARG" ]; then node make-module.mjs dist/cvengine-smp.wasm "$NETARG" dist/cv-engine-smp.mjs; else node make-module.mjs dist/cvengine-smp.wasm dist/cv-engine-smp.mjs; fi
cp cv-engine.d.mts dist/cv-engine.d.mts; cp cv-engine.d.mts dist/cv-engine-smp.d.mts
