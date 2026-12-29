# Ölçümler

Her motor değişikliği eski sürüme karşı maç yaparak sınanır (SPRT). Kazancı kanıtlanmayan fikir motora girmez; birkaç hata düzeltmesi ve veri yetmese de kabul edilen küçük adım bunun dışındadır ve tabloda belirtilir.

Tabloda aksi yazmıyorsa rakip, Vezir'in bir önceki sürümüdür. Süre `8+0,08` ise oyuncu başına 8 saniye ve hamle başına 0,08 saniye demektir. Koşullar farklı olduğu için kazançlar toplanmaz; erken biten maçlarda sayı biraz yüksek çıkabilir.

## Motora giren adımlar

| Adım | Elo farkı | Nasıl ölçüldü |
|---|---|---|
| JavaScript'ten C'ye geçiş | **+253 ± 47** | 201 oyun, hamle başına 100 ms |
| İlk sinir ağı | **+115 ± 55** | el yapımı değerlendirmeye karşı, 100 oyun |
| İki iş parçacığı | **+83** | tek iş parçacığına karşı, 166 oyun |
| İkinci ağ (8 milyon konum) | **+68 ± 29** | 317 oyun |
| Yeni süre yönetimi | **+159 ± 49** | 140 oyun, 1+0,1 |
| Üçüncü ağ (144 milyon konum) | **+178 ± 53** | SPRT |
| 512 nöronlu ağ (178 milyon konum) | **+47,8 ± 24,3** | 373 oyun |
| Tam taş değişimi hesabı (SEE) | **+8,9 ± 7,5** | 4000 oyun; SPRT sınırına varmadan kabul edildi |
| 4 yerine 11 iş parçacığı | **+46,6 ± 23,7** | 255 oyun |
| Leela verisiyle eğitim | **+64,0 ± 18,8** | 686 oyun, 5+0,05; 1,55 milyar konum |
| Ağ hesabını gerekince yapma | **+11,5 ± 8,0** | 2642 oyun, 5+0,05 |
| Boş hamle budaması ayarı | **+7,6 ± 5,7** | 5186 oyun, 8+0,08 |
| WebAssembly yerine yerel program | **+34,6 ± 19,3** | 454 oyun, 10+0,1 |
| Ters futility payı | **+11,9 ± 7,8** | 2774 oyun, 8+0,08 |
| 1024 nöronlu ağ | **+85,2 ± 21,1** | 524 oyun, 5+0,05 |
| Dört aylık Leela verisi | **+19,4 ± 10,3** | 1688 oyun, 5+0,05 |
| İkinci süre planı | **+11,4 ± 7,6** | 2344 oyun, 10+0,1; artışsız oyunda +40,6 ± 15,8 (740 oyun) |
| Tehdit geçmişi | **+7,5 ± 5,6** | 4518 oyun, 8+0,08 |
| Şah kovaları | **+31,8 ± 13,7** | 996 oyun, 5+0,05 |
| Tehdit girdileri | **+47,4 ± 16,4** | 686 oyun, 5+0,05 |
| Hız paketi | **+40,5 ± 14,0** | 758 oyun, 8+0,08; büyük bellek sayfaları, önceden okuma, profille derleme |
| Tekil uzatma | **+68,5 ± 16,7** | 442 oyun, 10+0,1 |
| Düzeltme tabloları | **+15,8 ± 9,2** | 1652 oyun, 8+0,08 |
| İş parçacığı oylaması | **+22,4 ± 11,4** | 1086 oyun, 4 iş parçacığı, 4+0,04 |
| Yeniden puanlanmış veri (BT4) | **+11,2 ± 7,5** | 2744 oyun, 8+0,08 |
| Yeni arama paketi | **+122,3 ± 18,7** | 414 oyun, 8+0,08; 12 değişiklik birlikte |
| Kök aramasında iyileştirme | **+29,7 ± 13,0** | 692 oyun, 8+0,08 |
| Hamle sıralaması ve ilk otomatik ayar | **+58,5 ± 17,6** | 414 oyun, 8+0,08; 49 sayı |
| Ortak düzeltme tabloları | **+10,9 ± 7,4** | 2136 oyun, 4 iş parçacığı, 4+0,04 |
| Çok katmanlı ağ | **+37,3 ± 14,9** | 618 oyun, 8+0,08 |
| İkinci otomatik ayar ve hızlı ağ hesabı | **+11,0 ± 7,3** | 2250 oyun, 8+0,08; 68 sayı |
| Zor hamlede daha uzun düşünme | **+7,3 ± 5,6** | 3740 oyun, 8+0,08 |
| Dört aylık BT4 verisiyle sıfırdan eğitim | **+26,6 ± 12,4** | 904 oyun, 8+0,08 |

Oyundaki tekrarların doğru sayılması bir hata düzeltmesidir: +1,0 ± 6,9 (3000 oyun), yani güce belirgin etkisi yok. Düzeltme tablolarının ölü beraberlikleri yarım piyon üstün göstermesi de böyle giderildi: +12,8 ± 14,8 (516 oyun, 4 iş parçacığı, 4+0,04).

## Tutmayan fikirler

| Fikir | Sonuç |
|---|---|
| Sığ aramada şah uzatması sınırı | −2,8 ± 5,8 (4856 oyun) |
| Kendi verimizin daha fazlasıyla eğitim (234 milyon konum) | +1,6 ± 8,6 (3004 oyun) |
| 1536 nöronlu ağ | −5,9 ± 7,4 (3164 oyun) |
| Oyun sonucuyla kısa ek eğitim | −5,2 ± 7,1 (2452 oyun) |
| Piyon çiftleri ve vezire göre çıkış kovası | −21,8 ± 12,4 (908 oyun) |
| Beraberliğe yakın oyun sonlarında puanı küçültme | −9 ± 19 (760 oyun) |
| Dört iş parçacığı için ortak tablolar paketi | +4,9 ± 7,0 (2400 oyun), karar çıkmadı |
| Geçmiş bonusunu doğrusal yapma | +3,9 ± 4,9 (6000 oyun), karar çıkmadı |
| Devam geçmişi toplamı | +2,7 ± 5,0 (6000 oyun), karar çıkmadı |
| Sakin aramada ek budama | +1,0 ± 4,9 (6000 oyun), karar çıkmadı |
