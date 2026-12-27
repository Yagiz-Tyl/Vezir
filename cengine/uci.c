// Vezir UCI motoru (yerel, çok iş parçacıklı): Cute Chess, Arena, CCRL testleri gibi UCI arayüzleriyle oynar.
// Derleme: cengine/build-uci.sh (Linux ve Windows .exe; NNUE ağı dosyanın içine gömülür).
// Ana iş parçacığı komutları işler ve arar; okuyucu iş parçacığı arama sırasında "stop", "ponderhit",
// "isready" ve "quit" komutlarını hemen karşılar (engine.c'deki ext_stop / ext_deadline ile).
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <pthread.h>
#ifndef BUYUK_SAYFA
#define BUYUK_SAYFA 1
#endif
#include "engine.c"
#ifdef _WIN32
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#else
#include <fcntl.h>
#include <sys/mman.h>
#include <sys/stat.h>
#include <unistd.h>
#endif
#include "gen/uci-net.h" // uci_net[], uci_net_len (build-uci.sh üretir)
#if BUYUK_SAYFA
#include "buyuk-sayfa.h"
#endif

// SURE_PLAN (aday, kapalı): 1 = hamle sayısına FEN'deki sayaç eklenir (açılış FEN'le verilince plan 1. hamleden başlıyordu);
//   2 = ayrıca daha düz pay eğrisi (hamle 9'da ~%3,4, 20'de ~%3,8, 40'ta ~%4,3; bugünkü %2,5 / %3,7 / %4,9).
#ifndef SURE_PLAN
#define SURE_PLAN 0
#endif

#define VERSION "Vezir 2026.12"
#define AUTHOR "Yagiz-Tyl (github.com/Yagiz-Tyl/vezir)"

static pthread_mutex_t out_mx = PTHREAD_MUTEX_INITIALIZER;
static void out(const char *fmt, ...) __attribute__((format(printf, 1, 2)));
#include <stdarg.h>
static void out(const char *fmt, ...) {
  va_list ap; va_start(ap, fmt);
  pthread_mutex_lock(&out_mx);
  vprintf(fmt, ap); fputc('\n', stdout); fflush(stdout);
  pthread_mutex_unlock(&out_mx);
  va_end(ap);
}

static void print_info(int d, int k, int mate, int v, double n, double t, int l) {
  (void)k; (void)l;
  out("info depth %d score %s %d nodes %.0f time %.0f nps %.0f pv %s", d, mate ? "mate" : "cp", v, n, t, n * 1000 / (t < 1 ? 1 : t), pv_text);
}

// ---- Komut kuyruğu (okuyucu → ana iş parçacığı)
#define QMAX 256
static char *queue_[QMAX];
static int q_head = 0, q_len = 0;
static pthread_mutex_t q_mx = PTHREAD_MUTEX_INITIALIZER;
static pthread_cond_t q_cv = PTHREAD_COND_INITIALIZER;
static volatile int searching = 0, pondering = 0, infinite_ = 0, waiting_release = 0, quitting = 0;
static int go_bekleyen = 0, erken_dur = 0, erken_vur = 0; // kuyrukta başlamamış "go" sayısı; o sırada gelen "stop" / "ponderhit"
static double ponder_budget = 0, ponder_started = 0, ponder_soft = 0, s_start_main = 0;

static void push_line(const char *s) {
  pthread_mutex_lock(&q_mx);
  // Kuyruk doluysa (toplu girişte, ör. dosyadan yüzlerce komut) satır atılmaz, yer açılana dek beklenir;
  // önceden fazlası sessizce atılıyordu ve sondaki "quit" kaybolunca motor kapanmıyordu.
  while (q_len >= QMAX) pthread_cond_wait(&q_cv, &q_mx);
  queue_[(q_head + q_len) % QMAX] = strdup(s); q_len++;
  pthread_cond_broadcast(&q_cv);
  pthread_mutex_unlock(&q_mx);
}
static char *pop_line(void) {
  pthread_mutex_lock(&q_mx);
  while (q_len == 0) pthread_cond_wait(&q_cv, &q_mx);
  char *s = queue_[q_head]; q_head = (q_head + 1) % QMAX; q_len--;
  pthread_cond_broadcast(&q_cv);
  pthread_mutex_unlock(&q_mx);
  return s;
}
static int starts(const char *s, const char *w) { size_t n = strlen(w); return !strncmp(s, w, n) && (s[n] == 0 || s[n] == ' '); }

