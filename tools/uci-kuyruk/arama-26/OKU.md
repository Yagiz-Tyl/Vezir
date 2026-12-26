# Arama paketi 26 (ağ aynı, motor yeni)

Klasör Windows'ta: `vezir-windows\arama-26` (zip `vezir-windows` içine açılır; ad değişmesin). **ag-26 paketi bittikten sonra** çalışır. `gece-25ara` ve `ag-26` klasörleri silinmesin: eski motor, fastchess ve açılışlar oradan alınır. O zamana kadar `VezirBOT\vezir-uci.exe` elle değiştirilmesin.

**Yalnız denetim (maç yok, bota dokunmaz):** `powershell -NoProfile -ExecutionPolicy Bypass -File arama-26\usta.ps1 -Kuru`
**Başlatma:** `Testleri-Baslat.bat` ya da `powershell -NoProfile -ExecutionPolicy Bypass -File arama-26\Baslat.ps1`

**ag-26 sürerken sıraya koyma:** `powershell -NoProfile -ExecutionPolicy Bypass -File arama-26\Baslat.ps1 -Betik Bekle.ps1`. ag-26 maçı sonuçlanıp `USTA BITTI` yazınca paketi kendisi başlatır. Vazgeçmek: `arama-26\IPTAL.txt`. ag-26 `BOTU-AC.txt` ile yarıda kesilirse başlamaz.

Sırası:
1. Botun ağı (t, k, tq, kq) kendiliğinden bulunur. Önceki paket sürüyorsa, yarımsa ya da botun motoru tanınmıyorsa hiçbir şeye dokunmadan durur.
2. Denetim: yeni motorların hepsi bu ağı okuyup hamle üretmeli; `h` eskisiyle birebir aynı düğümü vermeli. Bot oyundaysa bitmesi beklenir, sonra kapanır.
3. `arama-26`: yeni arama + hız, bugünkü motora karşı (8+0,08, SPRT [0, 5], en çok 4000 oyun). Geçmezse `hiz-26`: aynı arama, yalnız hızlı motor (en çok 3000).
4. `cekirdek-26`: çok çekirdek paketi (4 iş parçacığı, 4+0,04, en çok 2400).
5. `sure-26`: zor hamlede daha uzun düşünme (8+0,08, en çok 4000).
6. Bot geçen sürümle açılır. Geçen sürüm `kabul.txt` içinde (`y-1`: hiçbiri geçmedi).

Toplam: genelde 4–8 saat, en kötü 9–10 saat (oyun hızından hesap; Windows'ta denenmedi).

- `sure-26` geçerse botun saat hesabı (`timePlanTm2`) da uyarlanmalı, yoksa kazanç bota tam yansımaz.
- Botu hemen istersen: klasöre boş `BOTU-AC.txt` koy. Aynı başlatma komutu sonra kaldığı yerden sürdürür. Her şeyi durdurmak: boş `DUR.txt`, bot kapalı kalır.
- Bilgisayar yeniden açılırsa kendiliğinden sürmez, aynı komut sürdürür.
- Günlük `durum.txt`, sonuç `sonuclar\ozet.txt`. Yedek: `VezirBOT\vezir-uci-yedek-arama26.exe`.
