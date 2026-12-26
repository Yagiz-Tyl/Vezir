// Tehdit girdileri (NNUE_THR=1, "CVN5"): "şu karedeki şu taş, şu karedeki şu taşa saldırıyor (ya da onu koruyor)".
// Tanım (eğiticideki tools/bullet-egitim/src/tehdit.rs ile birebir aynı olmalı):
//   Bakış açısına göre dönüştürülmüş kareler: siyah için ^56, kendi şahı e–h dosyalarındaysa ayrıca ^7.
//   Saldıran: P N B R Q. Şah saldıran olarak sayılmaz (şah kovaları taşıyor), hedef olarak da sayılmaz (şahtaki
//   konum eğitime girmez, yani ağırlığı hiç öğrenilmezdi).
//   Geometriden dolayı zaten başka bir girdiyle aynı bilgiyi taşıyanlar çıkarılır: P→B, P→Q, B→Q, R→Q (tersi hep var).
//   Aynı tür iki taş birbirine karşılıklı saldırır, çift tek girdidir: renkler farklıysa bakış açısının taşı saldıran
//   yazılır; renkler aynıysa (piyon hariç, piyonlar tek yönlü korur) küçük kareden büyüğe.
//   Girdi no = SLOT[saldıran][hedef] + KARE[satır][saldıran kare] + (boş tahtadaki saldırı kümesinde hedefin sırası).
// Piyon çiftleri (NNUE_PP=1): aynı ya da komşu dosyadaki her iki piyon (renk ayrımıyla) bir girdi; numaralar tehditlerden
//   sonra gelir. Piyon → piyon tehditleri bunların alt kümesi olduğundan o zaman yazılmaz.
// 50 hamle sayacı (NNUE_R50=1): en sondaki R50_N satır; listeye ve akümülatöre girmez, nnue.h değerlendirme anında ekler.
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
static U64 TH_ATT[6][64];        // boş tahtadaki saldırı kümesi (0 kendi piyonu, 1 rakip piyon, 2 at, 3 fil, 4 kale, 5 vezir)
static uint16_t TH_OFF[2][6][64]; // satır içindeki ilk sıra ([1]: yalnız büyük karelere saldırılar)
typedef struct { int slot; uint8_t att, half, sw, pad; } ThPv;
static ThPv TH_PV[2][16][16];    // [bakış][saldıran][hedef]; sw: 1 yer değiştir, 2 kare sırasına göre
static uint8_t TH_VALID[16][16]; // gerçek taş kodlarıyla: 0 yok, 1 var, 2 karşılıklı çift (yalnız küçük kareden yazılır)
static int th_dim = 0;
#if NNUE_PP
#define PP_SAYI 1488
static int PP_NO[96][96];  // [piyon][piyon] → girdi no (simetrik; -1 yok); piyon = (rakip ? 48 : 0) + kare − 8
static U64 PP_KOMSU[8];    // dosya → kendisi ve komşu dosyalar
#endif

