// NNUE: (768 → H) × 2 bakış açısı → CReLU → 1. Akümülatör hamle yapılırken artımlı güncellenir.
// Ağ dosyası biçimi (küçük uçlu): "CVN1", int32 H, int16 W1[768*H], int16 B1[H], int16 W2[2H], int32 B2.
// Nicemleme: QA = 255 (ilk katman), QB = 64 (çıkış); değerlendirme = çıkış * 400 / (QA * QB) santipiyon.
// "CVN3": int32 H, int32 şah kovası, int32 ayna, int32 çıkış kovası, int32 aktivasyon (0 CReLU, 1 SCReLU);
//   sonra W1, B1, W2[kova][2H], B2[kova] (int32). Çıkış kovası = (taş sayısı − 2) / (32 / kova) (bullet MaterialCount).
// "CVN4": CVN3 başlığı + uint8 şah kovası haritası[32] (aynalanmış yarı tahta, yatay*4 + dosya a..d; bullet
//   ChessBucketsMirrored ile aynı düzen). W1 = [kova][768][H]. Şah kovası değişince akümülatör, iş parçacığı başına
//   tutulan yenileme önbelleğinden (kova × ayna başına son akümülatör + taş bitboard'ları) yalnız farkla kurulur.
// "CVN5": CVN4 başlığı + int32 tehdit girdisi sayısı + int32 HT; gövde CVN4 gibi, en sonda int8 WT[tehdit][HT]. Tehdit girdileri
//   (hangi taş neye saldırıyor) tehdit.h'de; ayrı akümülatörde (Pos.tacc) tutulur, değerlendirmede ilk HT nörona eklenir.
// "CVN6": CVN5 başlığı + çok katmanlı çıkış (aktivasyon 2); ayrıntı katman.h'de.
// "CVN7": CVN6 başlığı (aktivasyon 1 ise K1 = K2 = 0) + int32 özellikler, toplam 128 bayt; gövde aktivasyona göre CVN5 ya da CVN6.
//   Özellik 1 = piyon çiftleri (NNUE_PP, tehdit.h; tehdit sayısı ikisinin toplamı), 2 = çıkış kovasında vezir bilgisi
//   (NNUE_VK): kova = taş kovası * 4 + sıradaki tarafın veziri var * 2 + rakibin veziri var. 4 = 50 hamle sayacı (NNUE_R50):
//   tehdit satırlarının sonunda R50_N satır daha (tehdit sayısına dahil); i. satır, sayaç R50_ESIK + i * R50_ADIM'a varınca etkin.
#ifndef NNUE_H
#define NNUE_H 256
#endif
#ifndef NNUE_BUCKETS
#define NNUE_BUCKETS 1   // şah kovası sayısı (1–32; CVN2/CVN3'te 1, 2 ya da 4); 1'den büyükse NNUE_HM=1 gerekir
#endif
#ifndef NNUE_HM
#define NNUE_HM 0        // yatay ayna: kendi şahı e-h dosyalarındaysa tahta aynalanır
#endif
#ifndef NNUE_OUT
#define NNUE_OUT 1       // çıkış kovası sayısı (taş sayısına göre)
#endif
#ifndef NNUE_ACT
#define NNUE_ACT 0       // 0 = CReLU, 1 = SCReLU (kare kırpılmış ReLU), 2 = çok katmanlı çıkış (katman.h)
#endif
#ifndef NNUE_THR
#define NNUE_THR 0       // tehdit girdisi sayısı (ağ başlığındaki; 0 = yok). tehdit.h'deki tanımın boyutuna eşit olmalı
#endif
#ifndef NNUE_HT
#define NNUE_HT NNUE_H   // tehditlerin bağlandığı nöron sayısı (gizli katmanın başından; ≤ NNUE_H)
#endif
#ifndef NNUE_PP
#define NNUE_PP 0        // 1: piyon çifti girdileri (tehdit satırlarının sonunda); piyon-piyon tehditleri yazılmaz
#endif
#ifndef NNUE_VK
#define NNUE_VK 0        // 1: çıkış kovası vezirlere de bakar (NNUE_OUT = 4 × taş kovası)
#endif
#ifndef NNUE_R50
#define NNUE_R50 0       // 1: 50 hamle sayacı girdileri (tehdit satırlarının en sonunda; akümülatöre girmez, değerlendirmede eklenir)
#endif
#if NNUE_R50 && !NNUE_THR
#error "NNUE_R50 tehdit girdileri ister (satırları aynı tabloda)"
#endif
#if NNUE_PP && !NNUE_THR
#error "NNUE_PP tehdit girdileri ister"
#endif
#if NNUE_VK && NNUE_OUT % 4
#error "NNUE_VK: NNUE_OUT 4'ün katı olmalı"
#endif
#define NNUE_IN (768 * NNUE_BUCKETS)
#define NNUE_QA 255
#define NNUE_QB 64
#ifndef NNUE_SCALE
#define NNUE_SCALE 154  // ağlar SK=2,6 ile eğitilir (hedef sigmoid(2,6·puan/400)); 400/2,6 ≈ 154 → çıktı el yapımı santipiyon ölçeğinde
#endif

