# Güçlü motorlarla arama karşılaştırması ve ölçümler (14 Aralık 2026)

Amaç: "Rakiplerin derinliği 27–30, bizimki 22; açık aramada" tezini ölçerek sınamak, güçlü motorların aramasını
Vezir'inkiyle satır satır karşılaştırmak ve kanıta dayalı, öncelikli bir değişiklik listesi çıkarmak.
Bu notta kod değişikliği yok; ölçümler bulutta, deney kopyası üzerinde yapıldı. Hiçbir rakip motordan kod alınmadı
(çoğu GPL); aşağıdaki maddeler fikir düzeyindedir, uygulanırsa kendi kodumuzla yazılır.

## Kısa sonuç

1. **Hız sorun değil.** Vezir saniyede ~1,5 M düğüm arıyor; büyük ağlı rakiplerin çoğundan hızlı (Patricia 2,0 M, Obsidian 1,3 M, Berserk 1,2 M, pawn 0,9 M, Stormphrax 0,7 M).
2. **Ağacımız büyük:** aynı derinliğe (14) ulaşmak için rakiplerden 2,3–8 kat fazla düğüm arıyoruz. Sebep tutucu budama (boş hamle, ters futility, futility, şah uzatması) ve daha az azaltma. Bunları rakip değerlerine çekmek ağacı yarıya indiriyor (~+1 derinlik).
3. **Ama kayıplarımızı derinlik açıklamıyor.** pawn aynı konumlarda bizimle **aynı derinliğe** iniyor (17,6'ya 17,3), saniyede %38 daha az düğüm arıyor, yine de Mac maçında bizi 55-1-10 yendi. Lynx (sinir ağı yok, el yapımı değerlendirme) Mac maçında bizden **sığ** aradı (21,2'ye 22,0) ve +266 çıktı; Weiawaga hemen hemen aynı derinlikte (22,8) +443.
4. **Hamle kalitesi:** hakem motora (Berserk, derinlik 22) göre ortalama hamle kaybı Vezir 1 sn'de 15,9, **4 sn'de bile 12,3** santipiyon; rakipler 1 sn'de 3,8–13,2. Dört kat süre farkı kapatmıyor.
5. **Değerlendirme (ağ) en zayıf halka:** derinlik 1 skorlarının hakemle ilişkisi Vezir'de 0,66; diğer ağlı motorlarda 0,69–0,79 (en iyisi pawn, 0,79). Arama derinleştikçe fark kapanıyor ama tamamen değil.

Yani açık iki parçalı: **ağ kalitesi** (en büyük ve en belirsiz parça) ve **budama/azaltma ayarları** (ölçülebilir, daha küçük). Derinlik sayısı kendi başına hedef olmamalı; farklı motorların "derinlik"i aynı şeyi ölçmüyor.

## Nasıl ölçüldü

