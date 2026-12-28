# Ağ paketi 27 (sıfırdan yeni ağ, dört aylık veri) + düzeltme tablosu maçı

Klasör Windows'ta: `vezir-windows\ag-27` (zip `vezir-windows` içine açılır; ad değişmesin). `arama-26` klasörü silinmesin: motor, fastchess ve açılışlar oradan alınır. Bu paket bitene kadar `VezirBOT` içindeki motor ve ağ elle değiştirilmesin.

**Yalnız denetim (bota dokunmaz):** `powershell -NoProfile -ExecutionPolicy Bypass -File ag-27\usta.ps1 -Kuru`
**Yalnız veriyi indirme (bot açık kalır):** `powershell -NoProfile -ExecutionPolicy Bypass -File ag-27\usta.ps1 -YalnizVeri`
**Başlatma:** `Testleri-Baslat.bat` ya da `powershell -NoProfile -ExecutionPolicy Bypass -File ag-27\Baslat.ps1`

Sırası:
1. Denetim: botun motoru ve ağı tanınıyor mu, C'de yer var mı (~27 GB gerekir). Eksik varsa hiçbir şeye dokunmadan durur.
2. BT4 etiketli mart ve haziran 2024 iner (~20 GB, en çok 15 MB/sn). Bot bu sırada oynamaya devam eder. Kopan indirme kaldığı yerden sürer, dosya özeti denetlenir.
3. Bot oyunu bitince kapanır.
4. Eğitim hızı denemesi (~8 dakika). Yığın sıralama en az %3 hızlıysa açılır. Yeni bullet sürümü yalnız bilgi için ölçülür.
5. Eğitim: k25r'nin tarifi (mimari k, Ranger, 0,001 kosinüs, WDL 0), 240 adım, ~10,5 saat. 10. ve 40. adımda uyum ve sağlık denetimi.
6. Maç: aynı motor, yeni ağ ile botun ağı (8+0,08, SPRT [0, 5], en çok 5000 oyun).
7. Motor maçı `corr3-27`: `k-corr3.exe` ile `k-taban.exe`, o an geçerli ağ iki tarafta aynı (4+0,04, 4 iş parçacığı, 3 eşzamanlı, SPRT [-10, 0], en çok 3000 oyun). Botun motoru k-z-0s değilse ya da exe'ler bozuksa yalnız bu maç atlanır.
8. Bot geçen ağ ve geçen motorla açılır; geçmeyen parça eskisi kalır. Yeni parça denemeyi geçemezse geri alınır.

Bot kapalı kalma: genelde 13–16 saat, en kötü ~19 (hesap: eğitim ~10,5, ağ maçı 1–3,5, motor maçı genelde 1,5–2, en çok ~3,5 saat).

- Eğitim bitince `durum.txt`'ye `AG HAZIR` yazılır. O an `egitim-gpu\r27.nnue` buluta (`/mnt/project-files/ag-27/`) kopyalanırsa orada yarım saatlik ön eleme yapılır; belirgin kötüyse boş `AG-GEC.txt` yalnız ağ maçını bitirir, motor maçı yine oynanır.
- Botu hemen istersen: klasöre boş `BOTU-AC.txt`. Aynı başlatma komutu kaldığı yerden sürdürür. Her şeyi durdurmak: boş `DUR.txt`, bot kapalı kalır.
- Bilgisayar yeniden açılırsa kendiliğinden sürmez, aynı komut sürdürür (en çok 10 adım, ~25 dakika kaybolur).
- Günlük `durum.txt`, sonuç `sonuclar\ozet.txt`. Yedekler: `VezirBOT\vezir-ag-yedek-ag27.nnue`, `VezirBOT\vezir-uci-yedek-ag27.exe`.
- Veri: xushawn/test80-bt4-relabel (ODbL).
