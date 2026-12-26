// Büyük bellek sayfaları (2 MB): işlemcinin adres çevirme önbelleği (TLB) tabloya ve ağa yetişir, arama değişmeden hızlanır.
//   Linux: madvise(MADV_HUGEPAGE). Windows: "Bellekteki sayfaları kilitle" izni gerekir (tools/buyuk-sayfa/Buyuk-Sayfa-Izni.ps1);
//   izin ya da bitişik boş bellek yoksa sıradan sayfalara düşülür, motor yine çalışır.
// Ağ Windows'ta adlandırılmış ortak bellekte durur: aynı ağı açan süreçler (maçta 10 tane) tek kopyayı ve önbelleği paylaşır.
#define BS_BOY ((size_t)2 << 20)
#define BS_YUVARLA(n) (((n) + BS_BOY - 1) & ~(BS_BOY - 1))

#ifdef _WIN32
#ifndef FILE_MAP_LARGE_PAGES
#define FILE_MAP_LARGE_PAGES 0x20000000
#endif
#ifndef SEC_LARGE_PAGES
#define SEC_LARGE_PAGES 0x80000000
#endif
/** İşlemin SeLockMemoryPrivilege iznini açar; başarıda 1. */
static int bs_izin(void) {
  static int sonuc = -1;
  if (sonuc >= 0) return sonuc;
  sonuc = 0;
  if (GetLargePageMinimum() != BS_BOY) return 0;
  HANDLE tok; TOKEN_PRIVILEGES tp;
  if (!OpenProcessToken(GetCurrentProcess(), TOKEN_ADJUST_PRIVILEGES | TOKEN_QUERY, &tok)) return 0;
  tp.PrivilegeCount = 1; tp.Privileges[0].Attributes = SE_PRIVILEGE_ENABLED;
  if (LookupPrivilegeValueA(0, "SeLockMemoryPrivilege", &tp.Privileges[0].Luid) &&
      AdjustTokenPrivileges(tok, FALSE, &tp, 0, 0, 0) && GetLastError() == ERROR_SUCCESS) sonuc = 1;
  CloseHandle(tok);
  return sonuc;
}
#endif

/** Sıfırlanmış, 2 MB hizalı (Windows'ta sıradan sayfada 64 KB hizalı) bellek. *buyuk: büyük sayfa istendi ve kabul edildi. */
static void *bs_ayir(size_t n, int *buyuk) {
  *buyuk = 0;
#ifdef _WIN32
  void *p = bs_izin() ? VirtualAlloc(0, BS_YUVARLA(n), MEM_RESERVE | MEM_COMMIT | MEM_LARGE_PAGES, PAGE_READWRITE) : 0;
  if (p) { *buyuk = 1; return p; }
  p = VirtualAlloc(0, n, MEM_RESERVE | MEM_COMMIT, PAGE_READWRITE);
#else
  size_t L = BS_YUVARLA(n) + BS_BOY;
  uint8_t *h = mmap(0, L, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANONYMOUS, -1, 0);
  void *p = h == MAP_FAILED ? 0 : (void *)BS_YUVARLA((uintptr_t)h);
#ifdef MADV_HUGEPAGE
  if (p) *buyuk = !madvise(p, BS_YUVARLA(n), MADV_HUGEPAGE);
#endif
#endif
  if (!p) { fprintf(stderr, "bellek yetmedi (%zu MB)\n", n >> 20); exit(1); }
  return p;
}

