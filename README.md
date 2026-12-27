# Vezir — sıfırdan yazılmış satranç motoru

Vezir, C ile sıfırdan yazılmış, NNUE ağıyla değerlendirme yapan bir satranç motorudur. Aynı kaynak hem yerel (gcc/clang) hem WebAssembly olarak derlenir ve Lichess'te bot olarak oynar: **[CLAUDE_BOT-1](https://lichess.org/@/CLAUDE_BOT-1)**.

> *English:* Vezir is a chess engine written from scratch in C, compiled both natively and to WebAssembly, with an NNUE evaluation (trained first on its own self-play games, now on open Leela Chess Zero data). It plays on Lichess as a bot. Every change is measured with SPRT matches before it goes in. **This is not an open source project: the code is published for reading only. See [LICENSE](LICENSE).**

## Öne çıkanlar

- **Motor (C → WebAssembly + yerel):** bitboard ve sihirli bitboard hamle üretimi, PVS ve aspirasyon, null move, LMR/LMP, tam SEE budaması, geçmiş sezgileri, transpozisyon tablosu. WebAssembly derlemesi libc kullanmaz. Doğruluk perft ile birebir.
- **NNUE değerlendirme:** (768 × 10 şah kovası, yatay aynalı + 53.564 tehdit girdisi → 1024) × 2 → çiftli çarpım → 16 → 32 → 1, 8 çıkış kovası (taş sayısına göre), int16/int8 nicemleme, artımlı akümülatör (şah kova değiştirince önbellekten yenileme), WASM SIMD çıkarımı. İlk ağlar motorun kendi oyunlarından üretilen yüz milyonlarca konumla, C ile yazılmış kendi eğiticimizle (`cengine/train.c`) eğitildi; güncel ağ (`cv-nnue-1024ktk-bt4`) Leela Chess Zero'nun açık verisinin (test80-2024) BT4 ağıyla yeniden puanlanmış iki aylık bölümüyle GPU'da ([bullet](https://github.com/jw1912/bullet), `tools/bullet-egitim`) sıfırdan eğitildi.
- **Çok çekirdekli arama (Lazy SMP):** WebAssembly'de paylaşımlı bellek ve `Atomics.wait/notify`, yerelde pthread; 12 iş parçacığına kadar.
- **UCI motoru:** `vezir-uci` (Windows / macOS / Linux), Cute Chess, BanksiaGUI ve fastchess ile kullanılabilir.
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
| Aynı 512 ağ, Leela açık verisiyle (1,55 milyar konum, GPU) | kendi verimizle eğitilmiş 512 ağa karşı, SPRT, 686 oyun, 5+0,05 | **+64,0 ± 18,8** |
| Daha büyük ağ: 1024 gizli nöron, SCReLU, 8 çıkış kovası (aynı Leela verisi) | Leela verili 512 ağa karşı, SPRT, 524 oyun, 5+0,05 | **+85,2 ± 21,1** |
| Tehdit girdileri (hangi taş neye saldırıyor) | aynı düzenin tehditsiz ağına karşı, SPRT, 686 oyun, 5+0,05 | **+47,4 ± 16,4** |
| Hız paketi: büyük bellek sayfaları, tabloyu önceden okuma, profille derleme | önceki sürüme karşı, SPRT, 758 oyun, 8+0,08 | **+40,5 ± 14,0** |
| Tek iyi hamleyi derinleştirme (tekil uzatma) | önceki sürüme karşı, SPRT, 442 oyun, 10+0,1 | **+68,5 ± 16,7** |
| Değerlendirme düzeltme tabloları | önceki sürüme karşı, SPRT, 1652 oyun, 8+0,08 | **+15,8 ± 9,2** |
| İş parçacığı oylaması (hamleyi bütün iş parçacıkları seçer) | önceki sürüme karşı, SPRT, 1086 oyun, 4 iş parçacığı, 4+0,04 | **+22,4 ± 11,4** |
| Aynı ağı BT4 ile yeniden puanlanmış veriyle sürdürme | önceki ağa karşı, SPRT, 2744 oyun, 8+0,08 | **+11,2 ± 7,5** |
| Yeni arama paketi: azaltma, budama, geçmiş ve tablo yenilemesi, 12 değişiklik birlikte | önceki sürüme karşı, SPRT, 414 oyun, 8+0,08 | **+122,3 ± 18,7** |
| Kök aramasında yarım kalan derinliğin hamlesi, daha dar pencere | önceki sürüme karşı, SPRT, 692 oyun, 8+0,08 | **+29,7 ± 13,0** |
| Hamle sıralaması, azaltma ayarı, otomatik ayarlanan 49 arama sayısı birlikte | önceki sürüme karşı, SPRT, 414 oyun, 8+0,08 | **+58,5 ± 17,6** |
| İş parçacıkları arasında ortak düzeltme tabloları | önceki sürüme karşı, SPRT, 2136 oyun, 4 iş parçacığı, 4+0,04 | **+10,9 ± 7,4** |
| Çok katmanlı ağ (1024 → 16 → 32 → 1) | tek katmanlı ağa karşı, SPRT, 618 oyun, 8+0,08 | **+37,3 ± 14,9** |
| Otomatik ayarın ikinci turu (68 arama sayısı) ve daha hızlı ağ hesabı birlikte | önceki sürüme karşı, SPRT, 2250 oyun, 8+0,08 | **+11,0 ± 7,3** |
| Zor hamlede daha uzun düşünme (süre planı) | önceki sürüme karşı, SPRT, 3740 oyun, 8+0,08 | **+7,3 ± 5,6** |

Denenip ölçümde tutmayan fikirler de not edilir (geçmiş budaması, aynalı ağ ve diğerleri); ayrıntı `notlar/` klasöründe.

```mermaid
flowchart LR
  BOT[Lichess botu<br/>Node] --> E[C motoru → WASM<br/>arama + NNUE]
  UCI[vezir-uci<br/>yerel] --> E
  BOT --> TB[(Lichess oyun sonu<br/>tabloları / usta oyunları)]
  GT[Gece testi SPRT] --> E
  DG[Veri üretimi<br/>self-play] --> TR[train.c<br/>NNUE eğitimi] --> E
  LC[(Leela açık verisi)] --> BL[bullet, GPU<br/>tools/bullet-egitim] --> E
```

## Klasörler

| Klasör | İçerik |
|---|---|
| `cengine/` | C motoru, UCI arayüzü, veri üretimi (`datagen.c`), NNUE eğiticisi (`train.c`), ağlar (`nets/`) |
| `src/chess`, `src/engine`, `src/book` | Kurallar ve hamle üretimi (TypeScript), JS motoru, açılış kitabı |
| `bot/` | Lichess botu ve sahte Lichess sunucusuyla testleri, Windows başlatıcıları |
| `tools/` | Gece SPRT testi, motor maçları, bulmaca testi, kayıp analizi, Mac gece maçı paketi |
| `notlar/` | Ölçüm sonuçları, gece maçı raporları, güç planı |

## Veri atfı

`cengine/nets/cv-nnue-1024ktk-bt4.nnue`, `cv-nnue-1024kt-bt4.nnue`, `cv-nnue-1024kt-leela4.nnue`, `cv-nnue-1024k-leela4.nnue`, `cv-nnue-1024-leela4.nnue`, `cv-nnue-1024-leela.nnue` ve `cv-nnue-512-leela.nnue` ağları, Leela Chess Zero projesinin eğitim verisinden (Stockfish ile yeniden puanlanmış [test80-2024](https://huggingface.co/datasets/linrock/test80-2024) seti) üretilmiştir. Bu veri [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/) ve [Database Contents License (DbCL) 1.0](https://opendatacommons.org/licenses/dbcl/1-0/) ile yayımlanmıştır. `cv-nnue-1024ktk-bt4`'ün tamamı ve `cv-nnue-1024kt-bt4`'ün son turları aynı verinin BT4 ağıyla yeniden puanlanmış bölümünü ([test80-bt4-relabel](https://huggingface.co/datasets/xushawn/test80-bt4-relabel), ODbL) kullanır. Aşağıdaki lisans bu veriyi kapsamaz.

> *English:* The `cv-nnue-1024ktk-bt4`, `cv-nnue-1024kt-bt4`, `cv-nnue-1024kt-leela4`, `cv-nnue-1024k-leela4`, `cv-nnue-1024-leela4`, `cv-nnue-1024-leela` and `cv-nnue-512-leela` networks were produced from Leela Chess Zero training data (the test80-2024 set, rescored with Stockfish), made available under the Open Database License (ODbL) 1.0 and the Database Contents License (DbCL) 1.0. All of `cv-nnue-1024ktk-bt4` and the final epochs of `cv-nnue-1024kt-bt4` used a part of the same data relabeled with the BT4 network ([test80-bt4-relabel](https://huggingface.co/datasets/xushawn/test80-bt4-relabel), ODbL).

## Lisans

**Tüm hakları saklıdır.** Kod okunabilsin diye yayınlanmıştır; açık kaynak değildir. Yazılı izin olmadan kopyalanamaz, değiştirilemez, dağıtılamaz ve kullanılamaz. Ayrıntı: [LICENSE](LICENSE).