typedef struct { i16 v[2][NNUE_H] __attribute__((aligned(HIZA))); } Acc;
typedef struct { int n_add, n_sub; int add_pc[2], add_sq[2], sub_pc[2], sub_sq[2]; } NnueDelta;
#define NNUE_ADD(d, pc, sq) do { (d).add_pc[(d).n_add] = (pc); (d).add_sq[(d).n_add++] = (sq); } while (0)
#define NNUE_SUB(d, pc, sq) do { (d).sub_pc[(d).n_sub] = (pc); (d).sub_sq[(d).n_sub++] = (sq); } while (0)

static int nnue_on = 0;
#if BUYUK_SAYFA
static const i16 *NN_W1; // ağ dosyasının içinde yerinde (bellek program boyunca durur)
#else
static i16 NN_W1[NNUE_IN * NNUE_H] __attribute__((aligned(HIZA)));
#endif
static i16 NN_B1[NNUE_H] __attribute__((aligned(HIZA)));
#if NNUE_ACT != 2
static i16 NN_W2[NNUE_OUT * 2 * NNUE_H] __attribute__((aligned(HIZA)));
static int32_t NN_B2[NNUE_OUT];
#endif
#if NNUE_THR
static int nn_wt_bosluk = 0; // bs_ag tehdit ağırlıklarını önbellek satırına hizalarken araya koyduğu bayt sayısı
static const int8_t *nn_wt = 0; // tehdit ağırlıkları: ağ arabelleğinin içinde, kopyalanmaz (arabellek yaşamalı)
static int nn_wt_karisik = 0;   // bs_ag ağırlıkları TH_KARISIK düzeninde yerleştirdi
#define NN_THR_BYTES ((unsigned long)NNUE_THR * NNUE_HT)
#define NN_TACC(p) , (p)->tacc.v
#define NN_TPAR , i16 tacc[2][NNUE_HT]
#define NN_SUM(k, i) (acc[k][i] + ((i) < NNUE_HT ? tacc[k][i] : 0))
#else
#define NN_THR_BYTES 0
#define NN_TACC(p)
#define NN_TPAR
#define NN_SUM(k, i) (acc[k][i])
#endif
// Değerlendirmeye verilen taş bilgisi: taş sayısı, NNUE_VK'de ayrıca bit 8 rakibin, bit 9 sıradaki tarafın veziri var
#if NNUE_VK
#define NN_TASLAR(p) (popcnt((p)->all) | (((p)->bb[PC(QUEEN, (p)->side ^ 1)] != 0) << 8) | (((p)->bb[PC(QUEEN, (p)->side)] != 0) << 9))
#else
#define NN_TASLAR(p) popcnt((p)->all)
#endif
// 50 hamle sayacı: kova b (0..R50_N) = etkin satır sayısı; 0 = sayaç eşiğin altında, değer sayaçsız ağınkiyle aynı.
// Eğiticideki tools/bullet-egitim/src/tehdit.rs ile aynı olmalı.
#define R50_N 8
#define R50_ESIK 14
#define R50_ADIM 10
static inline int r50_kova(int half) {
  int b = half < R50_ESIK ? 0 : (half - R50_ESIK) / R50_ADIM + 1;
  return b > R50_N ? R50_N : b;
}
// NNUE_R50: ağın değeri 50 hamle sayacının kovasına da bağlı, o yüzden değerlendirme önbelleği ve (R50_TT) arama tablosu
// kovaya göre ayrı girdi tutar; sayaç R50_ESIK'in altındayken anahtar değişmez. R50_TT=0 yalnız ölçüm içindir: tablodaki
// durağan değer başka kovadan gelebilir.
#ifndef R50_TT
#define R50_TT NNUE_R50
#endif
static inline U64 r50_anahtar(int half) { return (U64)r50_kova(half) * 0x9E3779B97F4A7C15ULL; }
#if R50_TT
#define TT_ANAHTAR(p) ((p)->key ^ r50_anahtar((p)->half))
#else
#define TT_ANAHTAR(p) ((p)->key)
#endif
static inline int nn_out_bucket(int npieces) {
#if NNUE_VK
  enum { TK = NNUE_OUT / 4 };
  int b = ((npieces & 255) - 2) / ((32 + TK - 1) / TK);
  return (b < 0 ? 0 : b >= TK ? TK - 1 : b) * 4 + (npieces >> 8);
#elif NNUE_OUT == 1
  (void)npieces; return 0;
#else
  int b = (npieces - 2) / ((32 + NNUE_OUT - 1) / NNUE_OUT);
  return b < 0 ? 0 : b >= NNUE_OUT ? NNUE_OUT - 1 : b;
#endif
}

