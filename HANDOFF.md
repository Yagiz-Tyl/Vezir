# Devir notu (6 Aralık 2026)

> **25 Ara 2026: ağ paketi 26 HAZIR ve ONAYLI, 25 Aralık paketi bitince başlayacak.** Piyon çifti girdileri, vezirli çıkış kovası, kararı belli konumları azaltma ve yeni öğrenme hızı düzeni tek eğitimde (`NNUE_PP`, `NNUE_VK`, CVN7; varsayılan ağ değişmedi). Paket `tools/uci-kuyruk/ag-26`, gerekçe ve denetimler `notlar/ag-paketi-2026-12-25.md`.
>
> **25 Ara 2026: 3000 hedefi, ikinci paket HAZIR, Windows'ta başlatılmadı (Yağız'ın onayı bekleniyor).** Bulutta eşit düğümle geçen aramalar: SIRA2, LMR3, KUCUK3, SPSA sayıları (hepsi varsayılan kapalı; `tools/uci-kuyruk/gece-25ara/yeni-bayraklar.txt`). Hepsi birlikte main'e karşı bulutta 5+0,05'te +66,7 ± 13,0 (745 oyun). Paket: yeni arama → ortak tablolar → çok katmanlı ağ. Plan ve ölçümler: `notlar/3000-plani-2026-12-25.md`.