/** Rakibin süresinde düşünme isabeti: normal bütçeden önceden düşünülen süre düşülür, en az %20'si (bottaki kural). */
static double ponderhit_extra(double budget, double pondered) {
  double e = budget - pondered;
  if (e > budget) e = budget;
  if (e < budget * 0.2) e = budget * 0.2;
  return e;
}

static void *reader(void *arg) {
  (void)arg;
  char line[16384];
  while (fgets(line, sizeof line, stdin)) {
    line[strcspn(line, "\r\n")] = 0;
    char *s = line; while (*s == ' ' || *s == '\t') s++;
    pthread_mutex_lock(&q_mx);
    int busy = searching;
    if (busy && starts(s, "stop")) { ext_stop = 1; pondering = 0; infinite_ = 0; pthread_cond_broadcast(&q_cv); pthread_mutex_unlock(&q_mx); continue; }
    if (busy && starts(s, "ponderhit")) {
      if (pondering) { pondering = 0; ext_deadline = host_now() + ponderhit_extra(ponder_budget, host_now() - ponder_started); if (ponder_soft > 0) ext_soft_ms = host_now() - s_start_main + ponderhit_extra(ponder_soft, host_now() - ponder_started); }
      pthread_cond_broadcast(&q_cv); pthread_mutex_unlock(&q_mx); continue;
    }
    if (!busy && go_bekleyen && starts(s, "stop")) { erken_dur = 1; pthread_mutex_unlock(&q_mx); continue; }
    if (!busy && go_bekleyen && starts(s, "ponderhit")) { erken_vur = 1; pthread_mutex_unlock(&q_mx); continue; }
    if (starts(s, "go")) go_bekleyen++;
    if (busy && starts(s, "isready")) { pthread_mutex_unlock(&q_mx); out("readyok"); continue; }
    if (starts(s, "quit")) { quitting = 1; ext_stop = 1; pondering = 0; infinite_ = 0; pthread_cond_broadcast(&q_cv); }
    pthread_mutex_unlock(&q_mx);
    push_line(s);
    if (quitting) return 0;
  }
  push_line("quit"); // giriş kapandı
  return 0;
}

// ---- Seçenekler ve durum
static int opt_threads = 1, opt_overhead = 50, opt_ponder = 0, opt_tm_new = 1, opt_contempt = 0;
static char pos_fen[256] = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
static char *pos_moves = 0; // boşlukla ayrılmış UCI hamleleri
static int pos_ply = 0;
#if SURE_PLAN
static int fen_ply = 0; // FEN'deki hamle sayacından: konum verilmeden önce oynanmış yarım hamle
#endif

static void set_position(const char *s) {
  const char *p = s + 8; while (*p == ' ') p++;
  if (starts(p, "startpos")) { strcpy(pos_fen, "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"); p += 8; }
  else if (starts(p, "fen")) {
    p += 3; while (*p == ' ') p++;
    const char *e = strstr(p, " moves");
    size_t n = e ? (size_t)(e - p) : strlen(p); if (n >= sizeof pos_fen) n = sizeof pos_fen - 1;
    memcpy(pos_fen, p, n); pos_fen[n] = 0; p += n;
  }
  free(pos_moves); pos_moves = 0; pos_ply = 0;
#if SURE_PLAN
  { int n = 0; char yan = 'w'; fen_ply = sscanf(pos_fen, "%*s %c %*s %*s %*d %d", &yan, &n) == 2 && n > 0 && n < 1000 ? (n - 1) * 2 + (yan == 'b') : 0; }
#endif
  const char *m = strstr(p, "moves");
  if (m) {
    m += 5; while (*m == ' ') m++;
    pos_moves = strdup(m);
    for (const char *c = m; *c; ) { while (*c == ' ') c++; if (!*c) break; pos_ply++; while (*c && *c != ' ') c++; }
  }
}
#if SURE_PLAN
#define FEN_PLY fen_ply
#else
#define FEN_PLY 0
#endif
static int load_root(void) {
  snprintf(io_buf, sizeof io_buf, "%s|%s", pos_fen, pos_moves ? pos_moves : "");
  return cv_set_position();
}