// Kova haritası (aynalanmış yarı tahta: yatay*4 + dosya a..d). CVN2/CVN3'te kova sayısına göre sabit düzen
// (aşağıdaki varsayılan), CVN4'te ağ dosyasından okunur.
static uint8_t KB_MAP[32] = {
#if NNUE_BUCKETS == 4
  0, 0, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3
#elif NNUE_BUCKETS == 2
  0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1
#else
  0
#endif
};
static const uint8_t KB_MAP_V2[32] = {  // CVN2/CVN3 dosyaları için (yukarıdakinin ilk hali)
#if NNUE_BUCKETS == 4
  0, 0, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3
#elif NNUE_BUCKETS == 2
  0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1
#else
  0
#endif
};
// Şah kovası ya da aynası değişebilen derlemelerde (yenileme önbelleği engine.c'de)
#define NN_FINNY (NNUE_BUCKETS > 1 || NNUE_HM)
static int nn_gen = 0; // her ağ yüklemesinde artar: önbellekler eski ağın akümülatörlerini tutmasın
// Bakış açısının şah bağlamı: (kova * 768) | (ayna xor << 16)
static inline int nn_kctx(int persp, int ksq) {
  int s = persp == WHITE ? ksq : (ksq ^ 56);
  int flip = (NNUE_HM && (s & 7) >= 4) ? 7 : 0;
  s ^= flip;
  int b = NNUE_BUCKETS == 1 ? 0 : KB_MAP[(s >> 3) * 4 + (s & 7)];
  return (b * 768) | (flip << 16);
}
static inline int nn_feat(int persp, int pc, int sq, int kc) {
  int c = pc >> 3, t = pc & 7;
  int s = (persp == WHITE ? sq : (sq ^ 56)) ^ (kc >> 16);
  return (kc & 0xFFFF) + ((c == persp ? 0 : 1) * 6 + (t - 1)) * 64 + s;
}

