# Büyük ağ + açık veri + GPU eğitimi planı (14 Ara 2026)

Kısa cevap: önce **aynı 512 ağı** Leela verisiyle GPU'da eğitip ölçeceğiz (motor kodu hiç değişmez, sadece veri etkisini görürüz). Bu tutarsa ikinci adımda **1024 gizli + 8 çıkış kovası + SCReLU** ağına geçeceğiz. Şah kovaları üçüncü adım.

## 1. Veri

| Seçenek | Boyut | Konum | Lisans | Yorum |
|---|---|---|---|---|
| **Leela test80-2024, tek ay** (Stockfish'in ağlarını eğittiği set, [linrock/test80-2024](https://huggingface.co/datasets/linrock/test80-2024)) | 6,9–12,3 GB (.binpack.zst), açınca biraz daha büyük | kabaca 2–3 milyar, filtreden sonra 1,5–2 milyar (indirince sayacağız) | ODbL 1.0 / DbCL 1.0 | **Önerilen.** Bizim 234 M'nin 6–10 katı, Leela oyunları + Stockfish puanı. bullet bunu doğrudan okuyor. |
| Lichess değerlendirme veritabanı | ? GB (.jsonl.zst) | 419 M | CC0 (hiç şart yok) | Yedek. Oyun sonucu yok, insan oyunlarından konumlar, JSON'dan çevirmek gerekir. |
| Leela ham veri | yüzlerce GB | çok | ODbL | Bize gereksiz büyük. |

- İlk dosya: **test80-2024-02-feb-2tb7p.min-v2.v6.binpack.zst (6,9 GB)**, en küçüğü.
- **Disk: C'de 34 GB boş.** İndirme 6,9 GB + açılmış hali ~8–10 GB; açtıktan sonra .zst silinir. Sığar ama ikinci ay için yer açmak gerekir.
- İndirme süresi: 100 Mbit/sn'de ~10 dk, 25 Mbit/sn'de ~40 dk (bağlantı hızını bilmiyoruz).
- **Lisans şartı (ODbL):** ağı dağıtırsak (bot, uygulama) "Bu ağ, Open Database License (ODbL) ile yayımlanan Leela Chess Zero verisinden üretilmiştir" notu yazılmalı. Ağ bir veritabanı olmadığı için paylaşma zorunluluğu (share-alike) yok. Bu veri kod değil; uygulamaya Stockfish ya da GPL'li kod girmiyor.

## 2. Eğitici: bullet (CUDA)

- [bullet](https://github.com/jw1912/bullet) (MIT lisanslı) RTX 3060'ta çalışır, Stockfish binpack'i doğrudan okur.
- Windows'ta şu an Rust da CUDA Toolkit de yok (sürücü 610.88, yeterli). Kurulum yükünü Yağız'a bırakmamak için eğiticiyi **GitHub Actions'ta Windows + CUDA ile derleyip** gereken CUDA DLL'leriyle birlikte tek klasör olarak vereceğim (~0,7–1 GB). Bu olmazsa yedek yol: CUDA Toolkit + Rust kurulumu (~5 GB, birkaç tık).
- CPU yükü: veri okuma için 2 iş parçacığı; asıl iş GPU'da. Bot 11 iş parçacığıyla açıkken eğitim ikisini de biraz yavaşlatır; eğitim sırasında botu 4'lü modda tutmak daha temiz.
- Eğitim süresi (tahmin, 3060'ta henüz ölçülmedi): 512 ağ için ~1–3 sa, 1024 + kovalı ağ için ~2–5 sa (6–8 milyar konum gösterimi). İlk denemede ilk birkaç dakikanın hızından kesin süreyi çıkarırım.

## 3. Mimari ve motordaki değişiklik

Hız ölçümü (bu bulut makinesinde, aynı değerlendirmeyi veren genişletilmiş ağlarla, tek iş parçacığı; ölçüm gürültülü):

| Gizli katman | Yerel (AVX2, gcc) | WASM (botun şu an kullandığı) |
|---|---|---|
| 512 (şimdiki) | 1,51 M nps | 1,19 M nps |
| 1024 | 1,36 M nps (**−%10**) | 0,88–1,03 M nps (**−%13…26**) |
| 1536 | 1,17 M nps (**−%23**) | ölçülmedi |

Kaba kural: %10 yavaşlama ≈ 7–10 Elo kayıp. 1536 ağ şimdilik pahalı; **1024 makul**. Bot yerel exe'ye geçerse (ayrı thread) maliyet daha da düşer.

Adımlar:

- **A. 512, kovasız, CReLU (şimdiki biçim, CVN1).** Motor kodu değişmez. Sadece bullet çıktısını `CVN1`'e çeviren küçük araç ve puan ölçeği ayarı (Stockfish puanları bizim santipiyon ölçeğinden farklı; `NNUE_SCALE`'i eski ağla aynı ortalama değerlendirmeyi verecek şekilde ayarlarım). Amaç: veri tek başına ne kazandırıyor, ölçmek ve hattı doğrulamak.
- **B. 1024 gizli + 8 çıkış kovası (taş sayısına göre) + SCReLU (CVN3).** Motorda: ağ dosyasında kova sayısı ve aktivasyon türü; değerlendirmede taş sayısına göre çıkış satırı seçimi (maliyeti neredeyse sıfır); SCReLU için yerel ve WASM SIMD döngüleri. Eski ağlar çalışmaya devam eder.
- **C. Şah kovaları (4–8, yatay aynalı)** + şah hamlesinde ucuz yenileme için akümülatör önbelleği. Daha çok kod, sonra.

## 4. Ölçüm

- Her adım ayrı **SPRT, 512 ağa karşı**: Windows'ta fastchess + yerel UCI exe (`uci-kuyruk` düzeni), UHO açılışları, artışlı süre, SPRT [0, 5]. Bot WASM'de kalacaksa kabul edilen ağa ayrıca kısa bir WASM kontrol maçı.
- Kabul edilen ağ `cengine/nets/` altına girer, bot ve UCI varsayılanı olur.

## 5. Beklenti (dürüst aralıklar)

| Adım | Tahmini Elo | Belirsizlik |
|---|---|---|
| A (yalnız veri) | 0 … +60 | Yüksek. Puan ölçeği uyuşmazsa ilk denemede eksi bile çıkabilir; o zaman ölçek/λ ayarıyla tekrar. |
| B (1024 + çıkış kovası + SCReLU) | A'nın üstüne +10 … +40 | Orta. Hız kaybı (~%10–20) bundan düşülmüş değil, SPRT net sonucu gösterir. |
| C (şah kovaları) | +10 … +30 | Orta-yüksek. |

Başka motorlarda bu adımlar genelde böyle tutuyor ama bizim motorda farklı çıkabilir. Hiçbiri ölçülmeden motora girmez.

## 6. Onay gereken adımlar

1. Windows'a ~7 GB veri indirmek (C'de 34 GB boş).
2. Windows'ta GPU eğitimini (1–5 sa) ve sonra SPRT maçını başlatmak.

Onay beklerken yapılanlar (Windows'a dokunmadan): bullet eğiticisinin derlenmesi, çevirici araç, B adımı için motor kodu (ayrı dalda, ölçülmeden main'e girmez).

## 7. Sonuçlar

- **A (15 Ara):** 512 CReLU, Leela verisi, 40 superbatch → kendi verimizle eğitilmiş 512'ye karşı **+64,0 ± 18,8 KABUL** (686 oyun, 5+0,05).
- **B (18 Ara):** 1024 + SCReLU + 8 çıkış kovası, 60 superbatch → Leela verili 512'ye karşı **+85,2 ± 21,1 KABUL** (524 oyun, 5+0,05), yerelde %11 yavaş. Varsayılan ağ: `cengine/nets/cv-nnue-1024-leela.nnue`.
- İkisi birlikte eski ağa göre kabaca +150 Elo (zincirleme ölçüm, kesin değil).
- **Daha fazla veri (21 Ara):** aynı 1024 mimarisi, test80-2024 ocak–nisan (4 ay), 160 superbatch → b1024-leela'ya karşı **+19,4 ± 10,3 KABUL** (1688 oyun, 5+0,05). Varsayılan ağ: `cengine/nets/cv-nnue-1024-leela4.nnue`.
- Sıradaki: C (şah kovaları), aynı 4 aylık veriyle; SPRT.
- **C kodu (21 Ara, dal `claude/project-thread-flycup`, main'e girmedi):** motor `CVN4` ağlarını okur (CVN3 + 32 baytlık şah kovası haritası, bullet `ChessBucketsMirrored` düzeni; W1 = [kova][768][H]). Şah kovası/ayna değişince akümülatör iş parçacığı başına yenileme önbelleğinden (kova × ayna × bakış açısı: son akümülatör + taş bitboard'ları) yalnız farkla kurulur; sonuç baştan hesaplamayla bit bit aynı (`-DNN_FINNY_CHECK` denetimi: tek ve 4 iş parçacığında ~600 bin yenileme, fark yok). Eski ağlar (CVN1/CVN3) yerelde ve WASM'de düğüm düğüm aynı (bench 13: 931.740 düğüm, WASM d12: 687.194). Kova eşlemesi bullet kaynağına göre yazılmış bağımsız Python değerlendiricisiyle 1024 ve 1536 deneme ağlarında birebir (yanlış kova/ayna verilince fark çıkıyor, yani denetim duyarlı). 10 kovalı 1024 deneme ağı yerelde ~%6–7 yavaş (W1 10 kat büyük; ölçüm gürültülü). UCI'ye `eval` komutu eklendi (ağın durağan değerlendirmesi).
- **Eğitici `c`:** `vezir-egit egit c <ad> <superbatch> <veri...>`; H=1024 varsayılan, `H=1536` seçilebilir; 10 kova varsayılan (`KOVALAR` ile 32 sayılık düzen), ortak 768×H ağırlığı (factoriser) kayıtta kovalara eklenir, `l0w`/`l0f` ±0,99 ile kırpılır; 8 çıkış kovası + SCReLU (B ile aynı). Çevirici `cevir c` CVN4 yazar. Bulutta CUDA yok (bullet'ın CPU yolu sahte), eğitim yalnız Windows'ta denenebilir; ilk kayıtta (`KAYIT=10`) `dene-karsilastir.ps1` eğiticinin kendi değerlendirmesini motorun `eval`'i ile karşılaştırır, UYUMSUZ ise eğitim durdurulmalı. Dal derlemeleri `gpu-egitici-dal` sürümüne yüklenir (main'in `gpu-egitici`'si ezilmez).
- **c1024-4ay eğitimi (21 Ara 13:48 TR, Windows):** 4 aylık veri, 160 superbatch, ~80 sn/superbatch (1,2–1,37 M konum/sn). 10. kayıtta uyum denetimi UYUMLU (300 konum, ortalama |değer| 68,2 cp, ortalama fark 2,57 cp, en büyük 9,4 cp). Bitince son denetim ve b1024-4ay'a karşı SPRT (`egitim-gpu\sprt-d`, 5+0,05, [0, 5]) kendiliğinden; betik `c-egitim.ps1`, durum `durum-c.txt`.
- UCI komut kuyruğu (256 satır) toplu girişte taşınca satır atıyordu (sondaki `quit` kaybolunca motor kapanmıyordu); artık yer açılana dek bekliyor. Oyunlarda etkisi yoktu (komutlar tek tek gelir).
- **C sonucu (21 Ara):** c1024-4ay eğitimi 17:14'te bitti (3 sa 25 dk), son kayıtta denetim UYUMLU (2,31 cp). b1024-4ay'a karşı **+31,8 ± 13,7 KABUL** (996 oyun, 308G 217M 471B, 5+0,05, LLR 2,95). Varsayılan ağ: `cengine/nets/cv-nnue-1024k-leela4.nnue`.
- **1536 (22 Ara): RED.** c1536-4ay (aynı 10 kova, aynı veri, 160 superbatch, ~111 sn/superbatch, 5 sa 7 dk; son denetim UYUMLU 2,62 cp) c1024-4ay'a karşı **−5,9 ± 7,4** (3164 oyun, 841G 895M 1428B, 5+0,05, SPRT [0, 5], LLR −2,96). Motora girmedi, varsayılan 1024 kalıyor. Olası sebep (ayrıca ölçülmedi): daha büyük ağın hız kaybı, kısa sürede kazancı yiyor. Uzun sürede denenmedi. Sıradaki aday: tehdit girdileri (§8).
- **Tehdit girdileri (22 Ara): KABUL.** t1024-512: c1024-4ay ile aynı düzen ve veri + 53.564 tehdit girdisi (saldıran P N B R Q; şah yok; P→B, P→Q, B→Q, R→Q atıldı, aynı tür karşılıklı çiftler bir kez), ilk 512 gizli nörona int8 ağırlıkla bağlı. 160 superbatch, ortalama ~160 sn/superbatch, 7 sa 7 dk; denetim 10. kayıtta 2,18 cp, son kayıtta 2,45 cp (UYUMLU). c1024-4ay'a karşı **+47,4 ± 16,4** (686 oyun, 233G 140M 313B, 5+0,05, SPRT [0, 5], LLR 2,95, 6 eşzamanlı). Hız bedeli Windows'ta 11 iş parçacığında ~%28 (son hızlandırmadan önce ölçüldü). Varsayılan ağ: `cengine/nets/cv-nnue-1024kt-leela4.nnue`. Yan yana çok süreçte ağ belleği darboğaz: ağ exe'ye gömülü değil `EvalFile` ile eşlenirse süreçler paylaşır.
- Betik dersi (22 Ara): `kuyruk.ps1` çalışma klasörünü değiştirir; ondan sonra göreli yol (`durum-t.txt`) bulunamadı ve bot test sonunda açılmadı. Sonraki betiklerde tam yol kullan. Sıradaki: c1536-4ay ile uzun süreli SPRT.
- Motor exe'si ağın boyutlarıyla derlenir: `cengine/build-uci.sh ag.nnue` CVN4 başlığından H, kova, ayna, çıkış kovası ve aktivasyonu okur.

## 8. Rakip motorlar ve hazır veri (19 Ara)

- Reckless: (tehdit girdileri 79.856 + 768×10 şah kovası → 384)×2 → 16 → 32 → 1, 8 çıkış kovası; kendi self-play verisi. Son ağ güncellemeleri tek tek +2…+5 Elo; tehdit girdileri sabit düğümde +53.
- PZChessBot: (768×16 aynalı şah kovası + 60.144 tehdit → 768)×2 → (16×2 → 32 → 1)×8; sıfırdan kendi self-play verisi, CCRL blitz ~1900 (Mart 2025) → ~3740.
- StockDory: (768 aynalı → 1536)×2 → SCReLU → 1.
- Hazır veri: Leela test80-2024 ayları (her biri 7–12 GB .binpack.zst, ODbL) en iyi seçenek. İnsan oyunları ve puansız motor PGN'leri önerilmez (her konuma puan için yine analiz gerekir).
- Sıra: daha fazla Leela verisi (yapıldı, KABUL) → şah kovaları + 1536 → tehdit girdileri. Rakip kodları GPL/AGPL: yalnız fikir.
