# Kaybettiğimiz botlardan dersler (19 Aralık 2026)

VezirBOT 18–19 Aralık: 73 oyun, 48 galibiyet, 15 beraberlik, 10 yenilgi (rakipler 2875–3115: Alehkine_cat, StockDory,
styx_reckless ×2, PZChessBot, incipit_bot, IronRook_Bot, HalucynekBOT, tallikebot, MarsEngine).

## Desenler
1. **Saat.** Güçlü rakiplere karşı 25. hamlede saatimizin ~%40'ı, onlarınki %60–75; 40. hamlede ~%20'ye karşı %50–70.
   Yenilgilerin 7'si 46. hamleden sonra, 9–15 sn kala geldi; derinlik 25–30'dan 14–21'e düşüyor.
2. **Sahte beraberlik.** `is_rep` oyun geçmişindeki tek tekrarı beraberlik sayıyordu; A1wUM2G5, Bsn0X0rZ, XTwoGAfh'de
   20–50 hamle değerlendirme tam 0 kaldı, sonra çöktü. IronRook aynı hatayı `RepThreefold` ile düzeltmiş.
3. **Orta oyunda yavaş kayma** (−40 → −150): arama ve ağ farkı. Kitap çıkışı sorun değil (beyaz ort. +41, siyah −15).

## Rakipler (kodlar GPL/AGPL: yalnız fikir alınır, kod kopyalanmaz; Syzygy için Fathom MIT)
Reckless, StockDory, PZChessBot (C++), Incipit, IronRook, Cinder (Rust). IronRook `src/params.rs` her özelliğin kendi
motorundaki ölçülmüş Elo'sunu yazıyor: quiescence futility + hamle sayısı + fail-high ortalaması +54,8; LMR daha
derin/sığ yeniden arama +25,9; son iki hamle düzeltme geçmişi paketi +43,2; hindsight + 4 yarım hamle devam geçmişi
+25,6; devam geçmişi toplam doyması +14,6; aşamalı hamle üretimi +11,3; tehdit geçmişi +4,7; süre: artışsız koruma
+49,5 (1+0), hamle sayısına göre pay +16, sert sınır saat payı +10,8, puan kararlılığı +9,6, ponder süresini sayma +7,5.

## Uygulama sırası (Yağız 19 Ara onayladı)
1. Bot + kural: TM2 süre planı (motor `-DTM2=1`, bot `BOT_TM=tm2`), ponder isabetinde süre, REP3.
2. Ucuz arama: QSPLUS, LMRDS, devam geçmişi toplam doyması, tehdit geçmişi.
3. Orta: tam düzeltme geçmişi, hindsight + 4 yarım hamle devam, aşamalı hamle üretimi; sonra tam tekil uzatma, ProbCut, tt_pv.
4. Değerlendirme: 50 hamle / malzeme ölçeklemesi; 16 aynalı şah kovası (GPU).

## Testler (Windows, fastchess, `uci-kuyruk`, bot kapalıyken)
| Ad | Aday | Süre | SPRT | Sonuç |
|---|---|---|---|---|
| tm2-19 | TM2 | 10+0,1 | [0, 5] | KABUL +11,4 ± 7,6 (2344) → varsayılan |
| qsplus-19 | QSPLUS | 8+0,08 | [0, 5] | karar yok +1,0 ± 4,9 (6000) |
| lmrds-19 | LMRDS | 8+0,08 | [0, 5] | karar yok +0,8 ± 4,9 (6000) |
| tm2sd-19 | TM2 (artışsız) | 10+0 | [0, 5] | KABUL +40,6 ± 15,8 (740) |
| rep3-19 | REP3 | 8+0,08 | [−5, 0] | karar yok +1,0 ± 6,9 (3000) → hata düzeltmesi, varsayılan |
| contsum-19 | CONTSUM: 2 ve 4 yarım hamle önceki devam geçmişi + toplam doyması | 8+0,08 | [0, 5] | karar yok +2,7 ± 5,0 (6000) |
| histlin-19 | HISTLIN: geçmiş bonusu 17·derinlik (≤225) | 8+0,08 | [0, 5] | karar yok +3,9 ± 4,9 (6000) |
| threathist-19 | THREATHIST | 8+0,08 | [0, 5] | KABUL +7,5 ± 5,6 (4518) → varsayılan |
| corrfull-19 | CORRFULL: düzeltme geçmişi piyon + piyon dışı + son hamle | 8+0,08 | [0, 5] | karar yok +1,3 ± 5,0 (6000) |

Bayraksız derleme önceki dal ucuyla düğüm düğüm aynı (d13 startpos 227000, 3 konum).

Ek: `nnue.h` elle AVX2 çıkış yolu 1024 ağın çıkış kovaları ve SCReLU'suyla uyumsuzdu (bu dalda derlenmiyordu);
düzeltildi, skaler yolla düğüm düğüm aynı (Windows d17 startpos 1,74 → 1,82 M nps).