// Yerel x86 derlemeleri: akümülatör güncellemesi ve çıkış katmanı AVX2 (16) ya da AVX-512 (32) int16'lık yazmaçlarla.
// Tamsayı aritmetiği aynı (int16 taşması da sarmalar), yani değerlendirme ve arama skaler yolla bit bit aynıdır.
// NN_VEC: yazmaçtaki int16 sayısı, 0 = skaler/WASM.
#if defined(__AVX512BW__) && !defined(__wasm__) && NNUE_H % 32 == 0
#include <immintrin.h>
#define NN_VEC 32
typedef __m512i nnv;
#define NN_LD(p) _mm512_loadu_si512((const void *)(p))
#define NN_ST(p, v) _mm512_storeu_si512((void *)(p), (v))
#define NN_LD8(p) _mm512_cvtepi8_epi16(_mm256_loadu_si256((const __m256i *)(p)))
#define NN_ADD16 _mm512_add_epi16
#define NN_SUB16 _mm512_sub_epi16
#define NN_MUL16 _mm512_mullo_epi16
#define NN_MADD _mm512_madd_epi16
#define NN_ADD32 _mm512_add_epi32
#define NN_CLIP(v) _mm512_min_epi16(_mm512_max_epi16((v), _mm512_setzero_si512()), _mm512_set1_epi16(NNUE_QA))
#define NN_ZERO _mm512_setzero_si512()
#define NN_HSUM(v) _mm512_reduce_add_epi32(v)
#elif defined(__AVX2__) && !defined(__wasm__) && NNUE_H % 16 == 0
#include <immintrin.h>
#define NN_VEC 16
typedef __m256i nnv;
#define NN_LD(p) _mm256_loadu_si256((const __m256i *)(p))
#define NN_ST(p, v) _mm256_storeu_si256((__m256i *)(p), (v))
#define NN_LD8(p) _mm256_cvtepi8_epi16(_mm_loadu_si128((const __m128i *)(p)))
#define NN_ADD16 _mm256_add_epi16
#define NN_SUB16 _mm256_sub_epi16
#define NN_MUL16 _mm256_mullo_epi16
#define NN_MADD _mm256_madd_epi16
#define NN_ADD32 _mm256_add_epi32
#define NN_CLIP(v) _mm256_min_epi16(_mm256_max_epi16((v), _mm256_setzero_si256()), _mm256_set1_epi16(NNUE_QA))
#define NN_ZERO _mm256_setzero_si256()
static inline int32_t nn_hsum(__m256i s) {
  __m128i h = _mm_add_epi32(_mm256_castsi256_si128(s), _mm256_extracti128_si256(s, 1));
  h = _mm_add_epi32(h, _mm_shuffle_epi32(h, 0x4E));
  h = _mm_add_epi32(h, _mm_shuffle_epi32(h, 0xB1));
  return (int32_t)_mm_cvtsi128_si32(h);
}
#define NN_HSUM(v) nn_hsum(v)
#else
#define NN_VEC 0
#endif
#if NN_VEC
static inline void acc_add(i16 *a, int f) {
  const i16 *w = NN_W1 + f * NNUE_H;
  for (int i = 0; i < NNUE_H; i += NN_VEC) NN_ST(a + i, NN_ADD16(NN_LD(a + i), NN_LD(w + i)));
}
static inline void acc_sub(i16 *a, int f) {
  const i16 *w = NN_W1 + f * NNUE_H;
  for (int i = 0; i < NNUE_H; i += NN_VEC) NN_ST(a + i, NN_SUB16(NN_LD(a + i), NN_LD(w + i)));
}
#else
static inline void acc_add(i16 *a, int f) { const i16 *w = NN_W1 + f * NNUE_H; for (int i = 0; i < NNUE_H; i++) a[i] += w[i]; }
static inline void acc_sub(i16 *a, int f) { const i16 *w = NN_W1 + f * NNUE_H; for (int i = 0; i < NNUE_H; i++) a[i] -= w[i]; }
#endif

