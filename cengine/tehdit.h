// Tehdit girdileri (NNUE_THR=1, "CVN5"): "şu karedeki şu taş, şu karedeki şu taşa saldırıyor (ya da onu koruyor)".
// Tanım (eğiticideki tools/bullet-egitim/src/tehdit.rs ile birebir aynı olmalı):
//   Bakış açısına göre dönüştürülmüş kareler: siyah için ^56, kendi şahı e–h dosyalarındaysa ayrıca ^7.
//   Saldıran: P N B R Q. Şah saldıran olarak sayılmaz (şah kovaları taşıyor), hedef olarak da sayılmaz (şahtaki
//   konum eğitime girmez, yani ağırlığı hiç öğrenilmezdi).
//   Geometriden dolayı zaten başka bir girdiyle aynı bilgiyi taşıyanlar çıkarılır: P→B, P→Q, B→Q, R→Q (tersi hep var).
//   Aynı tür iki taş birbirine karşılıklı saldırır, çift tek girdidir: renkler farklıysa bakış açısının taşı saldıran
//   yazılır; renkler aynıysa (piyon hariç, piyonlar tek yönlü korur) küçük kareden büyüğe.
//   Girdi no = SLOT[saldıran][hedef] + KARE[satır][saldıran kare] + (boş tahtadaki saldırı kümesinde hedefin sırası).
// Akümülatör ayrı tutulur (tacc): şah kovası değişince yenilenmez, yalnız ayna değişince baştan kurulur.
// Tehditler gizli katmanın yalnız ilk HT nöronuna bağlanır (HT ≤ H; dar satır = daha az bellek trafiği).
// Ağırlıklar int8 [tehdit][HT]; dosyanın sonunda durur ve kopyalanmadan yerinde okunur (süreçler arası paylaşılır).
#ifndef TEHDIT_H
#define TEHDIT_H
#ifndef TH_PF_STEP
#define TH_PF_STEP 64
#endif

static int TH_SLOT[12][12];      // [göreli saldıran][göreli hedef] → taban ya da -1; göreli taş = (rakip ? 6 : 0) + tür − 1
static uint8_t TH_ROW[12][12];   // saldırı satırı: 0–11 göreli taş, 12–23 aynı taşın yalnız büyük karelere saldırıları
static struct { U64 att; int off; } TH_SQ[24][64]; // boş tahtadaki saldırı kümesi, satır içindeki ilk sıra
static struct { int slot; uint8_t row, sw; } TH_PV[2][16][16]; // [bakış][saldıran][hedef]; sw: 1 yer değiştir, 2 kare sırasına göre
static uint8_t TH_VALID[16][16]; // gerçek taş kodlarıyla: 0 yok, 1 var, 2 karşılıklı çift (yalnız küçük kareden yazılır)
static int th_dim = 0;

static void th_init(void) {
  int cnt[24];
  for (int c = 0; c < 2; c++) for (int t = PAWN; t <= KING; t++) for (int half = 0; half < 2; half++) {
    int row = half * 12 + c * 6 + t - 1, n = 0;
    for (int s = 0; s < 64; s++) {
      U64 a = t == PAWN ? ((RANK_OF(s) == 0 || RANK_OF(s) == 7) ? 0 : PAWN_ATT[c][s]) : t == KNIGHT ? KNIGHT_ATT[s] : t == BISHOP ? bishop_att(s, 0)
            : t == ROOK ? rook_att(s, 0) : t == QUEEN ? (bishop_att(s, 0) | rook_att(s, 0)) : 0;
      if (half) a &= ~((BIT(s) << 1) - 1);
      TH_SQ[row][s].att = a; TH_SQ[row][s].off = n; n += popcnt(a);
    }
    cnt[row] = n;
  }
  int off = 0;
  for (int a = 0; a < 12; a++) for (int v = 0; v < 12; v++) {
    int at = a % 6 + 1, vt = v % 6 + 1, same = a / 6 == v / 6, ok = 1, row = a;
    if (at == KING || vt == KING) ok = 0;
    if (at == PAWN && (vt == BISHOP || vt == QUEEN)) ok = 0;
    if ((at == BISHOP || at == ROOK) && vt == QUEEN) ok = 0;
    if (at == vt && !same && a >= 6) ok = 0;            // renkler farklı çift: hep kendi taşımız saldıran
    if (at == vt && same && at != PAWN) row = a + 12;   // aynı renk çift: küçük kareden büyüğe
    TH_ROW[a][v] = (uint8_t)row;
    TH_SLOT[a][v] = ok ? off : -1;
    if (ok) off += cnt[row];
  }
  th_dim = off;
  for (int a = 0; a < 16; a++) for (int v = 0; v < 16; v++) {
    int at = a & 7, vt = v & 7, same = (a >> 3) == (v >> 3), ok = at >= PAWN && at <= QUEEN && vt >= PAWN && vt <= QUEEN;
    if (at == PAWN && (vt == BISHOP || vt == QUEEN)) ok = 0;
    if ((at == BISHOP || at == ROOK) && vt == QUEEN) ok = 0;
    TH_VALID[a][v] = (uint8_t)(!ok ? 0 : (at == vt && (at != PAWN || !same)) ? 2 : 1);
    for (int c = 0; c < 2 && ok; c++) {
      int ra = ((a >> 3) == c ? 0 : 6) + at - 1, rv = ((v >> 3) == c ? 0 : 6) + vt - 1, sw = 0;
      if (at == vt && !same && ra >= 6) { int x = ra; ra = rv; rv = x; sw = 1; }
      else if (at == vt && same && at != PAWN) sw = 2;
      TH_PV[c][a][v].slot = TH_SLOT[ra][rv]; TH_PV[c][a][v].row = TH_ROW[ra][rv]; TH_PV[c][a][v].sw = (uint8_t)sw;
    }
  }
}

