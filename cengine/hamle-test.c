// sozde_yasal() ve see_ge() denetimi: her FEN'de 2^19 hamle kodunun tamamı gen_moves listesiyle, see_ge ise see ile karşılaştırılır.
//   clang -O2 -march=native -w hamle-test.c -o /tmp/hamle-test -lm && /tmp/hamle-test konumlar.epd [konum sayısı]
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "engine.c"
int main(int c, char **v) {
  cv_init();
  FILE *f = fopen(v[1], "r"); char l[512]; long n = 0, sy = 0, sg = 0; int en = c > 2 ? atoi(v[2]) : 200;
  while (n < en && fgets(l, sizeof l, f)) {
    char *k = strpbrk(l, ";\n"); if (k) *k = 0;
    Pos p; if (!parse_fen(&p, l)) continue;
    n++;
    static uint8_t var[1 << 19]; memset(var, 0, sizeof var);
    int m[256], a = gen_moves(&p, m, 0);
    for (int i = 0; i < a; i++) var[m[i]] = 1;
    for (int i = 0; i < 1 << 19; i++) { sy++; if (sozde_yasal(&p, i) != var[i]) { printf("sozde_yasal farkli: %s hamle %d\n", l, i); return 1; } }
    for (int i = 0; i < a; i++) if (!(M_FLAGS(m[i]) & F_CASTLE)) {
      int s = see(&p, m[i]);
      for (int e = -1300; e <= 1300; e += 10) { sg++; if (see_ge(&p, m[i], e) != (s >= e)) { printf("see_ge farkli: %s hamle %d see %d esik %d\n", l, m[i], s, e); return 1; } }
      for (int e = s - 1; e <= s + 1; e++) if (see_ge(&p, m[i], e) != (s >= e)) { printf("see_ge farkli: %s hamle %d see %d esik %d\n", l, m[i], s, e); return 1; }
    }
  }
  printf("tamam: %ld konum, %ld hamle kodu, %ld see karsilastirmasi\n", n, sy, sg);
  return n < 1;
}