// Yazmaçlı yolda tehdit ağırlıkları yüklenirken bir kez karıştırılır (th_apply genişletme karıştırması yapmasın diye): her 2V
// baytlık parçada j. int16'nın alt baytı w[j] ^ 0x80, üst baytı w[j + V]. Akümülatör sırası değişmez.
#if NNUE_THR && NN_VEC && NNUE_HT % (8 * NN_VEC) == 0
#define TH_KARISIK 1
#include <stdlib.h>
static void th_karistir(uint8_t *restrict o, const uint8_t *restrict w, unsigned long n) {
  for (unsigned long b = 0; b < n; b += 2 * NN_VEC) for (int j = 0; j < NN_VEC; j++) { o[b + 2 * j] = w[b + j] ^ 0x80; o[b + 2 * j + 1] = w[b + j + NN_VEC]; }
}
#else
#define TH_KARISIK 0
#endif
#if NNUE_R50
// Tablodan tek ağırlık (düzenden bağımsız): satir = satırın başı, i = nöron
static inline int8_t th_agirlik(unsigned long satir, int i) {
#if TH_KARISIK
  const int j = i & (2 * NN_VEC - 1);
  const uint8_t *w = (const uint8_t *)nn_wt + satir + (i - j);
  return (int8_t)(j < NN_VEC ? w[2 * j] ^ 0x80 : w[2 * (j - NN_VEC) + 1]);
#else
  return nn_wt[satir + i];
#endif
}
#endif

static void nnue_refresh_persp(i16 *a, const uint8_t *board, int persp, int kc) {
  for (int i = 0; i < NNUE_H; i++) a[i] = NN_B1[i];
  for (int s = 0; s < 64; s++) if (board[s]) acc_add(a, nn_feat(persp, board[s], s, kc));
}
static void nnue_refresh_impl(i16 acc[2][NNUE_H], const uint8_t *board, const int *ksq) {
  for (int persp = 0; persp < 2; persp++) nnue_refresh_persp(acc[persp], board, persp, nn_kctx(persp, ksq[persp]));
}
#if NNUE_THR
#define nnue_refresh(p) do { (p)->acc_dirty = 0; if (nnue_on) { nnue_refresh_impl((p)->acc.v, (p)->board, (p)->ksq); th_refresh(p); } } while (0)
#else
#define nnue_refresh(p) do { (p)->acc_dirty = 0; if (nnue_on) nnue_refresh_impl((p)->acc.v, (p)->board, (p)->ksq); } while (0)
#endif