> **24 Ara 2026: yeni arama paketi KABUL, varsayılan.** 12 bayrak (`cengine/search.h`: TT_KORU, TT_KUME, LMR2, BUDA2, KES2, PROBCUT, GERIBAK, GEC2, SE2, SAHSIZ, QS2, HIZ2) ile aynı hamleleri veren hız işleri birlikte, 690d790'a karşı **+122,3 ± 18,7 KABUL** (414 oyun, 178G 38M 198B, 8+0,08, Windows, SPRT [0,5]). Tek tek ölçülmediler; erken biten maçın sayısı gerçek farktan yüksek olabilir. Hepsi (KOK dahil) 0 iken düğümler 690d790 ile aynı (`uci-dene.sh`: 12 bayrak 1.388.902, hepsi kapalı 2.617.001, KOK ile 1.474.408). Üstüne KOK (kök hamlesi ve pencere) **+29,7 ± 13,0 KABUL** (692 oyun, 194G 135M 363B, 8+0,08), varsayılan. CORR_ORTAK (iş parçacıkları ortak düzeltme tablosu) karar yok: +10,2 ± 8,7 (1600 oyun, 4 iş parçacığı, 4+0,04, LLR 1,93), kapalı kaldı; daha uzun maça aday. Oyun sonucuyla kısa ek eğitim (ağ w: t1024-bt4 + 30 superbatch, WDL 0,3) **RED** −5,2 ± 7,1 (2452 oyun), ağ değişmedi. **VezirBOT 24 Ara 19:52'den (TR) beri** bu sürümle (`a-10.exe`, 11 iş parçacığı, ağ t1024-bt4) ve açılış süzgeciyle oynuyor. Kuyruk: `tools/uci-kuyruk/gece-24ara/` (OKU.md), bot sonunda geçenlerle kendiliğinden açılır. Aynı işte: çok katmanlı ağ kodu (CVN6, `cengine/katman.h`, eğitici mimarisi `k`; gerçek eğitim yapılmadı), SPSA aracı (`tools/spsa`, `AYAR=1`), bota açılış süzgeci (`BOT_KITAP_SUZGEC=20`; kodda varsayılan kapalı, Yağız 24 Ara'da VezirBOT için açtırdı). Sıradaki adaylar: KES2'siz paket, SPSA. Plan ve ölçümler: `notlar/gece-plani-2026-12-24.md`.

> **24 Ara 2026: yeniden puanlı veriyle sürdürülen ağ KABUL, varsayılan; bot hepsiyle açık.** `cengine/nets/cv-nnue-1024kt-bt4.nnue` (CVN5, 43 MB, SHA-256 6a05e006…2047312): t1024-512'nin 160 → 210 superbatch devamı, BT4 etiketli test80 oca + şub 2024 (HF xushawn/test80-bt4-relabel, ODbL), LR 0,0015 kosinüs (devam noktasında ~2e-4), WDL 0, EVAL_SCALE 400, ~2,5 sa. Önceki ağa karşı **+11,2 ± 7,5 KABUL** (2744 oyun, 727G 639M 1378B, 8+0,08, SPRT [0,5]). **VezirBOT 24 Ara 00:03'ten beri** bu ağ + 23 Ara'nın dört adımıyla 11 iş parçacığı oynuyor (`VezirBOT\vezir-uci.exe` + `vezir-ag.nnue`; önceki exe `vezir-uci-c1024-yedek-2312.exe`).

> **23 Ara 2026: hız paketi + tek iyi hamle + düzeltme tabloları + iş parçacığı oylaması KABUL, varsayılan.** Hepsi Windows'ta, her biri öncekinin üstüne (`guc-23ara\sonuclar\ozet.txt`):
> - **Hız paketi** +40,5 ± 14,0 (758 oyun, 8+0,08, SPRT [-3,1]): 2 MB büyük sayfa (`cengine/buyuk-sayfa.h`), tablo girdisini önceden okuma, profille derleme (`PGO=<profil dosyası> cengine/build-uci.sh`). Düğümler aynı; tek başına %7,6, 11 iş parçacığında %10,5 hız. 10 oyun yan yana oynanırken bellek darlığı yüzünden kazanç daha büyük, botta bu kadarını bekleme. Windows'ta "bellekteki sayfaları kilitle" izni gerekir (`tools/buyuk-sayfa/Buyuk-Sayfa-Izni.bat`, bir kez + yeniden başlatma; Yağız yaptı). İzin yoksa motor normal sayfayla çalışır; `uci` cevabında "buyuk sayfa: tablo acik…" yazar.
> - **Tek iyi hamle uzatması** (SINGULAR, doğru kurulum) +68,5 ± 16,7 (442 oyun, 10+0,1, SPRT [0,5]).
> - **Düzeltme tabloları** (CORRHIST: piyon, renk başına taş, son iki hamle; sakin aramada da) +15,8 ± 9,2 (1652 oyun, 8+0,08, SPRT [0,5]). Çok iş parçacıklı WASM belleği bu yüzden TT + 192 MB.
> - **İş parçacığı oylaması** (OYLAMA: hamleyi bütün iş parçacıkları derinlik ve puan ağırlığıyla seçer) +22,4 ± 11,4 (1086 oyun, 4 iş parçacığı, 4+0,04, SPRT [0,5]).
> - **Bot exe'si:** gömülü ağı boş derlenen exe yanındaki `vezir-ag.nnue`'yu yükler (`PGO_AG=<ağ>` ile profil alınır). Ortak düzeltme tabloları (CORR_ORTAK) kapalı, ölçüm sırada. Süreç ve sonraki adımlar: `notlar/guc-adimlari-2026-12-23.md`.

> **22 Ara 2026: tehdit girdileri KABUL, varsayılan.** `cengine/nets/cv-nnue-1024kt-leela4.nnue` (CVN5, 43 MB, SHA-256 765425ca…724aa3d7): şah kovalı 1024 ağ + 53.564 "hangi taş neye saldırıyor" girdisi (gizli katmanın ilk 512 nöronuna bağlı), aynı 4 aylık Leela verisi, 160 superbatch (`vezir-egit egit t`, HT=512, ~7 sa). Önceki varsayılan c1024-4ay'a karşı **+47,4 ± 16,4 KABUL** (686 oyun, 233G 140M 313B, 5+0,05, SPRT [0,5]); hız kaybı maçın içinde. Kod `cengine/tehdit.h`. **VezirBOT'a henüz konmadı** (bot kapalı, Yağız "aç" deyince): exe `TT_BITS=25 ARCH=x86-64-v4 cengine/build-uci.sh`, bot açılmadan önce `vezir-uci.exe` yedeklenip değiştirilecek. WASM paketi bu ağla ~56 MB; uygulama için boyu ve hızı ayrıca değerlendirilmeli. Ayrıntı: `notlar/buyuk-ag-plani-2026-12-14.md` §7.

> **21 Ara 2026: şah kovalı ağ (C) KABUL.** `cengine/nets/cv-nnue-1024k-leela4.nnue` (CVN4: (768 × 10 şah kovası, yatay aynalı → 1024) × 2 → SCReLU → 8 çıkış kovası; SHA-256 1ed7a1ad…a16bca21), aynı 4 aylık Leela verisi, bullet 160 superbatch (`vezir-egit egit c`, ~3,5 sa). b1024-4ay'a karşı **+31,8 ± 13,7 KABUL** (996 oyun, 308G 217M 471B, 5+0,05, SPRT [0,5]). Motor şah kova değiştirince akümülatörü iş parçacığı başına önbellekten farkla kurar; eski ağlar düğüm düğüm aynı. Eğitimde 10. ve son kayıtta `dene-karsilastir.ps1` eğitici↔motor uyumunu denetler (2,6 / 2,3 cp). Windows: `egitim-gpu\c-egitim.ps1`, `durum-c.txt`, maç `sprt-d\`. 22 Ara'ya kadar varsayılandı. **22 Ara: aynı düzenle 1536 RED** (−5,9 ± 7,4, 3164 oyun), 1024 kalıyor. Ayrıntı: `notlar/buyuk-ag-plani-2026-12-14.md` §7.

> **19 Ara 2026: bot saat beraberliği.** FpqTJpXQ (1+0, HalucynekBOT) tablo-beraberlik oyun sonunda (aynı renk filli F+2P – F+P) rakibin 10 beraberlik teklifi yok sayılıp süreden kaybedildi. Artık (dal `claude/project-thread-fabqo1`): tablo beraberlik derken saatimiz rakibin 1,2 katını geçmiyorsa, ya da artışsız oyunda < 10 sn, rakibin %60'ından az, ≤ 12 taş, son iki |cp| ≤ 100 iken beraberlik teklif edilir / kabul edilir (`clockDrawOk`, `BOT_CLOCK_DRAW=0` kapatır). Hamle başı kayıp artık saat düşüşü − arama süresiyle ölçülüyor (eskisi hep 150'de takılıydı), tablo beraberlikte artışsız oyunda arama bütçesi 1/3, tablo sorgusu az saatte kalan/40 ms. `BOT_MIN_BULLET_INC=1` artışsız bullet davetlerini reddeder (varsayılan kapalı). Günlük bot-bot oyun sınırı: son 24 saatte 100 bot oyunu dolunca botların davetleri `later` ile reddedilir, kendi davetlerimiz durur (insanlara sınır yok; sayaç `bot-botlara-karsi.json`, `BOT_DAILY_BOT_GAMES` değiştirir, 0 kapatır).