// Bir tehdit: saldıran taş/kare, hedef taş/kare (gerçek tahta)
typedef struct { uint8_t a, as, v, vs; } Th;
#define TH_MAX 256
typedef struct { int n; Th t[TH_MAX]; } ThList;
static inline void th_push(ThList *l, int a, int as, int v, int vs) {
  int k = TH_VALID[a][v];
  if (k == 0 || (k == 2 && as > vs)) return;
  Th *t = &l->t[l->n++]; t->a = (uint8_t)a; t->as = (uint8_t)as; t->v = (uint8_t)v; t->vs = (uint8_t)vs;
}
// kxor: karelere uygulanacak dönüşüm (siyah için 56, ayna için 7)
static inline int th_index(int persp, int kxor, Th t) {
  int as = t.as ^ kxor, vs = t.vs ^ kxor;
  int sw = TH_PV[persp][t.a][t.v].sw;
  sw = (sw & 1) | ((sw >> 1) & (as > vs));
  int x = (as ^ vs) & -sw; as ^= x; vs ^= x;
  int row = TH_PV[persp][t.a][t.v].row;
  return TH_PV[persp][t.a][t.v].slot + TH_SQ[row][as].off + popcnt(TH_SQ[row][as].att & (BIT(vs) - 1));
}
static inline U64 th_attacks(int pc, int s, U64 occ) {
  switch (pc & 7) {
    case PAWN: return PAWN_ATT[pc >> 3][s];
    case KNIGHT: return KNIGHT_ATT[s];
    case BISHOP: return bishop_att(s, occ);
    case ROOK: return rook_att(s, occ);
    case QUEEN: return bishop_att(s, occ) | rook_att(s, occ);
    default: return 0;
  }
}
// Konumdaki tüm tehditler
static void th_all(const Pos *p, ThList *l) {
  U64 tgt = p->all & ~(p->bb[PC(KING, 0)] | p->bb[PC(KING, 1)]);
  for (U64 b = tgt; b; b &= b - 1) {
    int s = lsb(b), pc = p->board[s];
    for (U64 a = th_attacks(pc, s, p->all) & tgt; a; a &= a - 1) { int v = lsb(a); th_push(l, pc, s, p->board[v], v); }
  }
}
// Oynanan/çıkan taşların (sq'daki pc) verdiği ve yerinden oynamayan at/piyonlardan aldığı tehditler
static inline void th_piece(const Pos *p, ThList *l, int pc, int s, U64 tgt, U64 still) {
  for (U64 a = th_attacks(pc, s, p->all) & tgt; a; a &= a - 1) { int v = lsb(a); th_push(l, pc, s, p->board[v], v); }
  if ((pc & 7) == KING) return;
  U64 in = ((PAWN_ATT[BLACK][s] & p->bb[PC(PAWN, WHITE)]) | (PAWN_ATT[WHITE][s] & p->bb[PC(PAWN, BLACK)]) |
            (KNIGHT_ATT[s] & (p->bb[PC(KNIGHT, 0)] | p->bb[PC(KNIGHT, 1)]))) & still;
  for (; in; in &= in - 1) { int a = lsb(in); th_push(l, p->board[a], a, pc, s); }
}
// p → q hamlesinin tehdit farkı (d: taş farkı). Listeler kesişmez.
static void th_delta(const Pos *p, const Pos *q, const NnueDelta *d, ThList *add, ThList *sub) {
  U64 chg = 0, gone = 0;
  for (int i = 0; i < d->n_sub; i++) gone |= BIT(d->sub_sq[i]);
  chg = gone;
  for (int i = 0; i < d->n_add; i++) chg |= BIT(d->add_sq[i]);
  const U64 kings_p = p->bb[PC(KING, 0)] | p->bb[PC(KING, 1)], kings_q = q->bb[PC(KING, 0)] | q->bb[PC(KING, 1)];
  const U64 tp = p->all & ~kings_p, tq = q->all & ~kings_q;
  for (int i = 0; i < d->n_sub; i++) th_piece(p, sub, d->sub_pc[i], d->sub_sq[i], tp, ~chg);
  for (int i = 0; i < d->n_add; i++) th_piece(q, add, d->add_pc[i], d->add_sq[i], tq, ~chg);
  // Yerinden oynamayan uzun menzilliler: eski doluluğa göre değişen karelerden birini görenler
  const U64 bq = p->bb[PC(BISHOP, 0)] | p->bb[PC(BISHOP, 1)] | p->bb[PC(QUEEN, 0)] | p->bb[PC(QUEEN, 1)];
  const U64 rq = p->bb[PC(ROOK, 0)] | p->bb[PC(ROOK, 1)] | p->bb[PC(QUEEN, 0)] | p->bb[PC(QUEEN, 1)];
  U64 sl = 0;
  for (U64 c = chg; c; c &= c - 1) { int s = lsb(c); sl |= (bishop_att(s, p->all) & bq) | (rook_att(s, p->all) & rq); }
  for (sl &= ~chg; sl; sl &= sl - 1) {
    int s = lsb(sl), pc = p->board[s];
    U64 o = th_attacks(pc, s, p->all) & tp, n = th_attacks(pc, s, q->all) & tq;
    for (U64 x = o & (~n | chg); x; x &= x - 1) { int v = lsb(x); th_push(sub, pc, s, p->board[v], v); }
    for (U64 x = n & (~o | chg); x; x &= x - 1) { int v = lsb(x); th_push(add, pc, s, q->board[v], v); }
  }
}

