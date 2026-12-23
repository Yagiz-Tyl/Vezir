// Çok katmanlı çıkış (NNUE_ACT = 2, "CVN6"): bakış başına (a[i] · a[i + H/2]) çarpımı → u8 → K1 (tamsayı) → K2 → 1 (kayan nokta).
//   x[i] = (kırp(a[i]) · kırp(a[i + H/2])) >> 9   (0..127; iki bakış peş peşe, toplam H girdi)
//   s[j] = Σ x[i] · W1L[kova][j][i] (int8, QB = 64) → y = s · 512 / (255² · 64) + sapma; girdiler y ve y², [0, 1]'e kırpılır
//   z = kırp(sapma + Σ y · W2L), sonuç = sapma + Σ z · W3L; değerlendirme = sonuç · NNUE_SCALE
// Kayan nokta adımlarında işlem sırası sabittir ve çarp-topla birleştirilmez: her derlemede (AVX2, AVX-512, WASM) aynı sonuç.
// Dosyada (CVN5 başlığından sonra): int32 K1, int32 K2, 56 bayt boş; W1, B1; int8 [kova·K1][H]; float sapma [kova][K1];
//   float [kova·K2][2·K1], sapma [kova][K2]; float [kova][K2], sapma [kova]; en sonda tehdit ağırlıkları.
#ifndef KATMAN_H
#define KATMAN_H
#ifndef NNUE_K1
#define NNUE_K1 16
#endif
#ifndef NNUE_K2
#define NNUE_K2 32
#endif
#if NNUE_K1 != 16 || NNUE_K2 % 16 || NNUE_H % 128
#error "katman.h: K1 = 16, K2 16'nın katı, H 128'in katı olmalı"
#endif
static int8_t KT_W1[NNUE_OUT][NNUE_H / 4][NNUE_K1][4] __attribute__((aligned(64)));
static float KT_B1[NNUE_OUT][NNUE_K1] __attribute__((aligned(64)));
static float KT_W2[NNUE_OUT][2 * NNUE_K1][NNUE_K2] __attribute__((aligned(64)));
static float KT_B2[NNUE_OUT][NNUE_K2] __attribute__((aligned(64)));
static float KT_W3[NNUE_OUT][NNUE_K2] __attribute__((aligned(64)));
static float KT_B3[NNUE_OUT];
#define KT_BYTES ((unsigned long)NNUE_OUT * (NNUE_K1 * NNUE_H + 4 * (NNUE_K1 + 2 * NNUE_K1 * NNUE_K2 + 2 * NNUE_K2 + 1)))

static const uint8_t *kt_f32(float *d, const uint8_t *q, int n) {
  for (int i = 0; i < n; i++, q += 4) { union { uint32_t u; float f; } x; x.u = q[0] | (q[1] << 8) | (q[2] << 16) | ((uint32_t)q[3] << 24); d[i] = x.f; }
  return q;
}
static const uint8_t *kt_load(const uint8_t *q) {
  for (int k = 0; k < NNUE_OUT; k++) for (int j = 0; j < NNUE_K1; j++) for (int i = 0; i < NNUE_H; i++) KT_W1[k][i / 4][j][i % 4] = (int8_t)*q++;
  q = kt_f32(KT_B1[0], q, NNUE_OUT * NNUE_K1);
  for (int k = 0; k < NNUE_OUT; k++) for (int j = 0; j < NNUE_K2; j++) for (int i = 0; i < 2 * NNUE_K1; i++) q = kt_f32(&KT_W2[k][i][j], q, 1);
  q = kt_f32(KT_B2[0], q, NNUE_OUT * NNUE_K2);
  q = kt_f32(KT_W3[0], q, NNUE_OUT * NNUE_K2);
  return kt_f32(KT_B3, q, NNUE_OUT);
}