#if NNUE_ACT == 2
#if NN_VEC && NNUE_THR
#define NN_VSUM(k, i) ((i) < NNUE_HT ? NN_ADD16(NN_LD(acc[k] + (i)), NN_LD(tacc[k] + (i))) : NN_LD(acc[k] + (i)))
#elif NN_VEC
#define NN_VSUM(k, i) NN_LD(acc[k] + (i))
#endif
#include "katman.h"
#elif defined(__wasm_simd128__)
#include <wasm_simd128.h>
#if NNUE_THR
#define NN_VSUM(k, i) ((i) < NNUE_HT ? wasm_i16x8_add(wasm_v128_load(acc[k] + (i)), wasm_v128_load(tacc[k] + (i))) : wasm_v128_load(acc[k] + (i)))
#else
#define NN_VSUM(k, i) wasm_v128_load(acc[k] + (i))
#endif
static int nnue_eval_acc(i16 acc[2][NNUE_H] NN_TPAR, int side, int npieces) {
  const int ob = nn_out_bucket(npieces);
  const i16 *w2 = NN_W2 + ob * 2 * NNUE_H;
  const v128_t zero = wasm_i16x8_splat(0), qa = wasm_i16x8_splat(NNUE_QA);
  v128_t s0 = wasm_i32x4_splat(0), s1 = wasm_i32x4_splat(0);
  const int them = side ^ 1;
  for (int i = 0; i < NNUE_H; i += 8) {
    v128_t a = wasm_i16x8_min(wasm_i16x8_max(NN_VSUM(side, i), zero), qa);
    v128_t b = wasm_i16x8_min(wasm_i16x8_max(NN_VSUM(them, i), zero), qa);
#if NNUE_ACT == 1
    // SCReLU: v² · w = (v · w) · v; |v · w| ≤ 255 · 127 sığar (bullet ağırlıkları ±1,98 ile kırpar)
    s0 = wasm_i32x4_add(s0, wasm_i32x4_dot_i16x8(wasm_i16x8_mul(a, wasm_v128_load(w2 + i)), a));
    s1 = wasm_i32x4_add(s1, wasm_i32x4_dot_i16x8(wasm_i16x8_mul(b, wasm_v128_load(w2 + NNUE_H + i)), b));
#else
    s0 = wasm_i32x4_add(s0, wasm_i32x4_dot_i16x8(a, wasm_v128_load(w2 + i)));
    s1 = wasm_i32x4_add(s1, wasm_i32x4_dot_i16x8(b, wasm_v128_load(w2 + NNUE_H + i)));
#endif
  }
  v128_t s = wasm_i32x4_add(s0, s1);
  int64_t sum = (int64_t)wasm_i32x4_extract_lane(s, 0) + wasm_i32x4_extract_lane(s, 1) + wasm_i32x4_extract_lane(s, 2) + wasm_i32x4_extract_lane(s, 3);
#if NNUE_ACT == 1
  sum /= NNUE_QA;
#endif
  int64_t out = sum + NN_B2[ob];
  return (int)(out * NNUE_SCALE / (NNUE_QA * NNUE_QB));
}
#elif NN_VEC
#if NNUE_THR
#define NN_VSUM(k, i) ((i) < NNUE_HT ? NN_ADD16(NN_LD(acc[k] + (i)), NN_LD(tacc[k] + (i))) : NN_LD(acc[k] + (i)))
#else
#define NN_VSUM(k, i) NN_LD(acc[k] + (i))
#endif
// Skaler yolla bit bit aynı: 32 bit toplam (sarmalar dahil), SCReLU'da (int16)(v·w)·v (mullo düşük 16 bit = int16 dönüşümü)
static int nnue_eval_acc(i16 acc[2][NNUE_H] NN_TPAR, int side, int npieces) {
  const int ob = nn_out_bucket(npieces);
  const i16 *w2 = NN_W2 + ob * 2 * NNUE_H;
  nnv s0 = NN_ZERO, s1 = NN_ZERO;
  const int them = side ^ 1;
  for (int i = 0; i < NNUE_H; i += NN_VEC) {
    nnv a = NN_CLIP(NN_VSUM(side, i)), b = NN_CLIP(NN_VSUM(them, i));
#if NNUE_ACT == 1
    s0 = NN_ADD32(s0, NN_MADD(NN_MUL16(a, NN_LD(w2 + i)), a));
    s1 = NN_ADD32(s1, NN_MADD(NN_MUL16(b, NN_LD(w2 + NNUE_H + i)), b));
#else
    s0 = NN_ADD32(s0, NN_MADD(a, NN_LD(w2 + i)));
    s1 = NN_ADD32(s1, NN_MADD(b, NN_LD(w2 + NNUE_H + i)));
#endif
  }
  int64_t s64 = (int32_t)NN_HSUM(NN_ADD32(s0, s1));
#if NNUE_ACT == 1
  s64 /= NNUE_QA;
#endif
  int64_t out = s64 + NN_B2[ob];
  return (int)(out * NNUE_SCALE / (NNUE_QA * NNUE_QB));
}
#else
static int nnue_eval_acc(i16 acc[2][NNUE_H] NN_TPAR, int side, int npieces) {
  const int ob = nn_out_bucket(npieces);
  const i16 *w2 = NN_W2 + ob * 2 * NNUE_H;
  const int them = side ^ 1;
  int32_t sum = 0;
  for (int i = 0; i < NNUE_H; i++) {
    int v = NN_SUM(side, i); v = v < 0 ? 0 : v > NNUE_QA ? NNUE_QA : v;
#if NNUE_ACT == 1
    sum += (int16_t)(v * w2[i]) * v;
#else
    sum += v * w2[i];
#endif
  }
  for (int i = 0; i < NNUE_H; i++) {
    int v = NN_SUM(them, i); v = v < 0 ? 0 : v > NNUE_QA ? NNUE_QA : v;
#if NNUE_ACT == 1
    sum += (int16_t)(v * w2[NNUE_H + i]) * v;
#else
    sum += v * w2[NNUE_H + i];
#endif
  }
  int64_t s64 = sum;
#if NNUE_ACT == 1
  s64 /= NNUE_QA;
#endif
  int64_t out = s64 + NN_B2[ob];
  return (int)(out * NNUE_SCALE / (NNUE_QA * NNUE_QB));
}
#endif

