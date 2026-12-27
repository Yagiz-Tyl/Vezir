# Arama tarafı gece çalışması (25–26 Aralık 2026)

Dal: `claude/project-thread-yhul7v`. Yeni bayrakların hepsi varsayılan kapalı. Paket: `tools/uci-kuyruk/arama-26` (Windows'ta henüz denenmedi). Bulut maçları sabit düğümlüdür: hız ve süre farkını görmez, son karar Windows'ta.

## Ne ölçüldü
| İş | Sonuç | Karar |
|---|---|---|
| SPSA 2. tur (74 sayı, 14.368 oyun, 10 bin düğüm), 2,5 kat adım | çok katmanlı k25r ağıyla **+11,0 ± 6,7** (4328 oyun). Eski ağla: +33,0 ± 17,4 (1244 oyunluk üçlü lig, iki halden iyisi seçildiği için yüksek), ayrı maçta +12,9 ± 12,4 (1294 oyun). Hepsi 10 bin düğüm | pakette (`sayilar.txt`) |
| Aynı sayılar, 1 kat adım | +12,3 ± 17,4 (1244 oyunluk üçlü lig) | 2,5 katı seçildi |
| Hız işi (ağ tarafı, 9216070) | +31,0 ± 15,1 (2+0,02, 1000 oyun, ağ tarafının ölçümü); %10–13 hız | pakette |
| İkisi birlikte (hız + sayılar), süreli | +10,4 ± 19,9 (300 oyun, 5+0,05, eski ağ, süre kaybı yok; kesin değil) | pakette |
| Yedi arama fikri birlikte (GEC3 (PV'siz), SE4_D=6, YUMUSAK, PIYON_N=4096, TEKRAR, KOK2, QS3) | +3,5 ± 15,9 (2368 oyunluk dörtlü lig) | alınmadı; ayrıca düğüm hızı düşük |
| OLCEK (kazanan taraf taş değişsin) | +0,7 ± 9,7 (1998 oyun) | alınmadı |

## Tek ligde 15 fikir
24 motor, her fikir motorların yarısında açık, fikirler birbirinden bağımsız dağıtılmış; 3191 oyun, 8 bin düğüm, doğrusal çözüm. Tek tek hata ±14…±17, yani yalnız büyük etkiler görünür; "eksi" olanlar kesin zararlı demek değil.

| Fikir | Elo | | Fikir | Elo |
|---|---|---|---|---|
| SE4_D=6 | +13,6 ± 15,3 | | SPSA 1. turun 4 katı | −5 ± 14 |
| GEC3 (PV'siz) | +9,6 ± 14,8 | | KUCUK4 | −10 ± 16 |
| YUMUSAK | +4,7 ± 16,5 | | ONCEKI | −10 ± 14 |
| PIYON_N=4096 | +3,7 ± 16,3 | | IYI2 | −13 ± 14 |
| TEKRAR | +3 ± 16 | | GEC3_PV | −20 ± 14 |
| KOK2 | +2 ± 15 | | QSTEH | −22 ± 16 |
| QS3 | +2 ± 16 | | LMR4 | −23 ± 15 |
| PC2 | −3 ± 16 | | | |

Ders: güçlü motorlardan tek tek fikir taşımak artık az kazandırıyor. Kazanan yol kendi sayılarımızı ayarlamak.

## Yalnız Windows'ta ölçülebilecek olanlar (pakette)
- Çok çekirdek paketi: CONT_ORTAK, PIYON_ORTAK, SURE_OY, LMR_GURULTU, ARASONUC, PENCERE_SMP=2, SMP_HATA (yeni oyunda yardımcı tabloları silinmiyordu, yarım derinlikteki kanıtsız mat puanı oya giriyordu). Kısa sağlamlık maçı (4 iş parçacığı, 2+0,02): 91 oyunda çökme ve süre kaybı yok; gücü ölçülmedi.
- SURE_SERT: zor hamlede üst sınır daha geniş. Geçerse botun `timePlanTm2` hesabı da: `soft * 0.9`, `hard = min(0.4 * avail, max(3 * soft, min(6 * soft, 0.25 * avail)))`.

## Zirveye uzaklık
Yeni arama + eski ağ (t1024-bt4), tek iş parçacığı, 8+0,08, dengesiz açılışlar (uho-50k), aynı makine:

| Rakip | Oyun | Sonuç | Fark |
|---|---|---|---|
| Stockfish 18 | 134 | 6G 65B 63M | −158 (−202…−118) |
| Reckless | 132 | 3G 69B 60M | −161 (−202…−123) |

- Dengesiz açılışlar ve kısa süre farkı büyütür; Lichess'te dengeli açılışlarda fark daha küçük görünür.
- k25r bu ölçümde yok; Windows'ta kendi eski ağımıza karşı +37 ± 15 aldı, rakibe karşı kazanç genelde daha azdır.

## Bulunan hata
`EvalFile` her gönderildiğinde ağ yeniden okunuyor ve ~80 MB bırakılmıyordu (eski sürümde de var). fastchess bunu her oyunda gönderdiği için bulutta maç ~145. oyunda bellekten ölüyordu. Artık aynı yol yeniden istenirse okunmuyor. Bot ağı bir kez yüklediği için etkilenmez.

## Paket hakkında
- `h` (yalnız hızlı) 9216070'ten derlenir ve y-1 ile birebir aynı düğümü verir; k25r ile de doğrulandı (11.356). Betik bunu Windows'ta başta denetler.
- Dört ağ biçimi için de exe var (t, k, tq, kq), yani ag-26'nın sonucu ne olursa olsun yeniden derleme gerekmez. tq/kq profilleri `t` ve `k25r` ağlarının CVN7'ye birebir çevrilmiş kopyasıyla alındı.

## Düğüm sayısı (main'e alırken)

Dalın varsayılan düğümü main'den farklı: `uci-dene.sh` bugünkü ağla 411.705 (main 410.489), k25r ile 326.760 (main 337.280). Neden: 059726e'de bazı ağırlıkların 1/64 ve 1/1024 paylarına çevrilirken yuvarlanması; güç etkisi beklenmiyor. Dal main'e alınınca beklenen sayı yenisidir. arama-26 paketi sabit sayı kullanmaz: `y-1` ile `h`'yi birbiriyle karşılaştırır, `h` yuvarlamadan önceki 9216070'ten derlenir.

## Windows sonucu ve main (27 Ara)
- `arama-26` (68 sayı + hız, k25r ağıyla, y-1'e karşı): **+11,0 ± 7,3 KABUL**, 2250 oyun, süre kaybı ve çökme yok. Sayılar `search.h`'de varsayılan, varsayılan ağ `cv-nnue-1024ktk-bt4`. `uci-dene.sh`: 416.951 (paketteki z-0 ile aynı).
- `cekirdek-26` (4 iş parçacığı, 4+0,04): karar yok, +4,9 ± 7,0 (2400 oyun, 592G 558M 1250B, LLR 0,94). İki süre kaybı (2 ve 14 ms aşım), ikisi de z-1'de. Kapalı kaldı. Yeniden denenirse önce SURE_OY'a bak: ana iş parçacığı kendi süresi dolunca durmaz, oylar yetmezse sert sınıra kadar arar; işlemci doluyken bu, kısa sürede saat payını yer (neden kanıtlanmadı).
- `sure-26` (SURE_SERT): **+7,3 ± 5,6 KABUL** (3740 oyun, 937G 858M 1945B, LLR 2,97), süre kaybı yok. Motorda varsayılan, botun `timePlanTm2`'si `uci.c` ile aynı sayıları verir (testte denetlenir). Yalnız artışlı oyunda ölçüldü; artışsız oyunda sert sınır eskisi gibi yumuşağın 3 katı, ama arama artık 2,5 yerine o sınıra kadar gidebilir.
- WASM: `net_buf` çok katmanlı ağdan ~130 KB küçüktü, `loadNet` sessizce false dönüyordu. Düzeldi; üç konumda derinlik 1–12 düğümleri yerel derlemeyle aynı.