static void th_init_behind(void);
static void th_init(void) {
  int cnt[24];
  for (int c = 0; c < 2; c++) for (int t = PAWN; t <= KING; t++) for (int half = 0; half < 2; half++) {
    int row = half * 12 + c * 6 + t - 1, n = 0;
    for (int s = 0; s < 64; s++) {
      U64 a = t == PAWN ? ((RANK_OF(s) == 0 || RANK_OF(s) == 7) ? 0 : PAWN_ATT[c][s]) : t == KNIGHT ? KNIGHT_ATT[s] : t == BISHOP ? bishop_att(s, 0)
            : t == ROOK ? rook_att(s, 0) : t == QUEEN ? (bishop_att(s, 0) | rook_att(s, 0)) : 0;
      if (half) a &= ~((BIT(s) << 1) - 1);
      if (t != KING && (c == 0 || t == PAWN)) {
        int k = t == PAWN ? c : t;
        if (!half) TH_ATT[k][s] = a;
        TH_OFF[half][k][s] = (uint16_t)n;
      }
      n += popcnt(a);
    }
    cnt[row] = n;
  }
  th_init_behind();
  int off = 0;
  for (int a = 0; a < 12; a++) for (int v = 0; v < 12; v++) {
    int at = a % 6 + 1, vt = v % 6 + 1, same = a / 6 == v / 6, ok = 1, row = a;
    if (at == KING || vt == KING) ok = 0;
    if (at == PAWN && (vt == BISHOP || vt == QUEEN)) ok = 0;
    if ((at == BISHOP || at == ROOK) && vt == QUEEN) ok = 0;
    if (NNUE_PP && at == PAWN && vt == PAWN) ok = 0;
    if (at == vt && !same && a >= 6) ok = 0;            // renkler farklı çift: hep kendi taşımız saldıran
    if (at == vt && same && at != PAWN) row = a + 12;   // aynı renk çift: küçük kareden büyüğe
    TH_ROW[a][v] = (uint8_t)row;
    TH_SLOT[a][v] = ok ? off : -1;
    if (ok) off += cnt[row];
  }
#if NNUE_PP
  for (int f = 0; f < 8; f++) { PP_KOMSU[f] = 0; for (int s = 0; s < 64; s++) if (FILE_OF(s) >= f - 1 && FILE_OF(s) <= f + 1) PP_KOMSU[f] |= BIT(s); }
  for (int u = 0; u < 96; u++) for (int v = u; v < 96; v++) {
    int su = u % 48 + 8, sv = v % 48 + 8;
    PP_NO[u][v] = PP_NO[v][u] = su != sv && (PP_KOMSU[FILE_OF(su)] & BIT(sv)) ? off++ : -1;
  }
#endif
  th_dim = off + (NNUE_R50 ? R50_N : 0);
  for (int a = 0; a < 16; a++) for (int v = 0; v < 16; v++) {
    int at = a & 7, vt = v & 7, same = (a >> 3) == (v >> 3), ok = at >= PAWN && at <= QUEEN && vt >= PAWN && vt <= QUEEN;
    if (at == PAWN && (vt == BISHOP || vt == QUEEN)) ok = 0;
    if ((at == BISHOP || at == ROOK) && vt == QUEEN) ok = 0;
    if (NNUE_PP && at == PAWN && vt == PAWN) ok = 0;
    TH_VALID[a][v] = (uint8_t)(!ok ? 0 : (at == vt && (at != PAWN || !same)) ? 2 : 1);
    for (int c = 0; c < 2 && ok; c++) {
      int ra = ((a >> 3) == c ? 0 : 6) + at - 1, rv = ((v >> 3) == c ? 0 : 6) + vt - 1, sw = 0;
      if (at == vt && !same && ra >= 6) { int x = ra; ra = rv; rv = x; sw = 1; }
      else if (at == vt && same && at != PAWN) sw = 2;
      TH_PV[c][a][v].slot = TH_SLOT[ra][rv]; TH_PV[c][a][v].sw = (uint8_t)sw;
      TH_PV[c][a][v].half = TH_ROW[ra][rv] >= 12;
      TH_PV[c][a][v].att = (uint8_t)(ra % 6 ? ra % 6 + 1 : ra / 6);
    }
  }
}