// dst = src + Σ eklenen − Σ çıkan (int8 satırlar), tek geçişte
static void th_apply(i16 *restrict dst, const i16 *src, const int *ia, int na, const int *is, int ns) {
#if NN_VEC && NNUE_HT % (8 * NN_VEC) == 0
  enum { V = NN_VEC, B = 8 * NN_VEC };
  for (int b = 0; b < NNUE_HT; b += B) {
    nnv r0 = NN_LD(src + b), r1 = NN_LD(src + b + V), r2 = NN_LD(src + b + 2 * V), r3 = NN_LD(src + b + 3 * V),
        r4 = NN_LD(src + b + 4 * V), r5 = NN_LD(src + b + 5 * V), r6 = NN_LD(src + b + 6 * V), r7 = NN_LD(src + b + 7 * V);
#define TH_ROWOP(op) do { r0 = op(r0, NN_LD8(w)); r1 = op(r1, NN_LD8(w + V)); r2 = op(r2, NN_LD8(w + 2 * V)); r3 = op(r3, NN_LD8(w + 3 * V)); \
      r4 = op(r4, NN_LD8(w + 4 * V)); r5 = op(r5, NN_LD8(w + 5 * V)); r6 = op(r6, NN_LD8(w + 6 * V)); r7 = op(r7, NN_LD8(w + 7 * V)); } while (0)
    for (int i = 0; i < na; i++) { const int8_t *w = nn_wt + (unsigned long)ia[i] * NNUE_HT + b; TH_ROWOP(NN_ADD16); }
    for (int i = 0; i < ns; i++) { const int8_t *w = nn_wt + (unsigned long)is[i] * NNUE_HT + b; TH_ROWOP(NN_SUB16); }
#undef TH_ROWOP
    NN_ST(dst + b, r0); NN_ST(dst + b + V, r1); NN_ST(dst + b + 2 * V, r2); NN_ST(dst + b + 3 * V, r3);
    NN_ST(dst + b + 4 * V, r4); NN_ST(dst + b + 5 * V, r5); NN_ST(dst + b + 6 * V, r6); NN_ST(dst + b + 7 * V, r7);
  }
