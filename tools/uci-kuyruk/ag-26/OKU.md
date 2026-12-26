# Ağ paketi 26 (dört yeni ağ fikri, tek eğitim + tek maç)

Klasör Windows'ta: `vezir-windows\ag-26` (zip `vezir-windows` içine açılır; ad değişmesin). **25 Aralık paketi bittikten sonra** çalışır. `gece-24ara` ve `gece-25ara` klasörleri ve `egitim-gpu` içindeki BT4 ocak ve şubat verisi silinmesin.

**Yalnız denetim (maç yok, bota dokunmaz):** `powershell -NoProfile -ExecutionPolicy Bypass -File ag-26\usta.ps1 -Kuru`
**Başlatma:** `Testleri-Baslat.bat` ya da `powershell -NoProfile -ExecutionPolicy Bypass -File ag-26\Baslat.ps1`

**25 Aralık paketi bitince kendiliğinden başlasın:** `powershell -NoProfile -ExecutionPolicy Bypass -File ag-26\Baslat.ps1 -Betik Bekle.ps1` (vazgeçmek: boş `IPTAL.txt`; o paket `BOTU-AC.txt` ile erken kesilirse bot açık bırakılır, paketin sürdürülüp bitmesi beklenir; bilgisayar yeniden açılırsa yeniden verilmeli)

Sırası:
1. Taban: botun o anki ağı (t = bugünkü, k = çok katmanlı) ve araması (main, y-0, y-1) kendiliğinden bulunur, `taban.txt` ve `taban.nnue` olarak saklanır. 25 Aralık paketi sürüyorsa ya da yarım kaldıysa, botun motoru tanınmıyorsa hiçbir şeye dokunmadan durur.
2. Bot oyundaysa bitmesini bekler, sonra kapatır.
3. Eğitimsiz denetim: yeni ağ taban ağın birebir kopyası olarak kurulur. Eğitici, test motoru ve bot motoru aynı değeri, iki motor aynı düğüm sayısını vermeli. Tutmazsa eğitim başlamaz, bot açılır (birkaç dakika).
4. Eğitim `q26t` ya da `q26k`: 120 adım (tahmin 6,5–7 saat). 10. ve 40. adımda uyum ve sağlık denetimi; bozulursa durur, bot açılır.
5. `ag-26`: yeni ağ, taban ağa karşı, aynı arama (8+0,08, SPRT [0, 5], en çok 5000 oyun; en çok ~3,5 saat, erken bitebilir).
6. Bot geçerse yeni ağla, geçmezse bugünkü sürümle açılır.

Toplam: genelde 8–11 saat, en kötü 12 saat. Süreler tahmindir: yeni ağ gerçek ekran kartında hiç eğitilmedi, ilk 10 adımın hızı `egit-q26*.log` içinde görülür (adım başına ~185–200 sn beklenir).

- Botu hemen istersen: klasöre boş `BOTU-AC.txt` koy. Aynı başlatma komutu sonra kaldığı yerden sürdürür.
- Her şeyi durdurmak: boş `DUR.txt`. Bot kapalı kalır.
- Bilgisayar yeniden açılırsa kendiliğinden sürmez, aynı komut sürdürür.
- Günlük `durum.txt`, sonuç `sonuclar\ozet.txt`, eğitim `egit-q26*.log`, uyum `dene-ag.log`.
- Yedekler: `VezirBOT\vezir-uci-yedek-ag26.exe`, `VezirBOT\vezir-ag-yedek-ag26.nnue`.
- Botun araması 25 Aralık paketinden sonra değişirse exe'ler `derle-paket.sh` ile yeniden derlenmeli; betik eski exe'lerle başlamayı reddeder.