> **16 Ara 2026: RFP payı 80/60 (+11,9 KABUL) main'de.** VezirBOT (yeni bot hesabı) Windows'ta vezir-windows\VezirBOT\ klasöründen açılıyor (Botu-Baslat-11.bat; bot kodu PR #5 + PR #7, dal claude/project-thread-mi9nmh).

> **15 Ara 2026: arama SPRT'leri bitti.** Main'de: tembel akümülatör (+11,5) ve NMP_BIG (+7,6) varsayılan; şah uzatması sınırı RED, RFP genişletme karar yok; AVX2 exe WASM'a karşı +34,6 KABUL (bot exe ile oynamalı); Leela ağı +64 KABUL. Tablo: karşılaştırma notunun 8. bölümü.

> **14 Ara 2026: güçlü motorlarla ölçümlü karşılaştırma** `notlar/guclu-motorlar-karsilastirma-2026-12-14.md`. Özet: hızımız rakiplerle aynı düzeyde; ağacımız 2,3–8 kat büyük (tutucu budama) ama kayıpları derinlik açıklamıyor (pawn aynı derinlikte bizi eziyor); en zayıf halka ağ. Öncelikli liste notta; uygulama Yağız onayından sonra, her madde SPRT ile.

> **13 Ara 2026: repo ikiye ayrıldı.** Bu açık repo (`Yagiz-Tyl/Vezir`) yalnız motor, Lichess botu, test araçları, motor notları ve blogu içerir; lisansı "tüm hakları saklıdır" (açık kaynak değil, bkz. LICENSE). Açık kaynak lisansı (GPL, MIT vb.) ekleme, "açık kaynak" deme. Uygulama gizli `Yagiz-Tyl/Vezir-app` reposunda; uygulama kodu, iş planı ve satış notları buraya girmez. Motor değişince uygulama motoru o repoya kopyalayarak alır.

Bu dosya, Vezir'i eski Claude projesinden (bilgisayara bağlanamayan, yükseltilmiş proje) **Mac'teki Claude masaüstü uygulamasında açılan yeni projeye** taşımak için yazıldı. Yeni projedeki Claude: önce bunu baştan sona oku, sonra `notlar/` klasörüne bak. Eski uzun sohbetleri yeniden okumaya gerek yok.

## 0. Kullanıcı ve çalışma şekli

- Kullanıcı Yağız. **Gündelik Türkçe** konuş, kısa ve net. Teknik ayrıntıyı ancak sorarsa aç.
- **Doğrudan `main`'e commit/push etmek yerleşik pratik**, sorun yok. Büyük ya da riskli değişikliklerde PR da açılabilir (aşağıda açık iki PR var).
- **Blog sitesinde (docs/) ve yazılarda projenin Claude ile yapıldığı yazmayacak.** (5 Aralık'ta kaldırıldı.)
- Motor kuralı: **her değişiklik maçla ölçülür**, ölçülemeyen değişiklik motora girmez. Son karar SPRT ile.
- Motor C'de; kullanıcı aslında Rust istemişti (ortamda Rust hedefleri indirilemedi). İleride Rust'a geçiş aklında tutulacak.
- Kullanıcının bilgisayarları:
  - **Windows 10 masaüstü (i5 11. nesil):** Lichess botu, gece testleri ve veri üretimi burada çalışır, geceleri açık kalabilir.
  - **Mac (Apple M3):** yerel motor maçları (Cute Chess / BanksiaGUI) için. Yeni proje bu Mac'e bağlanacak.
- Eski projede hesabın "güvenilir cihaz" koruması yüzünden bilgisayara bağlanılamıyordu; taşınmanın sebebi bu.

## 1. Hatırlanması istenen işler (Pazar, 6 Aralık 2026)

Kullanıcı bunları özellikle hatırlatmamı istedi:

5. **Süre kontrolüne göre bot ayarı:** Lichess'te gerçek maçlar 3+2'de kalsın; bullet 1+0 ve diğer modlar Mac'te Cute Chess/Banksia ile test edilip ayarlansın. Bot şu an yalnız 3+2 davet ediyor (`BOT_AUTO_MINUTES` / `BOT_AUTO_INC`).

6 Ara: TM maçı bitti (yeni kazandı), PR #2 main'de, bot kayıtları incelendi (189 oyun, 112G 42M 35B, blitz 2326; son 5 kaybın kritik hatası saatte 116–129 sn varken). Veri: `veri-202612012029-0..4.bin` = 31,0 M konum (%92,9 benzersiz), Windows'ta 5 × 480 MB dosya daha var → Net 3 verisi yeterli. Uygulama özellikleri ve çoklu dil ayrı işlerde yürüyor.

## 2. Açık işler (şu anki durum)

| İş | Durum | Ne yapılacak |
|---|---|---|
| **PR #2** (`claude/project-thread-nc4vxb`): oyun sonu mesajı, aynı anda iki oyun, tablo beraberliğinde pasif oyun | **6 Ara'da main'e birleştirildi** | Yeni Windows paketi bu main'den derlendi (yeni TM dahil), kullanıcının kurması gerekiyor. |
| **PR #1** (`claude/project-thread-khl20u`): blog sitesi `docs/` + ilk yazı (TR + EN) | Açık | Birleştirince GitHub Pages: Settings → Pages → `main` / `/docs` → https://yagiz-tyl.github.io/vezir/ |
| **50 hamle / beraberliğe yakın oyun sonu ölçeklemesi** (`DRAWISH_SCALE`, `RULE50_SCALE`, search.h, varsayılan KAPALI) | Kod PR #2 dalında (3b2259d, d69bbdf). İkisi birlikte 760 oyunda −9 ± 19 Elo; yalnız `RULE50_SCALE` 760 oyunda −4 ± 18 (üstünken beraberlik %22 → %16,5 ama puan kazancı yok) | İkisi de kapalı kalsın. Daha uzun süre kontrolünde yeniden denenebilir. Düşük öncelik. |
| **TM eski vs yeni maçı** | **BİTTİ 6 Ara: yeni +159 ± 49 Elo** (Mac'te, Linux VM içinde UCI, 1+0.1, 140 oyun, +76 −16 =48, SPRT [0,10] KABUL; yeni oyun sonunda ~1,9 sn, eski ~3,5 sn bırakıyor; süreden kayıp yok) | Varsayılan artık `new` (botta `BOT_TM`, UCI'de `TimeManager`). Eskisi: `BOT_TM=old`. Maç aracı: Mac `~/Desktop/Vezir-UCI/tm-maci/` (`uci-match.mjs`, `parca.sh`). |
| **Mac UCI motoru** | GitHub Actions hazır | İndirme: https://github.com/Yagiz-Tyl/vezir/releases/download/mac-uci/Vezir-UCI-Mac.zip (her `cengine/**` push'unda otomatik güncellenir, `.github/workflows/mac-uci.yml`). **23 Ara:** Linux'ta çapraz derlenir (zig cc), çünkü GitHub'ın ücretsiz Mac makineleri sık sık atanmıyor ve iş 15 dk sonra düşüp posta atıyordu. Gerçek Mac denemesi ayrı akışta (`mac-uci-dene.yml`): düğüm sayısı Linux'takiyle aynı mı diye bakar (`cengine/uci-dene.sh`); makine bulunamazsa sürüm etkilenmez, motor Mac'te gerçekten bozuksa issue açılır. Kullanıcının Mac'inde henüz denenmedi. |
| **BanksiaGUI (Mac)** | Kuruldu (`/Applications/banksiagui-0.58`), `~/Desktop/Vezir-UCI/vezir-uci` çalışıyor | Claude'un Mac bağlantısı Mac içindeki bir Linux VM'dir (arm64, 4 çekirdek, 3,9 GB; GitHub/PyPI erişimi yok; gcc ve node var). Mac ikili dosyası orada çalışmaz; motor VM'de kaynaktan derlenir. VM'de arka plan süreci çağrı bitince ölür: uzun maçlar ~150 sn'lik parçalarla (`parca.sh`, kaldığı yerden devam eder). |
| **Mac gece maçı (rakip motorlar)** | **6 Ara kuruldu.** Paket GitHub Actions ile derlenir (`.github/workflows/gece-maci-mac.yml`, `tools/gece-maci/`), sürüm `gece-maci` → `Gece-Maci-Mac.tar.gz`. Rakipler: Patricia, Radiance, Tofiks, Lynx, Eubos, Weiawaga, Pawn; fastchess gauntlet, 8moves_v3 açılışları, 1+1, 4 oyun paralel, en çok 9 saat | Kurulum (Mac Terminal): `curl -L https://github.com/Yagiz-Tyl/vezir/releases/download/gece-maci/Gece-Maci-Mac.tar.gz \| tar xz -C ~/Desktop && ~/Desktop/Gece-Maci/baslat.sh`. Sonraki geceler `Gece-Maci.command`. Oyunlar `~/Desktop/Gece-Maci/oyunlar/`. **İlk gece (7 Ara, 455 oyun):** havuza −75 ± 35; Eubos/Tofiks/Radiance'a 119G 21M 60B, Lynx/Patricia/Pawn/Weiawaga'ya 3G 200M 63B. Kayıplar orta oyunda, derinlik açığı (22 vs 27–30). Rapor + PGN + 148 kritik konum: `notlar/gece-maclari/2026-12-07/`. |
| **Windows UCI .exe** (`vezir-uci-windows.zip`) | Kullanıcı çalıştığını teyit etmedi | Sor. |
| **Son Windows paketi kuruldu mu?** | Teyit yok | Kurulum: zip'teki `Chess Bot` içeriğini mevcut `Masaüstü\vezir-windows\Chess Bot` klasörünün üstüne kopyala, botu yeniden başlat. |
| **Net 3 / Net 4** | Net 3 (143,6 M konum: `veri-202612012029` net 1 etiketli 31,0 M + `veri-202612051050` net 2 etiketli 112,6 M) 6 Ara'da net 2'ye karşı **+178 ± 53 KABUL**; bot/datagen Net 3'te. **7 Ara: `cengine/nets/cv-nnue-3.nnue` repoda** (SHA-256 78B337A7…), `build-uci.sh` varsayılanı net 3; Mac UCI ve gece maçı paketi net 3 ile yeniden derlendi (7 Ara gece maçı net 2 ile oynanmıştı). **Net 4 eğitimi 7 Ara 19:23 Windows'ta başladı:** `net4-egit.ps1` / `Net4-Egit-Baslat.bat`, veri `veri-202612051050` + `veri-202612062223` (net 3 etiketli 56,7 M) = 169,3 M, SK=2.6 LR=0.003 λ0.75 30 epok; bitince `ag-modul.mjs` ile `motorlar\cv-nnue4.mjs`, kuyruğa `nnue-4` (net 4 vs net 3, SPRT [0,10]) ve gece testi otomatik. | **7 Ara:** nnue-4 elle DURDURULDU (1152 oyun −1,8 ± 14,2, net 3'le eşit; motora girmedi). Gece kuyruğu (Windows, `--is 4`, 22:05 başladı): `see-tam` (`SEE_PRUNE=1`), `fut-7` (`FUT_DEPTH=7 FUT_BASE=80 FUT_MUL=80`), ikisi de `cv-nnue3-ana.mjs`'e (main + net 3) karşı SPRT [0,5]; 512 ağ eğitimi (`net512-egit.ps1`, `train512.exe`, aynı 169,3 M veri) bitince `nnue-512` [0,10] kuyruğa kendiliğinden girer. 512 ağ WASM'de yalnız ~%9 yavaş (1,23 M vs 1,34 M nps). Mac gece maçını net 3 ile tekrarla. Analiz: `notlar/gece-maclari/2026-12-07/gece-analizi-2.md`. |
| **Blog / maskot** | Kapaklar Canva'da hazır, indirilmedi | §6'ya bak. |

**21 Ara: 4 aylık Leela verisiyle 1024 ağ KABUL, varsayılan.** `cengine/nets/cv-nnue-1024-leela4.nnue` (CVN3, aynı mimari, SHA-256 21913039…bfdc3344e): test80-2024 ocak+şubat+mart+nisan (v6 binpack, ~40 GB, aynı filtre), bullet 160 superbatch, WDL 0,25, LR 0,001, EVAL_SCALE 400. b1024-leela'ya karşı **+19,4 ± 10,3 KABUL** (1688 oyun, 490G 396M 802B, 5+0,05, SPRT [0,5], aynı exe + EvalFile). `build-uci.sh` varsayılanı bu ağ. Windows: betikler `egitim-gpu\indir-3ay.ps1`, `gece-4ay.ps1` (durum `durum-4ay.txt`, maç `sprt-c\`). 4 aylık veri şah kovası eğitimine kadar Windows'ta duruyor, sonra silinebilir (yeniden indirmek ~1 sa). Rakip motorlar ve hazır veri araştırması: `notlar/buyuk-ag-plani-2026-12-14.md` §8.

**18 Ara: 1024 ağ (B adımı) KABUL, varsayılan.** `cengine/nets/cv-nnue-1024-leela.nnue` (CVN3, 1.607.736 B, SHA-256 4cb9d4be…6c1f2d5844): (768 → 1024) × 2 → SCReLU → 8 çıkış kovası (kova = (taş sayısı − 2) / 4, bullet MaterialCount<8>), aynı Leela verisi, bullet ile RTX 3060'ta 60 superbatch (~1,9 M konum/sn). Leela verili 512 ağa karşı **+85,2 ± 21,1 KABUL** (524 oyun, 215G 89M 220B, 5+0,05, SPRT [0,5]); yerelde %11 yavaş (maçın içinde ölçüldü). Motor CVN3'ü `NNUE_OUT`/`NNUE_ACT` ile derler; `build.sh` ve `build-uci.sh` başlıktan okur, `build-uci.sh` varsayılanı artık bu ağ. Clang derlemesi gcc'den ~%10 hızlı (aynı düğüm sayısı; Windows startpos d17: gcc 1,55 M, clang 1,71 M nps; eski 512 clang 2,19 M). Bot exe'si (VezirBOT\vezir-uci.exe, eski 512 yedeği vezir-uci-512leela-yedek.exe) için `clang --target=x86_64-w64-mingw32 -fuse-ld=lld -O3 -march=x86-64-v3 -DSMP=1 -DSMP_TD_MAX=12 -DTT_BITS=25 -DNNUE_H=1024 -DNNUE_OUT=8 -DNNUE_ACT=1 -fno-strict-aliasing -static -Wl,--stack,16777216 uci.c -o vezir-uci.exe -lpthread -lm` (önce `build-uci.sh` ile `gen/uci-net.h` üretilir; `-fuse-ld=lld` şart: GNU ld ile bağlanan clang exe Windows'ta açılışta erişim ihlaliyle çöküyor). Windows'ta uzun işler `Invoke-CimMethod Win32_Process Create` ile başlatılmalı: Claude yardımcısı yeniden başlayınca altında açılanlar ölüyor. Sıradaki olası adım (C): şah kovaları; onaysız başlatılmaz.

**15 Ara: Leela verisiyle 512 ağ (GPU) KABUL, varsayılan.** `cengine/nets/cv-nnue-512-leela.nnue` (SHA-256 3901f68f…676fffac): aynı (768 → 512) × 2 → CReLU → 1 mimari, Leela test80-2024 şubat seti (3,16 milyar konum, filtreden 1,55 milyar), [bullet](https://github.com/jw1912/bullet) ile RTX 3060'ta 40 superbatch (4 milyar konum, ~1,9 M konum/sn, toplam ~35 dk), WDL 0,25, EVAL_SCALE 400 (veri puanı ≈ 2,6 × bizim santipiyon). Kendi verimizle eğitilmiş 512 ağa karşı **+64,0 ± 18,8 KABUL** (686 oyun, 5+0,05, SPRT [0,5]). Veri ODbL lisanslı: ağı dağıtırken README'deki atıf korunmalı (uygulamaya konursa uygulamada da). Eğitici `tools/bullet-egitim` (`vezir-egit`, Windows exe'si GitHub sürümü `gpu-egitici`, CUDA DLL'leri `cuda-dll-indir.ps1` ile NVIDIA'dan). UCI'de `EvalFile` seçeneği (ağı dosyadan yükler; maçlarda aynı exe ile iki ağı karşılaştırmak için). Plan ve sonraki adımlar (1024 + çıkış kovası + SCReLU, sonra şah kovaları): `notlar/buyuk-ag-plani-2026-12-14.md`. Windows'ta her şey `Masaüstü\vezir-windows\egitim-gpu`.

**10 Ara güncellemesi:** 512 gizli katmanlı ağ (`cengine/nets/cv-nnue-512.nnue`, SHA-256 b5b670b7…c87549c5, 177,7 M konum, doğrulama 0,00788) net 3'e karşı **+47,8 ± 24,3 KABUL** (373 oyun). Tam SEE de varsayılan. `build.sh` / `build-uci.sh` gizli katman boyunu ağ başlığından okuyor (`-DNNUE_H`), `build-uci.sh` varsayılanı artık 512 ağ. Bot dosyası (SEE + 512 + bekçi): `/mnt/project-files/paket/lichess-bot-see-512.mjs`. Bot paketi derlerken ağı ver: `cengine/build.sh cengine/nets/cv-nnue-512.nnue && npm run bot:build`.

**Akışlı eğitici (10 Ara):** `train.c` artık veriyi belleğe tümden almadan eğitebiliyor (`STREAM=1`, ya da veri 200 M konumu aşınca kendiliğinden). Bellekte yalnız karıştırma tamponu (`BUF_M`, varsayılan 32 M konum ≈ 1 GB) ve doğrulama örneği (`VAL_M`, en çok 4 M) durur; her epokta parçaların sırası karışır, tampona 8 rastgele parça dolar. Bellek modunun çıktısı eskisiyle bayt bayt aynı. 22,7 M konumluk denemede akışlı mod 77 MB (bellek modu 866 MB) kullandı, doğrulama kaybı 0,01030 / 0,01028. Windows exe'leri (THREADS=4, x86-64-v3): `/mnt/project-files/egitici-akisli/train.exe` (H=256) ve `train512.exe` (H=512). Derleme: `x86_64-w64-mingw32-gcc -O3 -march=x86-64-v3 -ffast-math -static -DH=512 -DTHREADS=4 cengine/train.c -o train512.exe -lpthread -lm`.

**İş parçacığı sınırı 12 (10 Ara):** WASM SMP ve UCI derlemeleri `SMP_TD_MAX=12` (önceden WASM'de 4 sabitti, `BOT_THREADS=11` verilse de 4 ile oynuyordu); bot `BOT_THREADS` en çok 12. Windows başlatıcı modları: `bot` (1 oyun × 4), `bot2` (`Botu-Baslat-2-Mac.bat`, 2 oyun × 4), `bot11` (`Botu-Baslat-11.bat`, 1 oyun × 11). Gece testi `eskiIs`/`yeniIs` alanlarıyla aynı SMP motorunun iki iş parçacığı sayısını karşılaştırır (tek oyun aynı anda): kuyruk satırı `is-11-vs-4` (500 ms/hamle, SPRT [0,10]). Paket: `/mnt/project-files/paket/is-parcacigi/`. Hangi bot ayarının açılacağını Yağız genelde Claude'a bırakıyor: veri/test geceleri 4, maç gereken gece 2 × 4, Elo yükseltmek için 11.

**Puan farkına göre contempt (aday, 10 Ara, varsayılan KAPALI):** Stockfihbot (2455?) maçında (1+2) bir piyon öndeyken üç kez tekrar: motor konumu 0 ile +25 arası görüyordu, beraberlik puanı 0 olduğundan tekrarı seçti (hata değil, beraberlik değeri). Bot: `BOT_RATING_CONTEMPT` (100 puan fark başına cp, aday 10 → 163 fark = 16 cp; en çok `BOT_RATING_CONTEMPT_MAX` 30; fark < 50 ise 0). Gece testi taraf başına `eskiMs/yeniMs` ve `eskiContempt/yeniContempt` alanları aldı. Ölçüm (paket `/mnt/project-files/paket/contempt/`): `zayifa-karsi-contempt-0` ile `-20` (yeni 200 ms, eski 100 ms, 3000'er oyun; aynı açılışlar) Elo farkı + `esite-karsi-contempt-20` SPRT [−10, 0] (eşite karşı zarar vermesin). Fark ≥ +5 Elo ve SPRT kabulse bot varsayılanı 10 yapılır.

**20 Ara: kaybettiğimiz botlardan dersler (`notlar/kayip-rakip-dersleri-2026-12-19.md`).** Yağız raporun tamamını onayladı. SPRT (Windows `uci-kuyruk`, bot kapalıyken): **TM2 süre planı KABUL** (10+0,1 +11,4 ± 7,6, 2344 oyun; 10+0 +40,6 ± 15,8, 740 oyun) ve **REP3** (oyun geçmişindeki konum ancak 3. kez beraberlik; zarar testi +1,0 ± 6,9, 3000 oyun, hata düzeltmesi) artık varsayılan; bot varsayılanı `BOT_TM=tm2` (`BOT_TM=new` önceki plan). Karar yok (motora girmedi, bayrak kapalı): QSPLUS +1,0, LMRDS +0,8, CONTSUM +2,7, HISTLIN +3,9 (hepsi 6000 oyun, 8+0,08). 21 Ara: THREATHIST KABUL +7,5 ± 5,6 (4518 oyun) → varsayılan; CORRFULL karar yok +1,3. Windows bekçisi `VezirBOT\Bot-Sonra-20Ara.ps1` kuyruk bitince `VezirBOT\yeni-20ara\` içindeki yeni exe + bot kodunu koyup botu açar (yedekler `*-yedek-1912.*`). Kural: bot ve test asla aynı anda çalışmaz. Yağız ileride Rust'a geçiş istiyor ("bi ara", ayrı iş).

## 3. Motor çalışma sırası (kullanıcıyla anlaşılan)

1. ~~**Süre yönetimi**~~ — 6 Ara'da KABUL edildi (+159 ± 49 Elo, 1+0.1), varsayılan `new`.
2. ~~**Tam SEE budaması.**~~ — 10 Ara'da KABUL (Yağız): gece testi 4000 oyun +8,9 ± 7,5 Elo (SPRT [0,5] sınırına ulaşmadı, LLR 2,22/2,94, ama kullanıcı kabul etti). `SEE_PRUNE` varsayılanı artık 1 (eski davranış `SEE_PRUNE=0`). fut-7 (−7,3 ± 8,9) büyük ihtimalle RED.
3. **Net 3** (oyun sonu / zugzwang verisi ağırlıklı, 30–50 M konum).
4. **Futility budaması SPRT'si** (ileri futility bizde yok).
5. Sonra: geçer piyon hamlelerinde LMR yok SPRT'si, 50 hamle değerlendirme ölçeklemesi SPRT'si, 512 gizli + SCReLU denemesi (WASM hızı kontrol edilmeli).
6. CCRL'ye başvuru daha sonra, motor güçlenince. Kullanıcının önceliği: önce UCI / yerel maçlar.

**14 Ara: Windows exe hızı.** mingw GCC ile derlenen exe'ler `_Thread_local` değişkenleri yazılımla taklit ediyor (her erişimde `__emutls_get_address`, 136–155 çağrı yeri); bu yüzden Windows'ta yerel exe WASM'den ancak %0–9 hızlıydı (exe-vs-wasm +1,4 ± 9,4). Artık Windows exe'leri clang (`--target=x86_64-w64-mingw32 -fuse-ld=lld`, Windows'un kendi TLS'i) + x86-64-v3 ile derleniyor, NNUE'de elle AVX2 yolu var (`nnue.h`, `NN_AVX2`; arama skaler yolla bit bit aynı). Windows'ta kısa ölçüm (bot arka planda çalışırken, gürültülü): eski exe ~0,85 M nps, yeni ~1,18 M nps. exe-vs-wasm testi yeni exe ile tekrarlanmalı.

Fikirler (yapılmadı): botun WASM yerine yerel exe ile oynaması (yerel 2,27 M nps, WASM 1,5 M); Lichess bot takımlarına katılmak (jetonda `team:write` yok, web sitesinden katılınabilir: lichess-bots, lichess-bot-championships, darkonbot); bot için süre rotasyonu (2+1 / 3+2 / 10+5).

Gece testlerinde **işe yaramayanlar** (tekrar denemeye gerek yok): düzeltme geçmişi (corr-history, −5,6 ± 9,1), geçmiş budaması, tekil uzatma, aspirasyon 15, LMR 1,75 / 2,25, güçlü NMP, aynalı (HM) ağ 4,3 M veriyle (−113), çoklu hamle ponder (hesapta tek hamleden kötü).

## 4. Motor ve ölçüm sonuçları

- Motor: C → WebAssembly (libc'siz, clang + wasm-ld) ve yerel (gcc). Kaynak `cengine/`. Perft birebir.
- C/WASM motoru JS motoruna karşı **+253 ± 47**; NNUE el yapımına karşı **+115 ± 55** (150 ms gece testinde +105,7 ± 39,1 KABUL); Lazy SMP 2 iş parçacığı **+83**.
- **Net 2** (`cengine/nets/cv-nnue-2.nnue`, 8,02 M konum) net 1'e karşı **SPRT KABUL +68 ± 29**, 317 oyun. Bot ve bulmaca testi net 2 kullanıyor.
- Ağ mimarisi: (768×kova → 256) × 2 → CReLU → 1, int16 (QA 255, QB 64). **Eğitimde `SK=2.6` şart** (Texel K uyumu; hedef `sigmoid(2,6·puan/400)`, çıkarımda `NNUE_SCALE=154`). Ayrıntı: `notlar/kararlar-ve-durum.md`.
- Eğitim: `gcc -O3 -march=native -ffast-math cengine/train.c -lpthread -lm -o train` → `SK=2.6 LR=0.003 ./train ag.nnue 30 0.75 veri*.bin`. Aday modül için masaüstündeki `motorlar/cv-nnue.mjs` WASM'ini kullan (`make-module.mjs desk.wasm ag.nnue aday.mjs`).
- **Net 3 planı:** Windows'ta geceleri `Veri-Uret-Baslat.bat` ile veri üret (net 2 etiketli), hedef 30–50 M konum, oyun sonu / zugzwang ağırlıklı. Sonra eğitim → SPRT net 2'ye karşı. Mac M3 eğitim için de iyi bir yer.
- **Bulmaca testi** (5000 Lichess bulmacası, 100 bin düğüm): net 2 **%93,5**, net 1 %92,6. Zayıf temalar: zugzwang %76, vezir oyun sonu ~%78, sessiz hamle ~%80, piyon oyun sonu ~%82. Mat ve çatal ~%97–100.
- Rakiplerle karşılaştırma (eski sürüm, 30 Kas–1 Ara): eubos'a 1,5/11, likeawizard-bot'a 1/6; kayıplar = eşit açılıştan sonra orta oyunda yavaş kayma.
- Lichess: 1 Ara gecesi Stockfish seviye 8'e karşı ilk iki galibiyet; blitz ≈2283.

## 5. Lichess botu

- Hesap **CLAUDE_BOT-1** (BOT hesabı). Windows masaüstünde, klasör `Masaüstü\vezir-windows\Chess Bot`. **Bot aynı anda yalnız bir bilgisayarda çalışmalı.**
- Bağlantı OAuth PKCE, jeton `.lichess-token` dosyasında (git'te değil, asla commit etme; kapsamı yalnız `bot:play`).
- Ayarlar: 1 oyun × 4 iş parçacığı, 512 MB hash, otomatik davet puanlı ve süreler sırayla 3+2 / 5+3 / 3+2 / 2+1 (7 Ara, `BOT_AUTO_TCS`; eşleşme aralığı ±350, `BOT_RATING_WINDOW`), saatte 30 / günde 180 davet sınırı, ponder, oyun sonu tablosu (7 taş, Lichess tablebase), usta oyunlarından açılış, sohbet komutları (!help, !eval, !engine, !github), QuickEdit kapalı (konsola tıklayınca donmasın).
- Günlük `bot-gunluk.txt` (tam günlük), `bot-gecmis.pgn` (başlangıçta son 30 oyun), `bot-oyunlar.jsonl` / `bot-oyunlar.pgn`.
- Lichess sınırları: bota davet 25/dk ve 200/gün; botlar arası günde en çok 100 oyun (gelenler dahil).
- **12 Aralık: tek örnek kilidi + iletişim adı.** 11 Ara'da 4'lü ve 11'li bot aynı hesapla aynı anda çalıştı. Artık bot hesabı okuyunca geçici klasörde `vezir-bot-<hesap>.kilit` alır (pid + 30 sn'de bir tazelenir); aynı bilgisayarda ikinci bot "DURDU: … başka bir bot zaten çalışıyor" yazıp 3 koduyla çıkar. Süreç yoksa ya da dosya 2 dk tazelenmediyse kilit bayat sayılır. Başka bilgisayardakini göremez. Atlamak: `BOT_NO_LOCK=1`. İletişim: `BOT_CONTACT` (baslat.ps1'de `$iletisim`), verilince oyun sonu mesajı "Team & tournament invites: message @ad", `!contact` komutu ve `--profil` (Lichess biyografisine yapıştırılacak metin). Boşsa eski GitHub mesajı. Yeni hesap açılınca yalnız bu ad değişir. Test: `bot/fake-lock.test.mjs`. **13 Ara:** iletişim varsayılanı `VezirDEV` (yeni bot hesabı VezirBOT). Oyun başı mesajı da artık iletişim adını taşıyor: "Merhaba! İyi oyunlar! Hi, good luck! I'm Vezir 1.0, made in Turkey. Invites: @VezirDEV. Type !help for commands." Oyun sonu: "GG, thanks for the game! Vezir is a new engine made in Turkey. Team & tournament invites: message @VezirDEV". Kapatmak için `BOT_CONTACT=` (boş).
- **9 Aralık: takılan oyun bekçisi.** KsQKF1GV'de (NanoZeroOrg, bullet) rakip ilk hamlesini hiç yapmadı, Lichess davetle başlayan oyunu kendisi iptal etmedi; bot ~14 saat o oyunda bekleyip tüm davetleri `later` ile reddetti. Artık: rakip ilk hamlesini 30 sn'de (insan rakipte 60 sn) yapmazsa `/abort`; `opponentGone` gelince `/claim-victory`; rakibin saati + 20 sn dolup haber yoksa zafer isteği + akış yenileme; hiçbiri sonuç vermezse 5 dk sonra oyun bırakılır, yer boşalır (aynı oyunun gameStart'ı yeniden açmaz). Oyun akışında 12 sn (10 Ara, duchessAI süre kaybından sonra; önce 60 sn), olay akışında 60 sn hiç veri gelmezse yeniden bağlanılır; oyun akışı oyun bitene kadar kendi kendine yeniden bağlanır. Ayarlar `BOT_FIRST_MOVE_MS`, `BOT_FLAG_GRACE_MS`, `BOT_STALL_GIVEUP_MS`, `BOT_GAME_IDLE_MS`, `BOT_EVENT_IDLE_MS`. Test: `bot/fake-stall.test.mjs`, `stallAction` birim testi.
- **6 Aralık bulguları (PR #2):** Lichess botların link içeren sohbet mesajlarını sessizce siler (GG mesajı artık "GitHub: Yagiz-Tyl/vezir"); 30 sn cevapsız davet geri çekilmiyordu → iki oyun aynı anda başlıyordu (artık `/api/challenge/{id}/cancel`); tablo "beraberlik" deyince motorsuz ilk hamle oynanıyordu (artık motor seçiyor, yalnız kaybettiren hamleler dışlanıyor); tablo galibiyetinde dtm 50 hamle kuralını aşacaksa dtz.
- 5 Aralık düzeltmeleri (main'de): tek hamlede mat önce oynanır, tablo mat bayrağı, tekrardan kaçınma (`d16103e`); aramada yetersiz materyal beraberlik (`0bdf0b4`).
- Paket derleme: `tools/make-windows-package.sh` (esbuild gerekir). `baslat.ps1` modları: bot, gece, veri, bulmaca, topla (analiz toplama), analiz (kayıp analizi).
- Teşhis için kullanıcıdan `bot-gunluk.txt` iste; günlükte bizim hamle, değerlendirme (dNN cp), TB/ponder kaynağı yazar, yeniden başlatmalarda "olarak bağlanıldı".

## 6. Blog sitesi ve maskot

- Site `docs/` içinde düz HTML/CSS (derleme yok), PR #1'de. TR ana sayfa `docs/index.html`, yazılar `docs/yazilar/`, İngilizce `docs/en/`. İznik paleti (kobalt #1d4fa3, turkuaz, mercan kırmızısı, altın #e0a63c), Playfair Display + Inter. Tofiks'in blogundan ilham, ama onun köpek maskotu ve görünümü kopyalanmayacak.
- İlk yazı: "Satranç motoru nasıl yapılır?" / "How to build a chess engine". Sıradakiler: NNUE geçişi ve ölçek hatası; "tutmayan fikirler".
- Maskot: Osmanlı veziri, kullanıcı **minyatür stilini** seçti. SVG maskot logo/favicon olarak kalıyor. Canva'da hazır kapaklar (kullanıcının indirip yüklemesi gerek): ilk yazı `MAHc3K0j0es`, NNUE yazısı `MAHc3GT6EtA`, "tutmayan fikirler" `MAHc3AjfaRQ`. Diğer taslaklar: sevimli vektör `MAHc3B-AmFw`, yarı mekanik `MAHc3Dtu-OE`.
- **Sitede Claude adı geçmeyecek.**

## 7. Rakip araştırması (özet)

- **Tofiks** (likeawizard-bot): yalnız el yapımı değerlendirme, Texel ayarlı.
- **Eubos**: ~2800 CCRL, büyük veriyle Bullet ile eğitilmiş küçük NNUE, futility budaması var.
- **Radiance** (Zig, GPL): gücü NNUE'den geliyor ((768→512)×2→1 SCReLU, ~6 M kendi kendine oyun); araması bizimkinden basit. TM: sert sınır = min(0,95·kalan, kalan/30 + artış), saatini tam kullanıyor. Geçer piyon hamleleri LMR'de azaltılmıyor. 96. hamleden sonra TT kesmeleri kapalı (50 hamle körlüğüne karşı).
- Ana fark: **eğitim verimiz az**. Net 3 ve daha büyük veri öncelikli.

## 8. Uygulama

Uygulama (React PWA, koç, bulmaca, bota karşı oyun) 13 Ara 2026'dan beri ayrı ve **gizli** `Yagiz-Tyl/Vezir-app` reposunda. Uygulama işleri, ürün/satış planları ve uygulama notları orada; bu açık repoya uygulama kodu ya da iş planı konmaz.

## 9. Git'te olmayan büyük dosyalar

Eski projenin paylaşılan klasöründe duruyorlar, git'e girmiyorlar (`.gitignore`). Kullanıcı ne yapmalı:

| Dosya | Boyut | Ne yap |
|---|---|---|
| `veri-202612012029-0..4.bin` (5 dosya) | ~950 MB toplam | Net 2'nin eğitim verisi (8 M konum). Zaten Windows'ta `veri/` klasöründe olmalı. Orada yoksa eski projeden indir ve sakla; net 3 eğitiminde yeni veriyle birleştirilecek. |
| `bot/vezir-windows.zip` | 4,7 MB | En son Windows bot paketi (PR #2 dalından). Henüz kurulmadıysa indir ve kur. Kodu git'ten yeniden derlenebilir. |
| `bot/vezir-uci-windows.zip` | 0,5 MB | Windows UCI motoru + Cute Chess rehberi. Git'ten yeniden derlenebilir; indirmek isteğe bağlı. |
| `bot-oyunlar.pgn` | 0,46 MB | Botun oyunları; Windows'taki bot klasöründe de var. İsteğe bağlı. |
| `.lichess-token` | — | Yalnız Windows bot klasöründe. Asla git'e ya da sohbete koyma. |

## 10. Yeni ortam notları

- Bulut oturumunda lichess.org'a erişim yoktu (proxy). Mac'e bağlı yeni projede bu değişebilir.
- Windows .exe derlemek için `mingw-w64` gerekir; paket derlemek için esbuild.
- Mac'te `tools/Mac-UCI-Derle.command` yerel derler (Xcode komut satırı araçları gerekir; kullanıcıda yoktu, o yüzden GitHub Actions eklendi).
