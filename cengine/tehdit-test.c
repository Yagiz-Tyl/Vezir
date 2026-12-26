// Tehdit girdilerinin eğiticiyle aynı numaralandığını denetlemek için: stdin'den FEN okur, her bakış açısının (önce
// sıradaki taraf) sıralı girdi listesini yazar. Aynı çıktı: vezir-egit tehdit <fen_dosyasi>
//   gcc -O2 -mavx2 -DNNUE_H=128 -DNNUE_THR=53564 -DNNUE_BUCKETS=10 -DNNUE_HM=1 cengine/tehdit-test.c -o tehdit-test -lm
// Piyon çiftleriyle: -DNNUE_PP=1 -DNNUE_THR=54800 (karşısı PP=1); vezirli çıkış kovasıyla: -DNNUE_VK=1 -DNNUE_OUT=32 (karşısı VK=1)
// 50 hamle sayacıyla: -DNNUE_R50=1, NNUE_THR 8 fazla (karşısı R50=1)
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
    const int kx[2] = { TH_KXOR(0, nn_kctx(0, p.ksq[0])), TH_KXOR(1, nn_kctx(1, p.ksq[1])) };
    th_all(&p, &l, kx);
    for (int k = 0; k < 2; k++) {
      int *ix = l.ix[p.side ^ k];
      qsort(ix, (size_t)l.n, sizeof *ix, cmp);
      for (int i = 0; i < l.n; i++) printf("%d ", ix[i]);
#if NNUE_R50
      for (int i = 0; i < r50_kova(p.half); i++) printf("%d ", th_dim - R50_N + i);
#endif
      if (!k) printf("| ");
    }
#if NNUE_VK
    printf("| %d", nn_out_bucket(NN_TASLAR(&p)));
#endif
    puts("");
  }
  return 0;
}