/** Hamle başına süre (ms): botun thinkTime kuralı + movestogo desteği. */
static double think_time(double remaining, double inc, int ply, int movestogo) {
  double movesLeft = 40 - ply / 4; if (movesLeft < 25) movesLeft = 25;
  if (movestogo > 0 && movestogo + 1 < movesLeft) movesLeft = movestogo + 1;
  double t = remaining / movesLeft + inc * 0.75 - opt_overhead;
  if (movestogo != 1 && t > remaining * 0.1) t = remaining * 0.1;
  if (movestogo == 1 && t > remaining * 0.5) t = remaining * 0.5;
  if (remaining < 20000) { double t2 = remaining / 40 + inc * 0.5 - opt_overhead; if (t2 < t) t = t2; }
  return t < 10 ? 10 : t;
}
#if TM2
#include <math.h>
#ifndef PLAN_A // yumuşak pay = (A − B·e^(−C·hamle))·kalan + ART·artış (A, B on binde; C on binde; ART yüzde)
#if SURE_PLAN >= 2
#define PLAN_A 460
#define PLAN_B 170
#define PLAN_C 400
#else
#define PLAN_A 594
#define PLAN_B 492
#define PLAN_C 386
#endif
#endif
#ifndef PLAN_ART
#define PLAN_ART 75
#endif
/**
 * TM2 süre planı (bottaki timePlan "tm2" ile aynı): yumuşak pay hamle sayısıyla büyür (1. hamlede kalanın ~%1'i,
 * 20.'de ~%3,7, 40.'ta ~%5), arama bunu iterasyon sonunda 0,4–4 kat ölçekler (search.h TM2, SURE_SERT). Artışsız oyunda ufuk
 * 30 + hamle/2 hamle, sert sınır yumuşağın 3 katı; artışlı oyunda SURE_SERT. Hepsinde en çok kalan sürenin %40'ı.
 */
static void time_plan_new(double remaining, double inc, int ply, int movestogo, double *soft, double *hard) {
  double avail = remaining - opt_overhead; if (avail < 1) avail = 1;
  double fm = ply / 2 + 1;
  double s = (PLAN_A * 1e-4 - PLAN_B * 1e-4 * exp(-PLAN_C * 1e-4 * fm)) * avail + PLAN_ART / 100.0 * inc;
#if SURE_SERT
  if (inc > 0) s *= SERT_PAY / 100.0;
#endif
  if (movestogo > 0) { double c = avail / (movestogo + 1) + 0.75 * inc; if (c < s || movestogo <= 2) s = c; }
  if (inc <= 0) { double c = avail / (30 + fm / 2); if (c < s) s = c; }
  double h = avail * (movestogo == 1 ? 0.8 : 0.4);
#if SURE_SERT
  if (inc > 0 && movestogo != 1) {
    double k3 = s * 3, uz = s * SERT_KAT / 10.0, cap = avail * SERT_SAAT / 100.0;
    if (uz > cap) uz = cap;
    if (uz < k3) uz = k3;
    if (h > uz) h = uz;
  } else
#endif
  if (h > s * 3) h = s * 3; // iterasyon taşmasını sınırla (çarpan en çok 2,5)
  if (s > avail * 0.4) s = avail * 0.4;
  if (s < 10) s = 10;
  if (h < s) h = s;
  *soft = s; *hard = h;
}
#else
/** Yeni süre planı (bottaki timePlan "new" ile aynı): yumuşak sınır + sert sınır. */
static void time_plan_new(double remaining, double inc, int ply, int movestogo, double *soft, double *hard) {
  double movesLeft = 35 - ply / 5; if (movesLeft < 20) movesLeft = 20;
  if (movestogo > 0 && movestogo + 1 < movesLeft) movesLeft = movestogo + 1;
  double s = remaining / movesLeft + inc * 0.8 - opt_overhead;
  if (remaining < 20000) { double s2 = remaining / 30 + inc * 0.6 - opt_overhead; if (s2 < s) s = s2; }
  if (s < 20) s = 20;
  double h = s * 2.5, cap = remaining * (movestogo == 1 ? 0.6 : 0.25) - opt_overhead;
  if (h > cap) h = cap;
  if (h < 30) h = 30;
  if (s > h) s = h;
  *soft = s; *hard = h;
}
#endif