#else
  if (dst != src) MEMCPY(dst, src, NNUE_HT * sizeof(i16));
  for (int i = 0; i < na; i++) { const int8_t *w = nn_wt + (unsigned long)ia[i] * NNUE_HT; for (int k = 0; k < NNUE_HT; k++) dst[k] += w[k]; }
  for (int i = 0; i < ns; i++) { const int8_t *w = nn_wt + (unsigned long)is[i] * NNUE_HT; for (int k = 0; k < NNUE_HT; k++) dst[k] -= w[k]; }
#endif
}
// Satırlar büyük tabloda dağınık durur (çoğu L2'de yok): numaralar belli olur olmaz istenir, uygulama taş farkından sonra
static inline void th_prefetch(const int *ix, int n) {
  for (int i = 0; i < n; i++) {
    const char *w = (const char *)(nn_wt + (unsigned long)ix[i] * NNUE_HT);
    for (int b = 0; b < NNUE_HT; b += TH_PF_STEP) __builtin_prefetch(w + b);
  }
}
#define TH_KXOR(persp, kc) (((persp) == WHITE ? 0 : 56) ^ ((kc) >> 16))
static void th_refresh_persp(i16 *dst, const ThList *all, int persp, int kc) {
  static const i16 zero[NNUE_HT] __attribute__((aligned(32)));
  int ix[TH_MAX];
  for (int i = 0; i < all->n; i++) ix[i] = th_index(persp, TH_KXOR(persp, kc), all->t[i]);
  th_apply(dst, zero, ix, all->n, 0, 0);
}
static void th_refresh(Pos *q) {
  ThList all; all.n = 0; th_all(q, &all);
  for (int c = 0; c < 2; c++) th_refresh_persp(q->tacc.v[c], &all, c, nn_kctx(c, q->ksq[c]));
}
#ifdef TH_STATS
static long th_s_build, th_s_add, th_s_sub, th_s_ref;
#include <stdio.h>
__attribute__((destructor)) static void th_report(void) { fprintf(stderr, "TH_STATS: kurulum %ld, ekle %.2f, cikar %.2f, yenileme %%%.2f\n", th_s_build, (double)th_s_add / th_s_build, (double)th_s_sub / th_s_build, 100.0 * th_s_ref / th_s_build / 2); }
#endif
// Kurulum iki adım: th_prepare (fark listesi, satır numaraları, ön yükleme) → taş farkı → th_finish
typedef struct { int same, na, ns, ref[2], ia[2][TH_MAX], is[2][TH_MAX]; } ThWork;
static void th_prepare(ThWork *w, const Pos *q, const Pos *p, const NnueDelta *d) {
  w->same = d->n_sub == 0; // boş hamle
  if (w->same) return;
  ThList add, sub; add.n = sub.n = 0;
  th_delta(p, q, d, &add, &sub);
  w->na = add.n; w->ns = sub.n;
#ifdef TH_STATS
  th_s_build++; th_s_add += add.n; th_s_sub += sub.n;
#endif
  for (int c = 0; c < 2; c++) {
    int kn = nn_kctx(c, q->ksq[c]), x = TH_KXOR(c, kn);
    w->ref[c] = (kn >> 16) != (nn_kctx(c, p->ksq[c]) >> 16);
    if (w->ref[c]) continue;
    for (int i = 0; i < add.n; i++) w->ia[c][i] = th_index(c, x, add.t[i]);
    for (int i = 0; i < sub.n; i++) w->is[c][i] = th_index(c, x, sub.t[i]);
    th_prefetch(w->ia[c], add.n); th_prefetch(w->is[c], sub.n);
  }
}
static void th_finish(const ThWork *w, Pos *q, const Pos *p) {
  if (w->same) { q->tacc = p->tacc; return; }
  for (int c = 0; c < 2; c++) {
    if (w->ref[c]) {
      ThList all; all.n = 0; th_all(q, &all);
      th_refresh_persp(q->tacc.v[c], &all, c, nn_kctx(c, q->ksq[c]));
#ifdef TH_STATS
      th_s_ref++;
#endif
    } else th_apply(q->tacc.v[c], p->tacc.v[c], w->ia[c], w->na, w->is[c], w->ns);
  }
#ifdef TH_CHECK // geliştirme denetimi: artımlı sonuç baştan kurmayla aynı mı
  { static long n = 0; Pos r = *q; th_refresh(&r);
    if (memcmp(&r.tacc, &q->tacc, sizeof r.tacc)) { fprintf(stderr, "TH_CHECK: fark (%ld)\n", n); abort(); }
    if (++n % 1000000 == 0) fprintf(stderr, "TH_CHECK: %ld kurulum ayni\n", n); }
#endif
}
#endif