- Makine: bulut, Intel Xeon 2,1 GHz (AVX2/AVX-512), tek iş parçacığı, Hash 64 MB, her konumdan önce `ucinewgame`.
- Vezir: main (84650a4), `build-uci.sh` ile, ağ `cv-nnue-512`, `-march=x86-64-v3`.
- Rakipler kaynaktan derlendi: Patricia 5.1, Stormphrax 8.0.12, Berserk (20261210), Obsidian, pawn, Ethereal (ağsız sürüm). Weiawaga'nın ağı bulut ağından inmedi, Lynx C# (dotnet yok): bu ikisinin yalnız kodu okundu.
- Konumlar: `kritik40.epd` (7 Ara Mac maçından 40 kritik konum, başlangıç konumu dahil) ve `p160.epd` (aynı maçın 466 oyunundan rastgele 160 orta oyun / oyun sonu konumu, 18.–110. yarım hamle, şahta olmayan, ≥10 taş).
- Hakem: Berserk, derinlik 22 (Lichess/CCRL'de hepsinden güçlü). Her motorun seçtiği hamle `searchmoves` ile ayrıca puanlandı. Hakem gerçek değil; Berserk ve Obsidian'ın benzer verilerle eğitilmiş olması Obsidian lehine bir yanlılık yaratmış olabilir.
- Araçlar ve konum dosyaları: `notlar/arama-olcum-2026-12-14/` (yeniden çalıştırılabilir).

## 1. Hız ve ağaç boyu (40 konum, 2 sn/konum)

| Motor | Ort. derinlik | Düğüm/sn | Derinlik 14 için düğüm (geo. ort.) | Vezir'e göre | Dallanma (8→14) |
|---|---|---|---|---|---|
| **Vezir** | 17,3 | 1,48 M | 562 k | 1,0× | 1,74 |
| Patricia | 21,3 | 1,97 M | 209 k | 2,7× az | 1,57 |
| Stormphrax | 19,2 | 0,70 M | 212 k | 2,7× az | 1,61 |
| Berserk | 23,1 | 1,18 M | 69 k | 8,1× az | 1,78 |
| Obsidian | 20,4 | 1,30 M | 241 k | 2,3× az | 1,68 |
| Ethereal (ağsız) | 22,4 | 2,13 M | 135 k | 4,2× az | 1,92 |
| pawn | 17,6 | 0,91 M | 222 k | 2,5× az | 1,93 |

Dallanma çarpanımız (1,74) rakiplerle aynı aralıkta; fark sabit bir çarpan olarak sığ derinliklerden beri var (derinlik 10'da bile 1,6–8 kat). Yani "ağaç her katta daha çok dallanıyor" değil, "her katta daha az budanıyor".

**Derleme bayrağı:** aynı Vezir, SSE2 1,48 M, AVX2 1,58 M (+%7), AVX-512 (`native`) 1,61 M, clang 1,63 M düğüm/sn. AVX2 derlemesinin tek başına çok Elo getirmesini beklemeyin (exe-wasm testindeki +1'in sebebi büyük ihtimalle bu değil).

**Profil** (callgrind, arama kısmı): komutların **%57'si ağ akümülatörü güncellemesi** (`nnue_apply_persp`), %5 konum kopyası (`POS_COPY`, 2,2 KB), %5 hamle puanlama, %4 SEE. Akümülatör her hamlede, iki bakış açısı için, **hemen** güncelleniyor (`engine.c:308`, `nnue.h:84–89`); düğüm sonra TT kesmesiyle ya da tekrarla dönse bile. Hamle sıralama iyi: beta kesmelerinin %90,2'si ilk hamlede.

## 2. Vezir'de tek tek değişiklik: ağaç boyuna etkisi (ölçüm, motora girmedi)

Derinlik 13, 40 konum, düğüm sayısı (geo. ort.). Tek iş parçacığında düğüm sayısı belirlenimci.

| Değişiklik (deney bayrağı) | Vezir'de şimdi (search.h) | Denenen (kaynak) | Düğüm |
|---|---|---|---|
| — | | | 305 k (1,00) |
| Şah uzatması yalnız derinlik ≤ 6 (`EXP_NOCHK=2`) | her şahta +1 (satır 384) | Patricia yalnız sığda (`search.h:804`) | 0,93 |
| Şah uzatması hiç yok (`EXP_NOCHK=1`) | | Stockfish, Obsidian, Stormphrax, Berserk | 0,68 |
| Boş hamle R = 4 + d/5 + min(3, (eval−beta)/175) (`EXP_NMP`) | R = 2..6 (satır 427–428) | Patricia `search.h:606`, Obsidian R = 4 + d/3 (`search.cpp:47–50`), pawn 4 + .. (`Search.cpp:492`) | 0,85 |
| Ters futility derinlik ≤ 10, pay 85·(d − iyileşme), dönüş (eval+beta)/2 (`EXP_RFP`) | d ≤ 6, 110·d (satır 424) | Patricia `search.h:593`, Obsidian d ≤ 11, 87·d, Stormphrax d ≤ 12 | 0,73 |
| IIR PV düğümlerde de, d ≥ 4 (`EXP_IIR`) | yalnız PV dışı, d ≥ 5 (satır 439) | Patricia `search.h:622` | 1,02 |
| LMP derinlik 7'ye, futility derinlik 8'e (`EXP_FUT`) | d ≤ 4 (satır 513–516) | Patricia LMP d < 6, futility d < 9; Obsidian futility d ≤ 10 | 0,94 |
| **Hepsi birlikte** (şah uzatması ≤ 6 ile) | | | **0,52** |

Önemli uyarı: ağacın küçülmesi Elo demek değil. Geçmişte futility derinliği 7 (fut-7) muhtemelen RED çıktı. Her biri ayrı SPRT ister. Deney yaması: `notlar/arama-olcum-2026-12-14/ablasyon.patch`.

## 3. Hamle kalitesi (160 konum, hakem Berserk d22)

Karar verilmiş konumlar (iki skor da |800| üstü) çıkarıldı, kalan ~148 konum. Kayıp = hakemin en iyi hamlesi − seçilen hamle (cp, ≥0).

| Koşul | Ort. kayıp | ≥50 cp hata | ≥100 cp hata | Hakemle aynı hamle |
|---|---|---|---|---|
| **Vezir 1 sn** | 15,9 | 18 | 3 | 88/148 |
| **Vezir 4 sn** | 12,3 | 14 | 3 | 90/148 |
| pawn 1 sn | 13,2 | 13 | 5 | 95/149 |
| Patricia 1 sn | 10,3 | 6 | 3 | 96/149 |
| Ethereal 1 sn (ağsız) | 8,6 | 8 | 2 | 91/148 |
| Stormphrax 1 sn | 6,2 | 5 | 2 | 104/148 |
| Obsidian 1 sn | 3,8 | 2 | 1 | 116/149 |

Dört kat süre Vezir'i yalnız pawn'ın 1 saniyesi düzeyine çıkarıyor. Örneklem küçük (ortalamada kabaca ±3 cp oynama), ama sıralama net: açık, "biraz daha derin arama" ile kapanacak boyutta değil.

## 4. Değerlendirme doğruluğu (160 konum)

Her motorun `go depth 1` ve `go depth 6` skoru ile hakem skoru arasındaki ilişki (|hakem| ≤ 600 olan 130 konum).
Skor ölçekleri motorlar arasında farklı olduğu için sıra ilişkisine (Spearman) de bakıldı.

| Motor | d1 Pearson | d1 Spearman | d1 işaret uyumu (\|hakem\| ≥ 60) | d6 Pearson | d6 Spearman |
|---|---|---|---|---|---|
| **Vezir** | **0,66** | **0,66** | 48/58 | 0,84 | 0,78 |
| pawn | 0,79 | 0,79 | 55/58 | 0,84 | 0,79 |
| Patricia | 0,77 | 0,74 | 50/58 | 0,88 | 0,83 |
| Obsidian | 0,71 | 0,78 | 55/58 | 0,88 | 0,86 |
| Stormphrax | 0,69 | 0,73 | 53/58 | 0,90 | 0,91 |

(Ethereal'in ağsız sürümünün skorları bu ölçüme uymadı, çıkarıldı.)
Ağımız ağlı rakiplerin en zayıfı. pawn'ın ağı (32 şah kovası × 768 → 512, 4 çıkış kovası + doğrudan PSQT, `pawn/src/NNUE.hpp:14–18`) bizimkiyle aynı derinlikte arıyor ve çok daha isabetli: pawn'a karşı 55 yenilginin ana sebebi bu.

Rakiplerin ağları: Weiawaga 4 şah kovası × 768 → 1024, 8 çıkış kovası (`Weiawaga/src/nnue.rs:389–394`); Patricia 3 ayrı ağ; Stormphrax/Obsidian/Berserk çok daha büyük ve çok katmanlı. Bizim ağ: tek katman 768 → 512, kova yok, 234 M kendi konumu (5000 düğümle etiketli); aynı türden daha çok veri artık getirmiyor (512b +1,6, Net 4 −0,9).

## 5. Arama özellikleri: satır satır karşılaştırma

| Özellik | Vezir (`cengine/search.h`) | Rakipler |
|---|---|---|
| Şah uzatması | her şahta +1, her derinlikte (384) | Patricia yalnız d < 8 (804); Ethereal, pawn, Weiawaga, Lynx her şahta; Stockfish/Obsidian/Stormphrax/Berserk yok (tekil uzatma var) |
| Boş hamle R | 2 + (d≥6) + (d≥10) + min(2, (eval−beta)/200) → 2..6 (427–428) | Patricia 4 + d/5 + min(3, ../175); Obsidian 4 + d/3 + ..; pawn 4 + min(6, ../200); Berserk tabanlı + d·ölçek + eval |
| Ters futility | d ≤ 6, 110·d (iyileşirken 85·d), dönüş eval − pay (424) | Patricia d ≤ 10, 85·(d − iyileşme), dönüş (eval+beta)/2; Obsidian d ≤ 11, 87·d; Stormphrax d ≤ 12, 85·d + 7·d² − iyileşme |
| Razoring | yalnız d = 1, eval + 280 ≤ alfa (419) | Patricia d < 5, eval + 400·d < alfa; Obsidian 352·d; Stormphrax 347·d |
| IIR | TT hamlesi yoksa, PV dışı, d ≥ 5 (439) | Patricia: PV ya da kesme düğümü, d > 2 |
| LMP | d ≤ 4, (3 + d²) / (iyileşmiyorsa 2) (513) | Patricia d < 6, 2 + d²/(2 − iyileşme); Berserk tablo, d'ye göre |
| Futility | d ≤ 4, eval + 90 + 90·d (515) | Patricia d < 9, eval + 98 + 121·lmr_d; Obsidian d ≤ 10, 159 + 153·d; pawn d < 12 |
| Geçmiş budaması | yok (HISTPRUNE kapalı) | Patricia lmr_d < 4, geçmiş < −4096·lmr_d (749); Stormphrax sessiz/gürültülü ayrı |
| SEE budaması | d ≤ 8, sessiz −60·d, alma −25·d² (472) | Patricia d < 7, −94·d / −86·d; Obsidian −21 / −96; benzer düzey |
| Tekil uzatma | kapalı (denendi, tutmadı) | hepsinde; çift/üçlü uzatma, multi-cut, negatif uzatma (Patricia 767–791) |
| ProbCut | yok | Patricia (626–674), Obsidian, Stormphrax, Berserk |
| LMR | 64×64 tablo, PV −1, iyileşmiyorsa +1, öldürücü −1, geçmiş/6000; almalar (iyi SEE) ve şah çeken hamleler azaltılmıyor (527–535). Yeniden arama oranı yalnız %1,6 | Patricia: almalar R/2, şah çeken −1, kesme düğümü +1, TT derinliği −1, kesme sayısı +1, "daha derin/daha sığ" yeniden arama (812–841); Stormphrax/Obsidian kesirli |
| Geçmiş güncellemesi | bonus = d² (en çok 400) ×16, 16384 tavan (556, 265); sığda çok küçük, derinde çok büyük | Patricia min(291·(d−1+..), 2476); Obsidian 175·d (en çok 1409); doğrusal |
| Devam geçmişi | 1 yarım hamle | Patricia 1, 2, 4; Stormphrax 1, 2, 4, 6 |
| Düzeltme geçmişi | kapalı (tek tablo denendi) | Patricia piyon + 2 taş + devam (171–198); Stormphrax 5 tablo |
| TT | tek girişli yuva, 16 bayt (54) | Patricia/Stormphrax/Berserk 3–4 girişli küme |
| Quiescence | tüm iyi almalar, TT hamlesi sıralamada kullanılmıyor (292) | Patricia en çok 2 hamle (363), SEE eşiği −107 |
| Süre yönetimi | yumuşak sınır sabit (TMNODES adayı +5 ± 6) | Stormphrax/Obsidian/Weiawaga: düğüm payı + en iyi hamle kararlılığı + puan eğilimi |
| Akümülatör | her hamlede hemen, iki taraf; tüm `Pos` (2,2 KB) kopyalanıyor | Stockfish/Stormphrax/Berserk tembel güncelleme; ayrı akümülatör yığını |

## 6. Öncelikli değişiklik listesi

Her madde ayrı SPRT ile ölçülür (Windows, fastchess, 10+0,1; kabul edilenler sonra 40+0,4 ile doğrulanır). Elo aralıkları tahmin; "belirsizlik" o tahmine ne kadar güvendiğimi söylüyor. **Bunları toplamayın:** birbirleriyle çakışıyorlar, bir kısmı sıfır ya da eksi çıkacak.

| # | Değişiklik | Kanıt | Tahmini etki | Belirsizlik | İş |
|---|---|---|---|---|---|
| 1 | **Akümülatörü tembel/kaynaştırılmış güncelle**: `Pos` kopyasından akümülatörü çıkar, çocuk = ebeveyn + fark tek geçişte; değerlendirme gerekmezse (TT kesmesi, tekrar, TT'de eval var) hiç hesaplama | Profil: arama komutlarının %57'si akümülatör, %5 kopya | Hız +%10…25 → +5…15 Elo | Hız kısmı düşük (düğüm sayısı birebir aynı kalır, bench ile doğrulanır); Elo karşılığı orta | 1 gün |
| 2 | **Ters futility'yi genişlet** (d ≤ 8–10, pay ~85·(d − iyileşme), dönüş (eval+beta)/2) | Ağaç −%27; Patricia/Obsidian/Stormphrax'ın üçü de böyle | 0…+15 | Orta; marj ayarı gerekebilir | Birkaç saat + 1 gece test |
| 3 | **Boş hamle R'yi büyüt** (4 + d/5 + min(3, ..)) | Ağaç −%15; tüm rakiplerde R ≥ 4 | 0…+12 | Orta | Birkaç saat + 1 gece |
| 4 | **Şah uzatmasını sınırla** (ör. yalnız d ≤ 6, ya da yalnız ilk 2·derinlik yarım hamlede) | Ağaç −%7 (tamamen kaldırınca −%32, ama tekil uzatma olmadan riskli) | −5…+10 | Yüksek: rakiplerin yarısı tam şah uzatması kullanıyor | 1 gece |
| 5 | **Ağ: çıkış kovaları (8, taş sayısına göre)**, sonra 4 şah kovası (yatay aynalı) | Değerlendirme ilişkisi en zayıf bizde; pawn/Weiawaga aynı derinlikte bizi eziyor; 2800+ ağların hepsinde kova var | Çıkış kovaları +10…40; şah kovaları +0…40 (234 M veriyle yetmeyebilir) | **Yüksek**; veri miktarı sınırlayıcı olabilir | train.c'ye ekleme ya da bullet (RTX 3060): 2–5 gün + eğitim |
| 6 | **Veri kalitesi**: daha derin etiket (5000 → 15–20 k düğüm) ya da açık Leela verisi | Aynı türden daha çok veri artık getirmiyor (512b +1,6, Net 4 −0,9) | +0…60 | Çok yüksek; en pahalı ama en büyük olası kazanç | Haftalar (Windows gece datagen) |
| 7 | Geçmiş bonusunu doğrusal yap (min(≈170·d, ≈1500)), malus ayrı | Sığ derinlikte (kesmelerin çoğu orada) öğrenme çok yavaş | 0…+10 | Orta | Birkaç saat |
| 8 | LMR: iyi almaları ve şah çekenleri de (daha az) azalt; "daha derin/sığ" yeniden arama | Yeniden arama oranı %1,6, rakipler daha agresif | 0…+10 | Orta; CUTNODE denemesi −0,4 çıkmıştı | 1 gün |
| 9 | Süre: TMNODES'u uzun testle bitir | +5 ± 6 (LLR 1,47) | 0…+10 | Orta | 1 gece |
| 10 | Tekil uzatma ve düzeltme geçmişini **tam biçimiyle** yeniden dene (2–4 sonrası, ayarlarla) | Hepsinde var, bizde eksik biçimi tutmadı | 0…+20 her biri | Yüksek | 1–2 gün her biri |
| 11 | SPSA ile parametre ayarı (yukarıdakiler oturduktan sonra) | Rakiplerin hepsi ayarlı | +5…30 | Yüksek; çok makine zamanı | Hafta sonu + geceler |

Madde 5–6 (ağ ve veri) için ayrıntılı plan ayrı notta: `notlar/buyuk-ag-plani-2026-12-14.md` (Leela verisi + bullet/RTX 3060 + 1024 gizli ve 8 çıkış kovası). Buradaki ölçümler o planı destekliyor: açığın en büyük parçası ağda.

**Beklemeyin:** AVX2 (+%7 hız) ve AVX-512 (+%1,5) derlemeleri; aynı veriyle daha uzun/daha büyük eğitim; tek başına "derinlik artsın" diye yapılan budamalar.

**Gerçekçi beklenti:** 1–4 ve 7–9 (arama + hız) birkaç gecelik iş ve her biri tek basamaklı ya da düşük iki basamaklı Elo. pawn ve Weiawaga ile aradaki 1+1'de +400'lük fark bunlarla kapanmaz; asıl büyük kalem ağ (5–6) ve en belirsiz olan da o.

## 7. Sınırlar

- 40 ve 160 konum küçük örneklem; hamle kaybı ortalamasında kabaca ±3 cp, ilişki katsayılarında ±0,05 oynama var.
- Hakem (Berserk) gerçek değil; ölçek dönüşümü motorlar arasında farklı.
- Ağaç boyu Elo değildir; budama değişiklikleri ancak maçla değerlendirilebilir.
- Weiawaga ve Lynx çalıştırılamadı (ağ indirilemedi, dotnet yok); onlarla ilgili derinlik sayıları 7 Ara Mac maçının kayıtlarından.
- Ölçümler bulutta; Windows'ta (i5-11400F) hız oranları benzer olmalı ama birebir değil.

## 8. SPRT sonuçları (14–15 Ara, Windows i5-11400F, fastchess, UHO açılışları, eski 512 ağla eşleşmeli)

| Test | Süre | Sınır | Sonuç | Elo | Oyun |
|---|---|---|---|---|---|
| Tembel akümülatör (hiz14) | 5+0.05 | [-3, 1] | KABUL | +11,5 ± 8,0 | 2642 |
| NMP_BIG (nmp14) | 8+0.08 | [0, 5] | KABUL | +7,6 ± 5,7 | 5186 |
| RFP_WIDE (rfp14) | 8+0.08 | [0, 5] | karar yok | +2,1 ± 5,3 | 6000 |
| CHK_EXT_D=6 (chk14) | 8+0.08 | [0, 5] | RED | −2,8 ± 5,8 | 4856 |
| AVX2 exe ile WASM (avx2-wasm) | 10+0.1 | [0, 10] | KABUL | +34,6 ± 19,3 | 454 |
| Leela verili 512 ağ (a512-leela) | 5+0.05 | [0, 5] | KABUL | +64,0 ± 18,8 | 686 |

Main'e giren: tembel akümülatör ve NMP_BIG (varsayılan açık). Leela ağı ile birlikte (e437d37 üstüne) bulutta 40 konum d12 kontrolü: NMP_BIG=0 derlemesi önceki main ile düğüm düğüm ve en iyi hamle olarak aynı; NMP_BIG açıkken düğümler %7 daha az. RFP_WIDE ve CHK_EXT_D bayrakları kapalı kaldı (RFP başka pay/derinlikle yeniden denenebilir).

### 16 Ara: RFP pay denemeleri (Leela ağı + NMP_BIG + tembel akümülatör üstüne, 8+0.08, [0, 5])

| Aday | Sonuç | Elo | Oyun |
|---|---|---|---|
| rfpb15: derinlik 6, pay 80/60 (eski 110/85) | KABUL | +11,9 ± 7,8 | 2774 |
| rfpa15: derinlik 8, pay 90/70 | karar yok (LLR 2,75) | +6,4 ± 5,2 | 6000 |

Main'e giren: pay 80/60 (varsayılan). Bulutta 40 konum d12: aday exe ile düğüm düğüm aynı.