#if NNUE_R50
static i16 NN_R50[R50_N][NNUE_HT] __attribute__((aligned(HIZA))); // [kova - 1]: ilk b satırın toplamı (yüklemede kurulur)
// Sayaç eşiği aşmışsa: satır, tehdit akümülatörünün kopyasına eklenir. Akümülatörler ve önbellekleri sayaçtan habersiz kalır.
static __attribute__((noinline)) int nnue_eval_r50(i16 acc[2][NNUE_H] NN_TPAR, int side, int npieces, int b) {
  i16 t[2][NNUE_HT] __attribute__((aligned(HIZA)));
  const i16 *r = NN_R50[b - 1];
  for (int k = 0; k < 2; k++) for (int i = 0; i < NNUE_HT; i++) t[k][i] = (i16)(tacc[k][i] + r[i]);
  return nnue_eval_acc(acc, t, side, npieces);
}
#define NN_DEGER(p) (__builtin_expect((p)->half >= R50_ESIK, 0) ? nnue_eval_r50((p)->acc.v NN_TACC(p), (p)->side, NN_TASLAR(p), r50_kova((p)->half)) \
                                                              : nnue_eval_acc((p)->acc.v NN_TACC(p), (p)->side, NN_TASLAR(p)))
#else
#define NN_DEGER(p) nnue_eval_acc((p)->acc.v NN_TACC(p), (p)->side, NN_TASLAR(p))
#endif

