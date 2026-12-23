# Güç adımları (23 Aralık 2026)

Windows, uho-50k açılışları, tehditli ağ (t1024-512). Her test kabul edilenlerin üstüne.

| Adım | Süre | SPRT | Sonuç | Oyun |
|---|---|---|---|---|
| Hız paketi (büyük sayfa, önceden okuma, PGO) | 8+0,08 | [-3,1] | KABUL +40,5 ± 14,0 | 758 (237G 149M 372B) |
| SINGULAR (SE_D 8, SE_DBL 30) | 10+0,1 | [0,5] | KABUL +68,5 ± 16,7 | 442 (150G 64M 228B) |
| CORRHIST | 8+0,08 | [0,5] | KABUL +15,8 ± 9,2 | 1652 (429G 354M 869B) |
| OYLAMA (4 iş parçacığı) | 4+0,04 | [0,5] | KABUL +22,4 ± 11,4 | 1086 (292G 222M 572B) |
| Ağ: t1024-512 → t1024-bt4 (BT4 etiketi, 160 → 210 superbatch, LR 0,0015 kosinüs, WDL 0) | 8+0,08 | [0,5] | KABUL +11,2 ± 7,5 | 2744 (727G 639M 1378B) |

Erken biten SPRT'lerde Elo tahmini yukarı kayar; toplamı doğrudan toplama.

- Hız paketinin maçtaki kazancı tek motor ölçümünden (%7,6) büyük; büyük olasılıkla 10 oyun yan yana oynanınca eski sürümde her süreç ağın ilk katmanını kendi belleğine kopyaladığı, yenisi paylaştığı için. Aynı sürede ortalama derinlik 13,59 → 14,10.
- Eski SINGULAR denemesinin hatası: doğrulama aramasında razoring/RFP/NMP açıktı. Eski CORRFULL'ün hatası: iki rengin taşları + rok + geçerken alma tek anahtardaydı, konumlar neredeyse hiç tekrar etmiyordu.

## Sırada
1. CORR_ORTAK: 4+ iş parçacığında SPRT.
2. c1536-4ay uzun süreli SPRT.
3. BT4 etiketli kalan aylar (mar–haz) ile daha uzun sürdürme (etiket ölçeği eskiyle aynı, eğim 0,99).
4. Çok katmanlı ağ, birleşik akümülatör, en son SPSA.