static double num_after(const char *s, const char *key, double def) {
  size_t n = strlen(key);
  for (const char *p = s; (p = strstr(p, key)); p += n)
    if ((p == s || p[-1] == ' ') && (p[n] == ' ')) return atof(p + n + 1);
  return def;
}

static void go(const char *s) {
  if (!load_root()) {
    pthread_mutex_lock(&q_mx); go_bekleyen--; erken_dur = erken_vur = 0; pthread_mutex_unlock(&q_mx);
    out("info string gecersiz konum"); out("bestmove 0000"); return;
  }
  int white = root_pos.side == 0;
  double wtime = num_after(s, "wtime", -1), btime = num_after(s, "btime", -1);
  double winc = num_after(s, "winc", 0), binc = num_after(s, "binc", 0);
  int movestogo = (int)num_after(s, "movestogo", 0);
  double movetime = num_after(s, "movetime", -1);
  double softtime = num_after(s, "softtime", -1); // Vezir'e özel: movetime ile birlikte yumuşak sınır (bot kullanır)
  int depth = (int)num_after(s, "depth", 64);
  double nodes = num_after(s, "nodes", 0);
  int isPonder = strstr(s, " ponder") || !strncmp(s, "go ponder", 9);
  int isInf = strstr(s, "infinite") != 0;
  double rem = white ? wtime : btime, inc = white ? winc : binc;
  double budget, soft = 0;
  if (movetime > 0) { budget = movetime - opt_overhead; if (softtime > 0) soft = softtime - opt_overhead > 1 ? softtime - opt_overhead : 1; }
  else if (rem < 0) budget = 1e18;
  else if (opt_tm_new) time_plan_new(rem, inc, pos_ply + FEN_PLY, movestogo, &soft, &budget);
  else budget = think_time(rem, inc, pos_ply, movestogo);
  if (budget < 1) budget = 1;

  pthread_mutex_lock(&q_mx);
  go_bekleyen--;
  if (erken_vur) { erken_vur = 0; isPonder = 0; } // tahmin arama başlamadan tuttu: sıradan arama
  ext_stop = 0; ext_deadline = 1e300;
  cv_set_soft(isPonder || isInf ? 0 : soft);
  cv_set_contempt(opt_contempt);
  pondering = isPonder; infinite_ = isInf;
  ponder_budget = budget; ponder_soft = soft; ponder_started = s_start_main = host_now();
  searching = 1;
  if (erken_dur || (quitting && (isPonder || isInf))) { erken_dur = 0; ext_stop = 1; pondering = infinite_ = 0; }
  pthread_mutex_unlock(&q_mx);

  // Vezir'e özel: "excludemoves m1 m2 ..." (komutun sonunda) kökte aranmayacak hamleler (bot: tabloya göre kaybettirenler, tekrar)
  io_buf[0] = 0;
  const char *ex = strstr(s, " excludemoves ");
  if (ex) { strncpy(io_buf, ex + 14, sizeof io_buf - 1); io_buf[sizeof io_buf - 1] = 0; }
  double mt = (isPonder || isInf) ? 1e18 : budget;
  cv_search(mt, depth < 1 ? 1 : depth > 64 ? 64 : depth, nodes, 1);
  char best[16]; strncpy(best, io_buf, sizeof best - 1); best[sizeof best - 1] = 0;
  char ponder[16] = "";
  { // PV'nin ikinci hamlesi: rakibin beklenen cevabı
    const char *p = pv_text; size_t bl = strlen(best);
    if (bl && !strncmp(p, best, bl) && p[bl] == ' ') { p += bl + 1; size_t n = strcspn(p, " "); if (n > 0 && n < sizeof ponder) { memcpy(ponder, p, n); ponder[n] = 0; } }
  }
  // "go infinite" / "go ponder" erken biterse (mat bulundu, en büyük derinlik) bestmove ancak stop/ponderhit ile verilir
  pthread_mutex_lock(&q_mx);
  while ((infinite_ || pondering) && !ext_stop && !quitting) pthread_cond_wait(&q_cv, &q_mx);
  searching = 0;
  pthread_mutex_unlock(&q_mx);
  if (!best[0]) out("bestmove 0000");
  else if (ponder[0]) out("bestmove %s ponder %s", best, ponder);
  else out("bestmove %s", best);
}

