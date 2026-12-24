# Gece 24 Aralık paketi

Klasör Windows'ta: `vezir-windows\gece-24ara` (zip'ler oraya açılır).

**Başlatma (tek komut):** `Testleri-Baslat.bat` çift tık, ya da
`powershell -NoProfile -ExecutionPolicy Bypass -File vezir-windows\gece-24ara\Baslat.ps1`

Ne yapar:
1. Dosyaları, ağı ve motorları denetler. Eksik varsa bota dokunmadan durur.
2. Bot oyundaysa oyunun bitmesini bekler, sonra botu kapatır.
3. `paketler.json`'daki testleri sırayla oynatır. Geçen, sonrakinin tabanı olur.
4. Bugünkü ağı oyun sonuçlarıyla kısa süre daha eğitir (30 superbatch), motorla uyumunu denetler, bugünkü ağa karşı maça sokar.
5. Botu geçenlerin hepsiyle açar. Hiçbiri geçmezse bugünkü exe ile açar. Yeni exe denemeyi geçemezse eskisi geri konur.

Bilgisayar yeniden açılırsa aynı komut kaldığı yerden sürer.

- Yalnız denetim (maç yok, bota dokunmaz): `usta.ps1 -Kuru`
- Ağ eğitimi olmadan: `Baslat.ps1` yerine `usta.ps1 -AgYok`
- Botu hemen istersen: klasöre boş `BOTU-AC.txt` koy. O ana kadar geçenlerle açılır.
- Her şeyi durdurmak için: boş `DUR.txt`. Bot kapalı kalır.
- Günlük: `durum.txt`. Sonuçlar: `sonuclar\ozet.txt`. Geçenler: `kabul.txt`.

**İkinci gece:** `Ag-Egitimi-Baslat.bat`, çok katmanlı ağı sıfırdan eğitir (yaklaşık 9 saat), maça sokar, botu açar. Önce `usta` bitmiş olmalı.