// Ağı bayt dizisinden yükler; başarıda 1. "CVN1": int32 H (kova 1, ayna yok); "CVN2": int32 H, int32 kova, int32 ayna;
// "CVN3": CVN2 + int32 çıkış kovası + int32 aktivasyon; "CVN4": CVN3 + uint8 şah kovası haritası[32]; "CVN5": CVN4 + int32 tehdit sayısı + int32 HT. Derlemedeki NNUE_* ayarlarıyla uyuşmayan ağ reddedilir.
static int nnue_load(const uint8_t *buf, int len) {
  if (len < 8 || buf[0] != 'C' || buf[1] != 'V' || buf[2] != 'N' || buf[3] < '1' || buf[3] > '7') return 0;
  int ver = buf[3] - '0';
#define RD32(o) (int32_t)(buf[o] | (buf[(o) + 1] << 8) | (buf[(o) + 2] << 16) | ((uint32_t)buf[(o) + 3] << 24))
  int h = RD32(4);
  int b = 1, hm = 0, ob = 1, act = 0, off = 8;
  if (ver >= 2) { if (len < 16) return 0; b = RD32(8); hm = RD32(12); off = 16; }
  if (ver >= 3) { if (len < 24) return 0; ob = RD32(16); act = RD32(20); off = 24; }
  if (ver >= 4) off = 56;
  int thr = 0;
  if (ver >= 5) { if (len < 64) return 0; thr = RD32(56); if (RD32(60) != NNUE_HT) return 0; off = 64; }
  if (ver >= 6) { if (len < 128) return 0; off = 128; }
  if ((ver == 7 ? RD32(72) : 0) != (NNUE_PP | NNUE_VK << 1 | NNUE_R50 << 2)) return 0;
#if NNUE_ACT == 2
  if (ver < 6 || RD32(64) != NNUE_K1 || RD32(68) != NNUE_K2) return 0;
#else
  if (ver == 6) return 0;
#endif
#undef RD32
#if NNUE_ACT == 2
  int need = off + 2 * (NNUE_IN * NNUE_H + NNUE_H) + (int)KT_BYTES + (int)NN_THR_BYTES;
#else
  int need = off + 2 * (NNUE_IN * NNUE_H + NNUE_H + NNUE_OUT * 2 * NNUE_H) + 4 * NNUE_OUT + (int)NN_THR_BYTES;
#endif
  if (thr != NNUE_THR || h != NNUE_H || b != NNUE_BUCKETS || hm != NNUE_HM || ob != NNUE_OUT || act != NNUE_ACT || len < need) return 0;
  if (ver >= 4) {
    if (NNUE_BUCKETS > 1 && !NNUE_HM) return 0;
    for (int i = 0; i < 32; i++) if (buf[24 + i] >= NNUE_BUCKETS) return 0;
    for (int i = 0; i < 32; i++) KB_MAP[i] = buf[24 + i];
  } else {
    if (NNUE_BUCKETS != 1 && NNUE_BUCKETS != 2 && NNUE_BUCKETS != 4) return 0;
    for (int i = 0; i < 32; i++) KB_MAP[i] = KB_MAP_V2[i];
  }
  nn_gen++;
  const uint8_t *q = buf + off;
#if BUYUK_SAYFA
  NN_W1 = (const i16 *)q; q += 2 * NNUE_IN * NNUE_H;
#else
  for (int i = 0; i < NNUE_IN * NNUE_H; i++, q += 2) NN_W1[i] = (i16)(q[0] | (q[1] << 8));
#endif
  for (int i = 0; i < NNUE_H; i++, q += 2) NN_B1[i] = (i16)(q[0] | (q[1] << 8));
#if NNUE_ACT == 2
  q = kt_load(q);
#else
  for (int i = 0; i < NNUE_OUT * 2 * NNUE_H; i++, q += 2) NN_W2[i] = (i16)(q[0] | (q[1] << 8));
  for (int k = 0; k < NNUE_OUT; k++, q += 4) NN_B2[k] = (int32_t)(q[0] | (q[1] << 8) | (q[2] << 16) | ((uint32_t)q[3] << 24));
#endif
#if NNUE_THR
#if TH_KARISIK
  static uint8_t *kopya = 0; // ağ olduğu yerde okunuyorsa karışık düzen için ayrı kopya
  free(kopya); kopya = 0;
  if (!nn_wt_karisik) {
    if (!(kopya = malloc(NN_THR_BYTES + 64))) return 0;
    uint8_t *h = (uint8_t *)(((uintptr_t)kopya + 63) & ~(uintptr_t)63);
    th_karistir(h, q, NN_THR_BYTES); nn_wt = (const int8_t *)h;
  } else
#endif
  nn_wt = (const int8_t *)q + nn_wt_bosluk;
#endif
#if NNUE_R50
  for (int b = 0; b < R50_N; b++) for (int i = 0; i < NNUE_HT; i++)
    NN_R50[b][i] = (i16)((b ? NN_R50[b - 1][i] : 0) + th_agirlik((unsigned long)(NNUE_THR - R50_N + b) * NNUE_HT, i));
#endif
  nnue_on = 1;
  return 1;
}