// Dosyayı salt okunur eşler: tehdit ağırlıkları yerinde kullanılır ve aynı ağı açan süreçler (maçlarda 10 tane) belleği
// ve önbelleği paylaşır. Eşleme bilerek kapatılmaz (önceki ağın ağırlıkları hâlâ kullanılıyor olabilir).
static const uint8_t *map_file(const char *path, int *len) {
#ifdef _WIN32
  HANDLE f = CreateFileA(path, GENERIC_READ, FILE_SHARE_READ, 0, OPEN_EXISTING, 0, 0);
  if (f == INVALID_HANDLE_VALUE) return 0;
  LARGE_INTEGER n; HANDLE h = GetFileSizeEx(f, &n) && n.QuadPart > 0 && n.QuadPart < 0x7fffffff ? CreateFileMappingA(f, 0, PAGE_READONLY, 0, 0, 0) : 0;
  CloseHandle(f);
  if (!h) return 0;
  const uint8_t *m = MapViewOfFile(h, FILE_MAP_READ, 0, 0, 0);
  CloseHandle(h);
  *len = (int)n.QuadPart;
  return m;
#else
  int f = open(path, O_RDONLY); struct stat st;
  if (f < 0) return 0;
  void *m = !fstat(f, &st) && st.st_size > 0 && st.st_size < 0x7fffffff ? mmap(0, (size_t)st.st_size, PROT_READ, MAP_SHARED, f, 0) : MAP_FAILED;
  close(f);
  if (m == MAP_FAILED) return 0;
  *len = (int)st.st_size;
  return m;
#endif
}

#if BUYUK_SAYFA
static int bs_tt, bs_td, bs_net, bs_ortak; // büyük sayfa alınabildi mi (tablo, arama tabloları, ağ)
#endif
// Ağı (varsa büyük sayfalı belleğe alarak) yükler
static int net_yukle(const uint8_t *buf, int len) {
#if BUYUK_SAYFA
  buf = bs_ag(buf, len, &bs_net);
#endif
  return net_load_from(buf, len);
}

/** Ağsız (gömülü ağı boş) derlemede exe'nin yanındaki vezir-ag.nnue yüklenir; bot kopyası böyle küçük kalır. */
static int yandaki_ag(void) {
  char yol[1100]; int n = 0;
#ifdef _WIN32
  DWORD k = GetModuleFileNameA(0, yol, 1024);
  if (k == 0 || k >= 1024) return 0;
#else
  ssize_t k = readlink("/proc/self/exe", yol, 1023);
  if (k <= 0) return 0;
#endif
  yol[k] = 0;
  char *a = strrchr(yol, '/'), *b = strrchr(yol, '\\');
  if (b > a) a = b;
  if (!a) return 0;
  strcpy(a + 1, "vezir-ag.nnue");
  const uint8_t *m = map_file(yol, &n);
  return m && net_yukle(m, n);
}