// kxor: karelere uygulanacak dönüşüm (siyah için 56, ayna için 7)
static inline int th_index(int persp, int kxor, int a, int as, int v, int vs) {
  const ThPv *e = &TH_PV[persp][a][v];
  as ^= kxor; vs ^= kxor;
  int sw = (e->sw & 1) | ((e->sw >> 1) & (as > vs)), x = (as ^ vs) & -sw;
  as ^= x; vs ^= x;
  U64 below = (BIT(vs) - 1) & ~(((BIT(as) << 1) - 1) & (0 - (U64)e->half));
  return e->slot + TH_OFF[e->half][e->att][as] + popcnt(TH_ATT[e->att][as] & below);
}
#define TH_MAX (NNUE_PP ? 384 : 256)
typedef struct { int n, ix[2][TH_MAX]; } ThList; // iki bakış açısının girdi numaraları
typedef struct { int n; uint32_t t[TH_MAX + 16]; } ThHam; // numaralanmamış tehditler: a << 16 | as << 10 | v << 6 | vs
// Girdi olmayan çiftte ve karşılıklı çiftin öbür yarısında n artmaz
static inline void th_push(ThHam *l, int a, int as, int v, int vs) {
  int k = TH_VALID[a][v];
  l->t[l->n] = (uint32_t)(a << 16 | as << 10 | v << 6 | vs);
  l->n += (k & 1) | ((k >> 1) & (as < vs));
}
// Satırlar büyük tabloda dağınık durur (çoğu L2'de yok): numaralar belli olur olmaz istenir, uygulama taş farkından sonra
static inline void th_iste(int no) {
  const char *w = (const char *)(nn_wt + (unsigned long)no * NNUE_HT);
  for (int b = 0; b < NNUE_HT; b += TH_PF_STEP) __builtin_prefetch(w + b);
}
static inline void th_numarala(ThList *l, const ThHam *h, const int *kx) {
  const int n = l->n = h->n;
  for (int i = 0; i < n; i++) {
    const uint32_t t = h->t[i];
    for (int c = 0; c < 2; c++) th_iste(l->ix[c][i] = th_index(c, kx[c], t >> 16, t >> 10 & 63, t >> 6 & 15, t & 63));
  }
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
#if NNUE_PP
#define PP_PIYON(c, s, kx, persp) (((c) != (persp)) * 48 + ((s) ^ (kx)[persp]) - 8)
// (c, s) piyonunun ak (beyaz) ve kara (siyah) kümelerindeki piyonlarla çiftleri
static inline void pp_push(ThList *l, const int *kx, int c, int s, U64 ak, U64 kara) {
  const int *sat0 = PP_NO[PP_PIYON(c, s, kx, 0)], *sat1 = PP_NO[PP_PIYON(c, s, kx, 1)];
  const U64 kom = PP_KOMSU[FILE_OF(s)] & ~BIT(s);
  for (int r = 0; r < 2; r++) for (U64 b = (r ? kara : ak) & kom; b; b &= b - 1) {
    int v = lsb(b);
    l->ix[0][l->n] = sat0[PP_PIYON(r, v, kx, 0)];
    l->ix[1][l->n++] = sat1[PP_PIYON(r, v, kx, 1)];
  }
}
#define PP_AK(p) ((p)->bb[PC(PAWN, WHITE)])
#define PP_KARA(p) ((p)->bb[PC(PAWN, BLACK)])
static void pp_all(const Pos *p, ThList *l, const int *kx) {
  U64 k[2] = { PP_AK(p), PP_KARA(p) };
  for (int c = 0; c < 2; c++) while (k[c]) { int s = lsb(k[c]); k[c] &= k[c] - 1; pp_push(l, kx, c, s, k[0], k[1]); }
}
// Yalnız kalkan ve konan piyonların çiftleri değişir; işlenen piyon kümeden düşer, çift iki kez yazılmaz
static void pp_delta(const Pos *p, const Pos *q, const NnueDelta *d, const int *kx, ThList *add, ThList *sub) {
  U64 k[2] = { PP_AK(p), PP_KARA(p) }, y[2] = { PP_AK(q), PP_KARA(q) };
  for (int i = 0; i < d->n_sub; i++) if ((d->sub_pc[i] & 7) == PAWN) {
    int c = d->sub_pc[i] >> 3; k[c] &= ~BIT(d->sub_sq[i]); pp_push(sub, kx, c, d->sub_sq[i], k[0], k[1]);
  }
  for (int i = 0; i < d->n_add; i++) if ((d->add_pc[i] & 7) == PAWN) {
    int c = d->add_pc[i] >> 3; y[c] &= ~BIT(d->add_sq[i]); pp_push(add, kx, c, d->add_sq[i], y[0], y[1]);
  }
}
#endif
// Konumdaki tüm tehditler (ve piyon çiftleri)
static void th_all(const Pos *p, ThList *l, const int *kx) {
  ThHam h; h.n = 0;
  U64 tgt = p->all & ~(p->bb[PC(KING, 0)] | p->bb[PC(KING, 1)]);
  for (U64 b = tgt; b; b &= b - 1) {
    int s = lsb(b), pc = p->board[s];
    for (U64 a = th_attacks(pc, s, p->all) & tgt; a; a &= a - 1) { int v = lsb(a); th_push(&h, pc, s, p->board[v], v); }
  }
  th_numarala(l, &h, kx);
#if NNUE_PP
  pp_all(p, l, kx);
#endif
}
// p → q hamlesinin tehdit farkı (d: taş farkı). Hamle, taşları sırayla kaldırıp koyarak izlenir; her karede tek bir
// "ilk engeller" kümesi (kale + fil ışınları) hem o kareye saldıran uzun menzillileri, hem o karedeki taşın hedeflerini,
// hem de kare boşalınca/dolunca açılan/kapanan ışınların öbür ucunu verir. Eklenen ve çıkan aynı tehdit birbirini götürür.
static U64 TH_BEHIND[64][64]; // [s][k]: s'den k'ye giden ışının k'den sonraki kareleri
static void th_init_behind(void) {
  for (int s = 0; s < 64; s++) for (int k = 0; k < 64; k++) {
    U64 l = rook_att(s, 0) & BIT(k) ? rook_att(s, 0) & rook_att(k, BIT(s)) : bishop_att(s, 0) & BIT(k) ? bishop_att(s, 0) & bishop_att(k, BIT(s)) : 0;
    TH_BEHIND[s][k] = l & ~BETWEEN[s][k] & ~BIT(s) & ~BIT(k); // ortak kareler: ışının tamamı; aradakiler çıkınca k'nin arkası
  }
}
// other listesinde aynısı varsa ikisi birden düşer
static inline void th_cancel(ThHam *l, ThHam *other, int a, int as, int v, int vs) {
  int n = l->n;
  th_push(l, a, as, v, vs);
  if (l->n == n) return;
  const uint32_t t = l->t[n];
  for (int i = 0; i < other->n; i++) if (other->t[i] == t) {
    l->n = n; other->t[i] = other->t[--other->n];
    return;
  }
}
typedef struct { U64 rl, bl, in, sl; } ThSq; // rl/bl: ilk engeller (kale/fil yönleri), in: kareye saldıran at+piyon, sl: uzun menzilliler
static inline ThSq th_square(const Pos *b, int s, U64 occ) {
  ThSq r;
  r.rl = rook_att(s, occ) & occ; r.bl = bishop_att(s, occ) & occ;
  U64 q = b->bb[PC(QUEEN, 0)] | b->bb[PC(QUEEN, 1)];
  r.sl = (r.rl & (q | b->bb[PC(ROOK, 0)] | b->bb[PC(ROOK, 1)])) | (r.bl & (q | b->bb[PC(BISHOP, 0)] | b->bb[PC(BISHOP, 1)]));
  r.in = ((PAWN_ATT[BLACK][s] & b->bb[PC(PAWN, WHITE)]) | (PAWN_ATT[WHITE][s] & b->bb[PC(PAWN, BLACK)]) |
          (KNIGHT_ATT[s] & (b->bb[PC(KNIGHT, 0)] | b->bb[PC(KNIGHT, 1)]))) & occ;
  return r;
}
static inline U64 th_targets(const ThSq *x, int pc, int s, U64 occ) {
  switch (pc & 7) {
    case PAWN: return PAWN_ATT[pc >> 3][s] & occ;
    case KNIGHT: return KNIGHT_ATT[s] & occ;
    case BISHOP: return x->bl;
    case ROOK: return x->rl;
    case QUEEN: return x->bl | x->rl;
    default: return 0;
  }
}
static void th_delta(const Pos *p, const Pos *q, const NnueDelta *d, ThHam *add, ThHam *sub) {
  U64 occ = p->all;
  int cap = d->n_sub == 2 && d->sub_sq[0] == d->add_sq[0]; // almada hedef kare hep dolu kalır: ışın açılıp kapanmaz
  for (int i = d->n_sub - 1; i >= cap; i--) {
    int pc = d->sub_pc[i], s = d->sub_sq[i];
    occ &= ~BIT(s);
    ThSq x = th_square(p, s, occ);
    for (U64 t = th_targets(&x, pc, s, occ); t; t &= t - 1) { int v = lsb(t); th_cancel(sub, add, pc, s, p->board[v], v); }
    for (U64 a = x.in; a; a &= a - 1) { int k = lsb(a); th_push(sub, p->board[k], k, pc, s); }
    for (U64 a = x.sl; a; a &= a - 1) {
      int k = lsb(a), b = p->board[k];
      th_cancel(sub, add, b, k, pc, s);
      U64 t = TH_BEHIND[k][s] & (x.rl | x.bl);
      if (t) { int v = lsb(t); th_push(add, b, k, p->board[v], v); }
    }
  }
  for (int i = 0; i < d->n_add; i++) {
    int pc = d->add_pc[i], s = d->add_sq[i], old = cap ? d->sub_pc[0] : 0;
    occ &= ~BIT(s);
    ThSq x = th_square(q, s, occ);
    if (old) for (U64 t = th_targets(&x, old, s, occ); t; t &= t - 1) { int v = lsb(t); th_push(sub, old, s, q->board[v], v); }
    for (U64 t = th_targets(&x, pc, s, occ); t; t &= t - 1) { int v = lsb(t); th_push(add, pc, s, q->board[v], v); }
    for (U64 a = x.in; a; a &= a - 1) {
      int k = lsb(a), b = q->board[k];
      if (old) th_push(sub, b, k, old, s);
      th_push(add, b, k, pc, s);
    }
    for (U64 a = x.sl; a; a &= a - 1) {
      int k = lsb(a), b = q->board[k];
      if (old) th_cancel(sub, add, b, k, old, s);
      else { U64 t = TH_BEHIND[k][s] & (x.rl | x.bl); if (t) { int v = lsb(t); th_cancel(sub, add, b, k, q->board[v], v); } }
      th_push(add, b, k, pc, s);
    }
    occ |= BIT(s);
  }
}

// dst = src + Σ eklenen − Σ çıkan (int8 satırlar), tek geçişte
// Karışık düzende (nnue.h, th_karistir) S += w ve O += w >> 8 yeter: alt yarı = S − 256·O − 128·(satır sayısı), üst yarı = O.
#if TH_KARISIK
#if NN_VEC == 32
#define NN_SRA8(v) _mm512_srai_epi16((v), 8)
#define NN_SLL8(v) _mm512_slli_epi16((v), 8)
#define NN_SET16(x) _mm512_set1_epi16(x)
#else
#define NN_SRA8(v) _mm256_srai_epi16((v), 8)
#define NN_SLL8(v) _mm256_slli_epi16((v), 8)
#define NN_SET16(x) _mm256_set1_epi16(x)
#endif
#endif
static void th_apply(i16 *restrict dst, const i16 *src, const int *ia, int na, const int *is, int ns) {
#if TH_KARISIK
  enum { V = NN_VEC, C = NN_VEC == 32 ? 8 : 4, B = 2 * V * C }; // C çift yazmaç birden (AVX2'de 16 yazmaca sığsın)
  const nnv sapma = NN_SET16((short)(128 * (na - ns)));
  for (int b = 0; b < NNUE_HT; b += B) {
    nnv s[C], o[C];
    for (int k = 0; k < C; k++) { s[k] = NN_LD(src + b + 2 * V * k); o[k] = NN_ZERO; }
    for (int i = 0; i < na; i++) { const int8_t *w = nn_wt + (unsigned long)ia[i] * NNUE_HT + b; for (int k = 0; k < C; k++) { nnv x = NN_LD(w + 2 * V * k); s[k] = NN_ADD16(s[k], x); o[k] = NN_ADD16(o[k], NN_SRA8(x)); } }
    for (int i = 0; i < ns; i++) { const int8_t *w = nn_wt + (unsigned long)is[i] * NNUE_HT + b; for (int k = 0; k < C; k++) { nnv x = NN_LD(w + 2 * V * k); s[k] = NN_SUB16(s[k], x); o[k] = NN_SUB16(o[k], NN_SRA8(x)); } }
    for (int k = 0; k < C; k++) {
      NN_ST(dst + b + 2 * V * k, NN_SUB16(NN_SUB16(s[k], NN_SLL8(o[k])), sapma));
      NN_ST(dst + b + 2 * V * k + V, NN_ADD16(NN_LD(src + b + 2 * V * k + V), o[k]));
    }
  }
#else
  if (dst != src) MEMCPY(dst, src, NNUE_HT * sizeof(i16));
  for (int i = 0; i < na; i++) { const int8_t *w = nn_wt + (unsigned long)ia[i] * NNUE_HT; for (int k = 0; k < NNUE_HT; k++) dst[k] += w[k]; }
  for (int i = 0; i < ns; i++) { const int8_t *w = nn_wt + (unsigned long)is[i] * NNUE_HT; for (int k = 0; k < NNUE_HT; k++) dst[k] -= w[k]; }
#endif
}
#define TH_KXOR(persp, kc) (((persp) == WHITE ? 0 : 56) ^ ((kc) >> 16))
static const i16 th_zero[NNUE_HT] __attribute__((aligned(32)));
static void th_refresh(Pos *q) {
  ThList all; all.n = 0;
  const int kx[2] = { TH_KXOR(0, nn_kctx(0, q->ksq[0])), TH_KXOR(1, nn_kctx(1, q->ksq[1])) };
  th_all(q, &all, kx);
  for (int c = 0; c < 2; c++) th_apply(q->tacc.v[c], th_zero, all.ix[c], all.n, 0, 0);
}
#ifdef TH_STATS
static long th_s_build, th_s_add, th_s_sub, th_s_ref;
#include <stdio.h>
__attribute__((destructor)) static void th_report(void) { fprintf(stderr, "TH_STATS: kurulum %ld, ekle %.2f, cikar %.2f, yenileme %%%.2f\n", th_s_build, (double)th_s_add / th_s_build, (double)th_s_sub / th_s_build, 100.0 * th_s_ref / th_s_build / 2); }
#endif
// Kurulum iki adım: th_prepare (fark listesi, satır numaraları, ön yükleme) → taş farkı → th_finish
typedef struct { int same, ref[2]; ThList add, sub; } ThWork;
static void th_prepare(ThWork *w, const Pos *q, const Pos *p, const NnueDelta *d) {
  w->same = d->n_sub == 0; // boş hamle
  if (w->same) return;
  int kx[2];
  for (int c = 0; c < 2; c++) {
    int kn = nn_kctx(c, q->ksq[c]);
    kx[c] = TH_KXOR(c, kn);
    w->ref[c] = (kn >> 16) != (nn_kctx(c, p->ksq[c]) >> 16);
  }
  ThHam ekle, cikar; ekle.n = cikar.n = 0;
  th_delta(p, q, d, &ekle, &cikar);
  th_numarala(&w->add, &ekle, kx); th_numarala(&w->sub, &cikar, kx);
#if NNUE_PP
  const int na = w->add.n, ns = w->sub.n;
  pp_delta(p, q, d, kx, &w->add, &w->sub);
  for (int c = 0; c < 2; c++) { for (int i = na; i < w->add.n; i++) th_iste(w->add.ix[c][i]); for (int i = ns; i < w->sub.n; i++) th_iste(w->sub.ix[c][i]); }
#endif
#ifdef TH_STATS
  th_s_build++; th_s_add += w->add.n; th_s_sub += w->sub.n;
#endif
}
static void th_finish(const ThWork *w, Pos *q, const Pos *p) {
  if (w->same) { q->tacc = p->tacc; return; }
  for (int c = 0; c < 2; c++) {
    if (w->ref[c]) {
      ThList all; all.n = 0;
      const int kx[2] = { TH_KXOR(0, nn_kctx(0, q->ksq[0])), TH_KXOR(1, nn_kctx(1, q->ksq[1])) };
      th_all(q, &all, kx);
      th_apply(q->tacc.v[c], th_zero, all.ix[c], all.n, 0, 0);
#ifdef TH_STATS
      th_s_ref++;
#endif
    } else th_apply(q->tacc.v[c], p->tacc.v[c], w->add.ix[c], w->add.n, w->sub.ix[c], w->sub.n);
  }
#ifdef TH_CHECK // geliştirme denetimi: artımlı sonuç baştan kurmayla aynı mı
  { static long n = 0; Pos r = *q; th_refresh(&r);
    if (memcmp(&r.tacc, &q->tacc, sizeof r.tacc)) { fprintf(stderr, "TH_CHECK: fark (%ld)\n", n); abort(); }
    if (++n % 1000000 == 0) fprintf(stderr, "TH_CHECK: %ld kurulum ayni\n", n); }
#endif
}
#endif
