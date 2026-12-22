// Tehdit girdilerinin eğiticiyle aynı numaralandığını denetlemek için: stdin'den FEN okur, her bakış açısının (önce
// sıradaki taraf) sıralı girdi listesini yazar. Aynı çıktı: vezir-egit tehdit <fen_dosyasi>
//   gcc -O2 -mavx2 -DNNUE_H=128 -DNNUE_THR=53564 -DNNUE_BUCKETS=10 -DNNUE_HM=1 cengine/tehdit-test.c -o tehdit-test -lm
#include <stdio.h>
#include <stdlib.h>
#include "engine.c"
static int cmp(const void *a, const void *b) { return *(const int *)a - *(const int *)b; }
int main(void) {
  char s[256];
  cv_init();
  fprintf(stderr, "tehdit sayisi %d\n", th_dim);
  while (fgets(s, sizeof s, stdin)) {
    Pos p; ThList l; l.n = 0;
    if (!parse_fen(&p, s)) { puts("gecersiz"); continue; }
    th_all(&p, &l);
    for (int k = 0; k < 2; k++) {
      int c = p.side ^ k, ix[TH_MAX], kc = nn_kctx(c, p.ksq[c]);
      for (int i = 0; i < l.n; i++) ix[i] = th_index(c, TH_KXOR(c, kc), l.t[i]);
      qsort(ix, (size_t)l.n, sizeof *ix, cmp);
      for (int i = 0; i < l.n; i++) printf("%d ", ix[i]);
      printf(k ? "\n" : "| ");
    }
  }
  return 0;
}
