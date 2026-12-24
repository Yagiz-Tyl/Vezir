# Gece planı ve paketi (24 Aralık 2026)

Motoru geliştirecek adımlar, bu gece yazılan kod, buluttaki ölçümler ve sıradaki işler. Güç kararını yalnız SPRT verir.

**Maç sonuçları (Windows, 24 Aralık):**

| Test | Sonuç |
|---|---|
| buyuk-24 (12 bayrak + hız, 690d790'a karşı, 8+0,08) | **KABUL +122,3 ± 18,7**, 414 oyun, 178G 38M 198B |
| kok-24 (üstüne KOK, 8+0,08) | **KABUL +29,7 ± 13,0**, 692 oyun, 194G 135M 363B |
| ortak-24 (üstüne CORR_ORTAK, 4 iş parçacığı, 4+0,04) | karar yok, +10,2 ± 8,7, 1600 oyun, 419G 372M 809B, LLR 1,93; kapalı kaldı, daha uzun maça aday |
| ag-w-24 (t1024-bt4 + 30 superbatch, hedefin %30'u oyun sonucu) | **RED −5,2 ± 7,1**, 2452 oyun, 571G 608M 1273B |

Bulut ölçümleri maçlardan önce yapıldı.

## 1. Yazılan kod (maçlardan sonra hepsi varsayılan açık)

| Bayrak | Ne yapar | Hamle kalitesi, tek başına |
|---|---|---|
| TT_KORU | alttan kalan düğüm eski tablo hamlesini silmez | +0,29 ± 0,38 |
| TT_KUME | tablo 4'lü kümeler; derin kayıt korunur | −0,18 ± 0,30 |
| LMR2 | azaltma 1/1024 hassas; kesme düğümü, PV izi, çocuk kesmeleri, düzeltme büyüklüğü birlikte | +0,73 ± 0,41 |
| BUDA2 | sığ budama azaltılmış derinliğe göre | −1,62 ± 0,46 |
| KES2 | ters futility, boş hamle, razoring yenilendi | −0,40 ± 0,39 |
| GEC2 | doğrusal bonus, 2 ve 4 hamle öncesinin geçmişi, piyon geçmişi | +1,35 ± 0,39 |
| QS2 | sakin aramada tablo hamlesi, hamle sınırı, orta dönüş | −0,22 ± 0,42 |
| PROBCUT, GERIBAK, SE2, SAHSIZ | iyi almayla erken kesme; azaltmayı geri verme; üç kat uzatma ve kısaltma; şahta otomatik uzatma yok | ayrı ölçülmedi |
| HIZ2 | tablo hamlesi üretimden önce denenir | hız işi |
| KOK | yarım derinliğin hamlesi (üstten taşan dahil), dar pencere, geçmişin 3/4'ü taşınır | bu ölçüm göremez |
| **KOK dışında hepsi** | | **+2,53 ± 0,44** |
| Karşılaştırma: main, iki kat düğüm | | +2,43 ± 0,31 |

Hamle kalitesi: 24.008 konum, hamle başına 50.000 düğüm, tek iş parçacığı; seçilen hamleyi Reckless 60.000 düğümle puanladı. Birim: beklenen puanın binde biri, ± %95 aralık.
Ölçümün sınırı: SPRT'de +68 veren tek iyi hamle uzatması burada fark göstermedi (−0,20 ± 0,30 kapatınca). Yani artı sonuç umut verir, güç kanıtı değildir; sıfır sonuç da işe yaramaz demek değildir.
Paketten tek parça çıkarınca fark belirsiz: BUDA2'siz +0,24 ± 0,38, KES2'siz +0,24 ± 0,37, QS2'siz −0,24 ± 0,37, SAHSIZ'sız −0,21 ± 0,37. BUDA2 tek başına zararlı, paketin içinde değil (LMR2 ve GEC2'nin sayılarına göre yazıldı); bu yüzden yalnız büyük pakette var.
İkinci, bağımsız 24.008 konumda çıkarma yeniden ölçüldü: KES2'siz +0,32 ± 0,37 (iki ölçüm birlikte +0,28 ± 0,26, saniyede düğüm de ~%4 artıyor), BUDA2'siz +0,07 ± 0,37, ikisi birden yokken +0,08 ± 0,37. KES2 sınırda: büyük paket geçerse kuyruktan sonra "KES2'siz paket" ayrı bir maçla denenmeli (`derle-paket.sh`'te HEPSI'deki `-DKES2=1`, `-DKES2=0` yapılır).
Uzun düşünmede de sürüyor: hamle başına 200.000 düğümle (12.004 konum) paket main'e göre +2,39 ± 0,47; aynı düğümde ortalama derinlik 12,5'ten 13,6'ya çıkıyor.
Sayı oynatmaları (24.008 konum, 50.000 düğüm, pakete göre) fark vermedi: azaltma tabanı 0 iken −0,16 ± 0,37, 800 iken +0,10 ± 0,36; yumuşak budama +0,03 ± 0,36, sert budama +0,09 ± 0,35. Bu sayılar ancak maçla (SPSA) ayarlanır.

Aynı hamleleri veren hız işleri (bayraksız): pext tablolar, eşikli SEE, tam genişlik akümülatör güncellemesi, iki geçişli hamle seçimi, tablo girdisini hamle seçilince isteme. main'e göre tek iş parçacığında yaklaşık +%12 (bulut, 12 ve 10 turluk iki ölçüm: 1,116 ve 1,121). Windows'ta ölçülmedi.
Büyük paket açıkken saniyedeki düğüm main'in %96'sı: hız kazancı, paketin düğüm başına daha çok iş yapmasına gidiyor (en çok GEC2 %6, QS2 ve KES2 %4'er). Puanlama döngüsünü tek geçişe çevirmek denendi, fark çıkmadı, alınmadı.

Ağ: çok katmanlı çıkış (CVN6, `cengine/katman.h`, eğitici mimarisi `k`). Dört işlemci hedefinde bit bit aynı, bağımsız referansla farkı 1 cp'nin altında. Gerçek eğitim yapılmadı.
Araç: `tools/spsa` + `AYAR=1` derlemesi (40 sayı UCI seçeneği).

Bot: **açılış süzgeci** (`BOT_KITAP_SUZGEC=<cp>`, varsayılan 0 = kapalı, öneri 20). VezirBOT'un 23–24 Ara gecesi biten 18 oyununda (3G 14B 1M) kitaptan ya da usta istatistiğinden gelen 129 hamle derin aramayla (Reckless, 4 milyon düğüm) puanlandı: hamle başına ortalama 3,2 cp, oyun başına ~23 cp kayıp; siyahla 10. hamlede üç oyunda −64, −83, −84. Sonra biten üç oyundan birinde (2589'luk rakiple beraberlik) −96; bunun ve −84'ün nedeni aynı kitap hamlesi, 1.d4 Af6 2.c4 c5 (−28 → −79), süzgeç onu eliyor. Süzgeç kitap hamlesini oynamadan önce motora kısaca (en çok 2 × 0,4 sn) sorar; motorun en iyi hamlesinden en az eşik kadar kötüyse eler ve normal düşünür. Aynı 129 hamlede 20 cp eşiği 13 hamleyi elerdi (derin aramaya göre ortalama 19 cp kötüydüler), yani oyun başına ~14 cp geri gelirdi. Botun ayarına yakın denemede (bugünkü motor, 4 iş parçacığı, arama başına 0,4 sn) 129 hamlenin 12'si elendi, toplam 417 cp kaybın 296'sı (%71) önlendi, 25 cp'den kötü hiçbir hamle kaçmadı. Örneklem küçük; motor maçları hazır açılışla oynandığı için SPRT ile ölçülemez, açıldıktan sonra 10. hamledeki ortalama puan bu geceyle karşılaştırılır (21 oyun: beyaz +33, siyah −42). Test: `bot/fake-kitap.test.mjs`.

## 2. Test kuyruğu

`tools/uci-kuyruk/gece-24ara/` (anlatım: OKU.md). Tek komut; bot oyunu bitince kapanır, sonunda geçenlerle açılır.

| Sıra | Test | Süre | En çok |
|---|---|---|---|
| 1 | buyuk-24: hız + KOK dışında bütün bayraklar, main'e karşı | 8+0,08 | 4000 oyun, ~2,7 sa (geçecekse genelde çok daha erken biter) |
| 2a | geçerse kok-24: üstüne KOK | 8+0,08 | 4000 oyun, ~2,7 sa |
| 2b | ortak-24: üstüne CORR_ORTAK, 4 iş parçacığı | 4+0,04 | 1600 oyun, ~4 sa |
| 2' | geçmezse altı paket tek tek (tablo, geçmiş, azaltma, düğüm, uzatma, sakin) | 8+0,08 | her biri 3000 oyun, ~2 sa |
| 3 | ağ w: bugünkü ağ 30 superbatch daha, hedefin %30'u oyun sonucu; uyum denetimi; maç | 8+0,08 | ~1,5 sa eğitim + 4000 oyun |

Süreler önceki Windows maçlarındaki ~1500 oyun/saatten tahmin.

## 3. Sıradaki adımlar ve neye bağlı oldukları

| Adım | Süre | Ne belirler |
|---|---|---|
| 1. gün: kuyruk | 5–13 sa | büyük paket geçerse 3. adım onun sayılarıyla; geçmezse geçen parçalarla |
| Büyük paket geçtiyse, boş kalan bir aralıkta: KES2'siz paket, pakete karşı | en çok ~2,7 sa | geçerse KES2 atılır, kod sadeleşir |
| 2. gece: çok katmanlı ağ (`egit-k.ps1`, 200 superbatch) | ~9 sa + maç | geçerse sonraki ağlar `k` ile; geçmezse önce hız (SEYREK cezası), sonra H/L boyları |
| 3. ve 4. gece: SPSA, 4+0,04, gece başına ~30.000 oyun | 2 gece + SPRT | sayılar oynadıysa bir tur daha; oynamadıysa bırak |
| 5. gece ve sonrası: BT4 etiketli mart–haziran 2024 ile en iyi mimariyi uzun eğitme | indirme (disk 24 GB, yer açmak gerekir) + 10–20 sa | geçerse 2. aşama (oyun sonucu) tekrar |
| Sonra: birleşik akümülatör, yeni kayıp incelemesi, SPSA 2. tur | | |

SPSA ağdan sonra: ağ değişince puan ölçeği değişir, sayılar yeniden ayar ister.

## 4. Ertelenenler ve nedeni
- **Rust:** aynı LLVM derleyici arkası; tek başına Elo getirmesi beklenmez. Güçlü Rust motorlarının gücü aramadan ve ağdan geliyor. Taşıma haftalar sürer, bu sürede ölçülmüş adımlar bekler. Karar: önce yukarıdaki liste.
- **Rattle** (github.com/anthropics/rattle, 17–18 Ara 2026'da yayımlandı): araştırma önizlemesi, üretim için önerilmiyor, bakım yapılmıyor, yalnız x86-64 Linux. Bot Windows'ta, uygulama WASM'da çalıştığı için şu an kullanılamaz.
- Beraberlik ölçekleme, contempt, Syzygy, daha büyük tablo, aynı tür ek veri: önceki ölçümlerde kazanç yok.

## 5. Kaynakta ölçülmüş sayılar
Başka motorların kendi maçlarında (kendi eski sürümlerine karşı) ölçülen Elo. Vezir'de aynısı çıkmaz; hepsi bir arada toplanmaz.

| Fikir | Kaynak | Ölçüm (kısa süre) | Bizdeki bayrak |
|---|---|---|---|
| Alttan kalan düğümde tablo hamlesini koru | Reckless #99 | +38,9 | tablo |
| Kümeli tablo + ham değer | Reckless | +20,3 | tablo |
| Kesme düğümünü daha çok azalt | Reckless | +7,4 | azaltma |
| PV izinde daha az azalt | Reckless | +9 | azaltma |
| Çocukların kesme sayısı | Reckless | +6 | azaltma |
| Şah çekene daha az azalt | Reckless | +10,9 | azaltma |
| Her derinlikte hamle sayısı sınırı | Reckless | +13,7 | budama |
| Boş hamle yalnız kesme düğümünde | Reckless | +9,2 | düğüm budaması |
| Ters futility orta dönüş | Reckless | +9,7 | düğüm budaması |
| Razoring | Reckless | +8,9 | düğüm budaması |
| ProbCut | Reckless | +7,2 | düğüm budaması |
| Azaltmayı geri ver (hindsight) | Reckless | +6 | düğüm budaması |
| Çoklu kesme, iki kat uzatma | Reckless | +14,2 / +9,4 | uzatma |
| Piyon geçmişi | Reckless | +4,4 / +2,1 (uzun) | geçmiş |
| Sakin arama: tablo hamlesi, hamle sınırı | Reckless | +7,5 / +5,5 | sakin arama |
| Sakin aramada orta dönüş | Berserk | +5,1 / +3,4 (uzun) | sakin arama |
| Çok katmanlı ağ | Reckless | +27,8, sonra +8,5 ve +13,5 (uzun) | ağ k |
| Oyun sonucuyla kısa ikinci eğitim | Berserk | +11,7 (uzun) | ağ w |
| Arama sayılarını otomatik ayarlama (tur başı) | Reckless | +6…+11 (50–200 bin oyun) | SPSA |
