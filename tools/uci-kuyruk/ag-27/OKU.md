# Ağ paketi 27 (sıfırdan yeni ağ, dört aylık veri)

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
7. Geçerse bot yeni ağla, geçmezse eskisiyle açılır.

Bot kapalı kalma: genelde 11,5–14 saat, en kötü ~15 (k25r'nin hızından hesap).

- Eğitim bitince `durum.txt`'ye `AG HAZIR` yazılır. O an `egitim-gpu\r27.nnue` buluta (`/mnt/project-files/ag-27/`) kopyalanırsa orada yarım saatlik ön eleme yapılır; belirgin kötüyse maç `BOTU-AC.txt` ile erken bitirilir.
- Botu hemen istersen: klasöre boş `BOTU-AC.txt`. Aynı başlatma komutu kaldığı yerden sürdürür. Her şeyi durdurmak: boş `DUR.txt`, bot kapalı kalır.
- Bilgisayar yeniden açılırsa kendiliğinden sürmez, aynı komut sürdürür (en çok 10 adım, ~25 dakika kaybolur).
- Günlük `durum.txt`, sonuç `sonuclar\ozet.txt`. Yedek ağ: `VezirBOT\vezir-ag-yedek-ag27.nnue`.
- Veri: xushawn/test80-bt4-relabel (ODbL).