static void setoption(const char *s) {
  const char *n = strstr(s, "name "), *v = strstr(s, " value ");
  if (!n) return;
  n += 5;
  char name[64]; size_t len = v ? (size_t)(v - n) : strlen(n); if (len >= sizeof name) len = sizeof name - 1;
  memcpy(name, n, len); name[len] = 0;
  for (char *c = name; *c; c++) if (*c >= 'A' && *c <= 'Z') *c += 32;
  const char *val = v ? v + 7 : "";
  if (!strcmp(name, "threads")) { opt_threads = atoi(val); cv_set_threads(opt_threads); }
  else if (!strcmp(name, "move overhead")) opt_overhead = atoi(val);
  else if (!strcmp(name, "ponder")) opt_ponder = !strcmp(val, "true");
  else if (!strcmp(name, "clear hash")) cv_clear();
  else if (!strcmp(name, "timemanager")) opt_tm_new = !strcmp(val, "new");
  else if (!strcmp(name, "contempt")) opt_contempt = atoi(val);
  else if (!strcmp(name, "evalfile")) { // ağı dosyadan yükle (gizli katman boyu derlemeyle aynı olmalı); boş/<gomulu> = gömülü ağ
    static char yuklu[1100]; // aynı dosya yeniden istenirse (fastchess her oyunda gönderir) okunmaz: her yükleme ~80 MB bellek bırakıyordu
    int n = 0, ext = *val && strcmp(val, "<gomulu>");
    if (ext && !strcmp(yuklu, val)) { out("info string ag yuklendi: %s", val); return; }
    yuklu[0] = 0;
    const uint8_t *m = ext ? map_file(val, &n) : uci_net;
    if (!ext) n = (int)uci_net_len;
    if (!m || !net_yukle(m, n)) { net_yukle(uci_net, (int)uci_net_len); out("info string EvalFile yuklenemedi, gomulu ag kullaniliyor: %s", val); }
    else { if (ext && strlen(val) < sizeof yuklu) strcpy(yuklu, val); out("info string ag yuklendi: %s", ext ? val : "<gomulu>"); }
  }
#if AYAR
  else for (const Ayar *a = AYARLAR; a->ad; a++) {
    char k[64]; int i = 0; for (; a->ad[i]; i++) k[i] = a->ad[i] >= 'A' && a->ad[i] <= 'Z' ? a->ad[i] + 32 : a->ad[i]; k[i] = 0;
    if (strcmp(name, k)) continue;
    *a->deger = atoi(val);
#if LMR2 || BUDA2
    lmr2_kur();
#endif
  }
#endif
  // Hash: tablo boyutu derlemede sabit (TT_BITS); arayüzler gönderdiği için kabul edilir ve yok sayılır
}

int main(void) {
  setvbuf(stdout, 0, _IOFBF, 1 << 16);
#if BUYUK_SAYFA
  tt = bs_ayir(sizeof(TTE) * TT_SIZE, &bs_tt);
  td_all = bs_ayir(sizeof(ThreadData) * SMP_TD_MAX, &bs_td);
  td = &td_all[0];
#if ORTAK_SAYFA
  ortak = bs_ayir(sizeof(OrtakTab), &bs_ortak);
#endif
#endif
  cv_init();
  if (!net_yukle(uci_net, (int)uci_net_len) && !yandaki_ag()) { out("info string NNUE agi yuklenemedi, el yapimi degerlendirme kullaniliyor"); }
  native_info = print_info;
  cv_set_threads(1);
  pthread_t rt;
  pthread_create(&rt, 0, reader, 0);
  for (;;) {
    char *s = pop_line();
    if (starts(s, "uci")) {
      out("id name " VERSION);
      out("id author " AUTHOR);
      out("option name Hash type spin default %d min 1 max 65536", (int)((sizeof(TTE) << TT_BITS) >> 20));
      out("option name Threads type spin default 1 min 1 max %d", SMP_TD_MAX);
      out("option name Ponder type check default false");
      out("option name Move Overhead type spin default 50 min 0 max 5000");
      out("option name Clear Hash type button");
      out("option name TimeManager type combo default new var old var new");
      out("option name Contempt type spin default 0 min -200 max 200");
      out("option name EvalFile type string default <gomulu>");
#if AYAR
      for (const Ayar *a = AYARLAR; a->ad; a++) out("option name %s type spin default %d min %d max %d", a->ad, *a->deger, a->az, a->cok);
#endif
#if BUYUK_SAYFA
      out("info string buyuk sayfa: tablo %s, arama %s, ag %s", bs_tt ? "acik" : "kapali", bs_td ? "acik" : "kapali", bs_net ? "acik" : "kapali");
#endif
      out("uciok");
    } else if (starts(s, "isready")) out("readyok");
    else if (starts(s, "ucinewgame")) cv_clear();
    else if (starts(s, "position")) set_position(s);
    else if (starts(s, "go")) go(s);
    else if (starts(s, "setoption")) setoption(s);
    else if (starts(s, "eval")) { // ağın durağan değerlendirmesi (sıradaki taraf, cp), son "position" konumunda
      if (load_root()) out("info string eval %d", cv_eval_net()); else out("info string gecersiz konum");
    }
    else if (starts(s, "quit")) { free(s); break; }
    // stop/ponderhit arama dışında gelirse yok sayılır
    free(s);
  }
  fflush(stdout);
#ifdef PGO_GEN
  exit(0); // profil dosyası çıkışta yazılır
#endif
  _Exit(0);
}