/** Tehdit ağırlıklarından önce bırakılacak boşluk: ağırlıklar önbellek satırına hizalansın (ağın başı zaten 64 bayta hizalı). */
#if NNUE_THR
#define BS_BOSLUK(len) ((int)((64 - ((size_t)(len) - NN_THR_BYTES) % 64) % 64))
#define BS_BOSLUK_YAZ(n) (nn_wt_bosluk = (n))
#define BS_KARISIK_YAZ(n) (nn_wt_karisik = (n))
#else
#define BS_BOSLUK(len) 0
#define BS_BOSLUK_YAZ(n) ((void)0)
#define BS_KARISIK_YAZ(n) ((void)0)
#endif
static void bs_yerlestir(uint8_t *m, const uint8_t *ag, int len) {
  size_t bas = (size_t)len - NN_THR_BYTES;
  memcpy(m, ag, bas);
#if TH_KARISIK
  th_karistir(m + bas + BS_BOSLUK(len), ag + bas, NN_THR_BYTES);
#else
  memcpy(m + bas + BS_BOSLUK(len), ag + bas, NN_THR_BYTES);
#endif
}
static int bs_ayni(const uint8_t *m, const uint8_t *ag, int len) {
  size_t bas = (size_t)len - NN_THR_BYTES;
  if (memcmp(m, ag, bas)) return 0;
  m += bas + BS_BOSLUK(len); ag += bas;
#if TH_KARISIK
  for (size_t b = 0; b < NN_THR_BYTES; b += NNUE_HT) { uint8_t t[NNUE_HT]; th_karistir(t, ag + b, NNUE_HT); if (memcmp(m + b, t, NNUE_HT)) return 0; }
  return 1;
#else
  return !memcmp(m, ag, NN_THR_BYTES);
#endif
}
/** Ağı büyük sayfalı salt okunur belleğe alır; olmazsa verilen adresi döndürür. */
static const uint8_t *bs_ag(const uint8_t *ag, int len, int *buyuk) {
  *buyuk = 0;
  BS_BOSLUK_YAZ(0); BS_KARISIK_YAZ(0);
  if ((size_t)len <= NN_THR_BYTES) return ag; // ağsız derleme (yalnız başlık) ya da kırpık dosya: denetimi net_load_from yapar
#ifdef _WIN32
  // Yerleşim: [hazır bayrağı, 64 bayt][ağ, tehdit ağırlıklarından önce hizalama boşluğuyla]. Ad ağın özetinden gelir, içerik yine de karşılaştırılır.
  // Büyük sayfa yoksa sıradan sayfalı bölüm: karışık ağırlıkların kopyası yine süreçler arasında paylaşılır.
  U64 oz = 1469598103934665603ULL ^ (U64)len ^ ((U64)BS_BOSLUK(len) << 40) ^ ((U64)(TH_KARISIK * NN_VEC) << 48); // başka yerleşimle ad çakışmasın
  for (int i = 0; i + 8 <= len; i += 8) { U64 x; memcpy(&x, ag + i, 8); oz = (oz ^ x) * 1099511628211ULL; oz ^= oz >> 29; }
  for (int b = bs_izin(); b >= 0; b--) {
    char ad[64]; snprintf(ad, sizeof ad, "Local\\vezir-ag%s-%016llx", b ? "" : "k", (unsigned long long)oz);
    size_t L = BS_YUVARLA((size_t)len + 128);
    HANDLE h = CreateFileMappingA(INVALID_HANDLE_VALUE, 0, PAGE_READWRITE | SEC_COMMIT | (b ? SEC_LARGE_PAGES : 0), (DWORD)((U64)L >> 32), (DWORD)L, ad);
    int vardi = GetLastError() == ERROR_ALREADY_EXISTS;
    if (!h) continue;
    uint8_t *m = MapViewOfFile(h, FILE_MAP_READ | FILE_MAP_WRITE | (b ? FILE_MAP_LARGE_PAGES : 0), 0, 0, L);
    if (!m) { CloseHandle(h); continue; }
    volatile LONG *hazir = (volatile LONG *)m;
    if (!vardi) { bs_yerlestir(m + 64, ag, len); InterlockedExchange(hazir, 1); }
    else for (int i = 0; i < 300 && !*hazir; i++) Sleep(10); // kuran süreç kopyalamayı bitirsin
    if (!*hazir || !bs_ayni(m + 64, ag, len)) { UnmapViewOfFile(m); CloseHandle(h); continue; }
    *buyuk = b;
    BS_BOSLUK_YAZ(BS_BOSLUK(len)); BS_KARISIK_YAZ(TH_KARISIK);
    return m + 64; // tanıtıcı bilerek kapatılmaz: bölüm süreç boyunca yaşar
  }
  return ag;
#elif defined(MADV_HUGEPAGE)
  uint8_t *m = bs_ayir((size_t)len + 64, buyuk);
  bs_yerlestir(m, ag, len);
  BS_BOSLUK_YAZ(BS_BOSLUK(len)); BS_KARISIK_YAZ(TH_KARISIK);
  return m;
#else
  return ag;
#endif
}
