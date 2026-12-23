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

/** Ağı büyük sayfalı salt okunur belleğe alır; olmazsa verilen adresi döndürür. */
static const uint8_t *bs_ag(const uint8_t *ag, int len, int *buyuk) {
  *buyuk = 0;
#ifdef _WIN32
  // Yerleşim: [hazır bayrağı, 64 bayt][ağ]. Ad ağın özetinden gelir, içerik yine de karşılaştırılır.
  if (!bs_izin()) return ag;
  U64 oz = 1469598103934665603ULL ^ (U64)len;
  for (int i = 0; i + 8 <= len; i += 8) { U64 x; memcpy(&x, ag + i, 8); oz = (oz ^ x) * 1099511628211ULL; oz ^= oz >> 29; }
  char ad[64]; snprintf(ad, sizeof ad, "Local\\vezir-ag-%016llx", (unsigned long long)oz);
  size_t L = BS_YUVARLA((size_t)len + 64);
  HANDLE h = CreateFileMappingA(INVALID_HANDLE_VALUE, 0, PAGE_READWRITE | SEC_COMMIT | SEC_LARGE_PAGES, (DWORD)((U64)L >> 32), (DWORD)L, ad);
  int vardi = GetLastError() == ERROR_ALREADY_EXISTS;
  if (!h) return ag;
  uint8_t *m = MapViewOfFile(h, FILE_MAP_READ | FILE_MAP_WRITE | FILE_MAP_LARGE_PAGES, 0, 0, L);
  if (!m) { CloseHandle(h); return ag; }
  volatile LONG *hazir = (volatile LONG *)m;
  if (!vardi) { memcpy(m + 64, ag, (size_t)len); InterlockedExchange(hazir, 1); }
  else for (int i = 0; i < 300 && !*hazir; i++) Sleep(10); // kuran süreç kopyalamayı bitirsin
  if (!*hazir || memcmp(m + 64, ag, (size_t)len)) { UnmapViewOfFile(m); CloseHandle(h); return ag; }
  *buyuk = 1;
  return m + 64; // tanıtıcı bilerek kapatılmaz: bölüm süreç boyunca yaşar
#elif defined(MADV_HUGEPAGE)
  uint8_t *m = bs_ayir((size_t)len, buyuk);
  memcpy(m, ag, (size_t)len);
  return m;
#else
  return ag;
#endif
}
