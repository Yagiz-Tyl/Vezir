# Vezir — sıfırdan yazılmış satranç motoru

Vezir, C ile sıfırdan yazılmış, kendi kendine oynadığı oyunlarla eğitilmiş NNUE ağı kullanan bir satranç motorudur. Aynı kaynak hem yerel (gcc/clang) hem WebAssembly olarak derlenir ve Lichess'te bot olarak oynar: **[VezirBOT](https://lichess.org/@/VezirBOT)**. Takım ve turnuva davetleri için: [VezirDEV](https://lichess.org/@/VezirDEV).

> *English:* Vezir is a chess engine written from scratch in C, compiled both natively and to WebAssembly, with an NNUE evaluation trained on its own self-play games. It plays on Lichess as [VezirBOT](https://lichess.org/@/VezirBOT) (contact: [VezirDEV](https://lichess.org/@/VezirDEV)). Every change is measured with SPRT matches before it goes in. **This is not an open source project: the code is published for reading only. See [LICENSE](LICENSE).**

## Öne çıkanlar

- **Motor (C → WebAssembly + yerel):** bitboard ve sihirli bitboard hamle üretimi, PVS ve aspirasyon, null move, LMR/LMP, tam SEE budaması, geçmiş sezgileri, transpozisyon tablosu. WebAssembly derlemesi libc kullanmaz. Doğruluk perft ile birebir.
- **NNUE değerlendirme:** (768 → 512) × 2 → CReLU → 1, int16 nicemleme, artımlı akümülatör, WASM SIMD çıkarımı. Ağlar motorun kendi oyunlarından üretilen yüz milyonlarca konumla, C ile yazılmış kendi eğiticimizle (`cengine/train.c`, akışlı mod) eğitildi.
- **Çok çekirdekli arama (Lazy SMP):** WebAssembly'de paylaşımlı bellek ve `Atomics.wait/notify`, yerelde pthread; 12 iş parçacığına kadar.
- **UCI motoru:** `vezir-uci` (Windows / macOS / Linux), Cute Chess, BanksiaGUI ve fastchess ile kullanılabilir. Apple Silicon için hazır derleme: [Releases → mac-uci](https://github.com/Yagiz-Tyl/Vezir/releases/tag/mac-uci).
- **Lichess botu:** eşzamanlı oyunlar, rakibin süresinde düşünme, süre yönetimi, oyun sonu tabloları, usta oyunlarından açılış, takılan oyun bekçisi, Lichess istek kotalarına uyum.
- **Her değişiklik ölçülür:** gece boyunca binlerce oyunluk SPRT testleri. Ölçülemeyen değişiklik motora girmez.

## Ölçülen güç adımları

| Adım | Ölçüm | Elo farkı |
|---|---|---|
| Motor JavaScript'ten C/WebAssembly'ye | 201 oyun, 100 ms/hamle | **+253 ± 47** |
| İlk NNUE ağı | el yapımı değerlendirmeye karşı, 100 oyun | **+115 ± 55** |
| Lazy SMP, 2 iş parçacığı | tek iş parçacığına karşı, 166 oyun | **+83** |
| Net 2 (8 M konum) | net 1'e karşı, SPRT, 317 oyun | **+68 ± 29** |
| Yeni süre yönetimi | eskisine karşı, SPRT, 140 oyun, 1+0.1 | **+159 ± 49** |
| Net 3 (143,6 M konum) | net 2'ye karşı, SPRT | **+178 ± 53** |
| 512 gizli katmanlı ağ (177,7 M konum) | net 3'e karşı, SPRT, 373 oyun | **+47,8 ± 24,3** |
| 11 iş parçacığı | 4 iş parçacığına karşı, SPRT, 255 oyun | **+46,6 ± 23,7** |

Denenip ölçümde tutmayan fikirler de not edilir (düzeltme geçmişi, geçmiş budaması, tekil uzatma, aynalı ağ ve diğerleri); ayrıntı `notlar/` klasöründe.

```mermaid
flowchart LR
  BOT[Lichess botu<br/>Node] --> E[C motoru → WASM<br/>arama + NNUE]
  UCI[vezir-uci<br/>yerel] --> E
  BOT --> TB[(Lichess oyun sonu<br/>tabloları / usta oyunları)]
  GT[Gece testi SPRT] --> E
  DG[Veri üretimi<br/>self-play] --> TR[train.c<br/>NNUE eğitimi] --> E
```

## Klasörler

| Klasör | İçerik |
|---|---|
| `cengine/` | C motoru, UCI arayüzü, veri üretimi (`datagen.c`), NNUE eğiticisi (`train.c`), ağlar (`nets/`) |
| `src/chess`, `src/engine`, `src/book` | Kurallar ve hamle üretimi (TypeScript), JS motoru, açılış kitabı |
| `bot/` | Lichess botu ve sahte Lichess sunucusuyla testleri, Windows başlatıcıları |
| `tools/` | Gece SPRT testi, motor maçları, bulmaca testi, kayıp analizi, Mac gece maçı paketi |
| `notlar/` | Ölçüm sonuçları, gece maçı raporları, güç planı |

## Lisans

**Tüm hakları saklıdır.** Kod okunabilsin diye yayınlanmıştır; açık kaynak değildir. Yazılı izin olmadan kopyalanamaz, değiştirilemez, dağıtılamaz ve kullanılamaz. Ayrıntı: [LICENSE](LICENSE).
