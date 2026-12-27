#!/bin/bash
# kullanım: tools/bundle-engine.sh <src-klasörü> <çıktı.mjs>  — motoru tek dosyada paketler (bot testleri kullanır)
SRC=$(realpath "$1"); OUT=$2
ROOT=$(cd "$(dirname "$0")/.." && pwd)
# esbuild: ESBUILD verilmişse o, yoksa reponun node_modules'ı, o da yoksa PATH'teki
if [ -z "$ESBUILD" ]; then
  if [ -x "$ROOT/node_modules/.bin/esbuild" ]; then ESBUILD="$ROOT/node_modules/.bin/esbuild"; else ESBUILD=esbuild; fi
fi
T=$(mktemp -d)
cat > $T/entry.ts <<EOT
export { Position } from '$SRC/chess/position.ts';
export { Searcher } from '$SRC/engine/search.ts';
export { parseUciMove, moveToUci } from '$SRC/chess/notation.ts';
export { START_FEN } from '$SRC/chess/types.ts';
EOT
"$ESBUILD" $T/entry.ts --bundle --platform=node --format=esm --outfile=$OUT --log-level=warning