static void kt_carpim(uint8_t *x, i16 acc[2][NNUE_H] NN_TPAR, int side) {
  for (int p = 0; p < 2; p++, x += NNUE_H / 2) {
    const int k = side ^ p;
#if NN_VEC == 32
    for (int i = 0; i < NNUE_H / 2; i += 32) {
      __m512i a = NN_CLIP(NN_VSUM(k, i)), b = NN_CLIP(NN_VSUM(k, i + NNUE_H / 2));
      _mm256_store_si256((__m256i *)(x + i), _mm512_cvtepi16_epi8(_mm512_srli_epi16(_mm512_mullo_epi16(a, b), 9)));
    }
#elif NN_VEC == 16
    for (int i = 0; i < NNUE_H / 2; i += 32) {
      __m256i a = NN_CLIP(NN_VSUM(k, i)), b = NN_CLIP(NN_VSUM(k, i + NNUE_H / 2));
      __m256i c = NN_CLIP(NN_VSUM(k, i + 16)), d = NN_CLIP(NN_VSUM(k, i + 16 + NNUE_H / 2));
      a = _mm256_srli_epi16(_mm256_mullo_epi16(a, b), 9); c = _mm256_srli_epi16(_mm256_mullo_epi16(c, d), 9);
      _mm256_store_si256((__m256i *)(x + i), _mm256_permute4x64_epi64(_mm256_packus_epi16(a, c), 0xD8));
    }
#else
    for (int i = 0; i < NNUE_H / 2; i++) {
      int a = (i16)NN_SUM(k, i), b = (i16)NN_SUM(k, i + NNUE_H / 2);
      a = a < 0 ? 0 : a > NNUE_QA ? NNUE_QA : a; b = b < 0 ? 0 : b > NNUE_QA ? NNUE_QA : b;
      x[i] = (uint8_t)((a * b) >> 9);
    }
#endif
  }
}
static void kt_ilk(int32_t *s, const uint8_t *x, int ob) {
#if NN_VEC == 32
  __m512i t0 = _mm512_setzero_si512(), t1 = t0;
  for (int i = 0; i < NNUE_H / 4; i += 16) {
    __m512i v = _mm512_load_si512((const void *)(x + 4 * i));
    unsigned m = _mm512_test_epi32_mask(v, v);
    while (m) { // sıfır dörtlüler atlanır
      int c = i + __builtin_ctz(m); m &= m - 1;
      __m512i g = _mm512_set1_epi32(((const int32_t *)(const void *)x)[c]), w = _mm512_load_si512((const void *)KT_W1[ob][c]);
#ifdef __AVX512VNNI__
      t0 = _mm512_dpbusd_epi32(t0, g, w);
#else
      t0 = _mm512_add_epi32(t0, _mm512_madd_epi16(_mm512_maddubs_epi16(g, w), _mm512_set1_epi16(1)));
#endif
      if (!m) break;
      c = i + __builtin_ctz(m); m &= m - 1;
      g = _mm512_set1_epi32(((const int32_t *)(const void *)x)[c]); w = _mm512_load_si512((const void *)KT_W1[ob][c]);
#ifdef __AVX512VNNI__
      t1 = _mm512_dpbusd_epi32(t1, g, w);
#else
      t1 = _mm512_add_epi32(t1, _mm512_madd_epi16(_mm512_maddubs_epi16(g, w), _mm512_set1_epi16(1)));
#endif
    }
  }
  _mm512_storeu_si512((void *)s, _mm512_add_epi32(t0, t1));
#elif NN_VEC == 16
  __m256i t0 = _mm256_setzero_si256(), t1 = t0;
  const __m256i bir = _mm256_set1_epi16(1);
  for (int i = 0; i < NNUE_H / 4; i += 8) {
    __m256i v = _mm256_load_si256((const __m256i *)(x + 4 * i));
    unsigned m = 0xFF & ~(unsigned)_mm256_movemask_ps(_mm256_castsi256_ps(_mm256_cmpeq_epi32(v, _mm256_setzero_si256())));
    for (; m; m &= m - 1) {
      int c = i + __builtin_ctz(m);
      __m256i g = _mm256_set1_epi32(((const int32_t *)(const void *)x)[c]);
      const __m256i *w = (const __m256i *)KT_W1[ob][c];
      t0 = _mm256_add_epi32(t0, _mm256_madd_epi16(_mm256_maddubs_epi16(g, _mm256_load_si256(w)), bir));
      t1 = _mm256_add_epi32(t1, _mm256_madd_epi16(_mm256_maddubs_epi16(g, _mm256_load_si256(w + 1)), bir));
    }
  }
  _mm256_storeu_si256((__m256i *)s, t0); _mm256_storeu_si256((__m256i *)(s + 8), t1);
#else
  for (int j = 0; j < NNUE_K1; j++) s[j] = 0;
  for (int i = 0; i < NNUE_H; i += 4) {
    if (!(x[i] | x[i + 1] | x[i + 2] | x[i + 3])) continue;
    for (int j = 0; j < NNUE_K1; j++) { const int8_t *w = KT_W1[ob][i / 4][j]; s[j] += x[i] * w[0] + x[i + 1] * w[1] + x[i + 2] * w[2] + x[i + 3] * w[3]; }
  }
#endif
}
static int nnue_eval_acc(i16 acc[2][NNUE_H] NN_TPAR, int side, int npieces) {
#ifdef __clang__
#pragma clang fp contract(off)
#endif
  const int ob = nn_out_bucket(npieces);
  uint8_t x[NNUE_H] __attribute__((aligned(64)));
  int32_t s[NNUE_K1] __attribute__((aligned(64)));
  float y[2 * NNUE_K1] __attribute__((aligned(64))), z[NNUE_K2] __attribute__((aligned(64))), t[16] __attribute__((aligned(64)));
#if NNUE_THR
  kt_carpim(x, acc, tacc, side);
#else
  kt_carpim(x, acc, side);
#endif
  kt_ilk(s, x, ob);
  for (int j = 0; j < NNUE_K1; j++) {
    float v = (float)s[j] * (512.0f / (255.0f * 255.0f * 64.0f));
    v = v + KT_B1[ob][j];
    float u = v * v;
    y[j] = v < 0.0f ? 0.0f : v > 1.0f ? 1.0f : v;
    y[NNUE_K1 + j] = u > 1.0f ? 1.0f : u;
  }
  for (int j = 0; j < NNUE_K2; j++) z[j] = KT_B2[ob][j];
  for (int i = 0; i < 2 * NNUE_K1; i++) {
    const float g = y[i], *w = KT_W2[ob][i];
    for (int j = 0; j < NNUE_K2; j++) { float c = g * w[j]; z[j] = z[j] + c; }
  }
  for (int j = 0; j < 16; j++) t[j] = 0.0f;
  for (int i = 0; i < NNUE_K2; i += 16) for (int j = 0; j < 16; j++) {
    float v = z[i + j]; v = v < 0.0f ? 0.0f : v > 1.0f ? 1.0f : v;
    float c = v * KT_W3[ob][i + j]; t[j] = t[j] + c;
  }
  for (int n = 8; n; n >>= 1) for (int j = 0; j < n; j++) t[j] = t[j] + t[j + n];
  float o = (t[0] + KT_B3[ob]) * (float)NNUE_SCALE;
  if (!(o > -20000.0f)) o = -20000.0f; else if (o > 20000.0f) o = 20000.0f;
  return (int)o;
}
#endif
