#!/bin/bash
# UCI motorunu dener: pgo-konumlar.txt'deki konumları tek iş parçacığıyla derinlik 12'ye arar, toplam düğümü yazar.
# Aynı kaynak ve ağ her platformda aynı düğümü vermeli: çapraz derlenen Mac motoru Linux'takiyle böyle karşılaştırılır.
#   cengine/uci-dene.sh <motor>
set -e -o pipefail
M=$(cd "$(dirname "$1")" && pwd)/$(basename "$1")
K="$(cd "$(dirname "$0")" && pwd)/pgo-konumlar.txt"
O=$(mktemp); trap 'rm -f "$O"' EXIT
N=$(grep -c . "$K")
# "quit" aramayı keseceği için son bestmove'dan sonra gönderilir (en çok 5 dakika beklenir)
{ echo uci; echo isready
  while read -r f; do echo ucinewgame; echo "position fen $f"; echo "go depth 12"; done < "$K"
  for _ in $(seq 300); do [ "$(grep -c '^bestmove' "$O")" -lt "$N" ] || break; sleep 1; done
  echo quit; } | "$M" > "$O"
if [ "$(grep -c '^bestmove [a-h]' "$O")" != "$N" ] || ! grep -q '^readyok' "$O" || grep -q 'NNUE agi yuklenemedi' "$O"; then
  echo "motor denemesi basarisiz:" >&2; tail -20 "$O" >&2; exit 1
fi
awk '/^info depth/ { for (i = 1; i < NF; i++) if ($i == "nodes") n = $(i+1) } /^bestmove/ { t += n } END { print t }' "$O"
