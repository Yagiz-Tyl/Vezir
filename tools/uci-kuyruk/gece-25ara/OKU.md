# Gece 25 Aralık paketi

Klasör Windows'ta: `vezir-windows\gece-25ara` (zip'ler `vezir-windows` içine açılır; ad değişmesin, `gece-24ara` silinmesin: fastchess ve açılışlar oradan alınır).

**Yalnız denetim (maç yok, bota dokunmaz):** `powershell -NoProfile -ExecutionPolicy Bypass -File gece-25ara\usta.ps1 -Kuru`
**Başlatma:** `Testleri-Baslat.bat` ya da `powershell -NoProfile -ExecutionPolicy Bypass -File gece-25ara\Baslat.ps1`

Sırası:
1. Dosyaları, ağı ve motorları denetler. Eksik varsa bota dokunmadan durur. Bot oyundaysa bitmesini bekler, sonra kapatır.
2. `arama-25`: yeni arama, bugünkü bota karşı (8+0,08, en çok 4000 oyun; ~3 saat, erken bitebilir).
3. `ortak-25`: geçtiyse, 4 çekirdekte ortak düzeltme tabloları (4+0,04, en çok 2400 oyun; ~3 saat).
4. Çok katmanlı ağ `k25r`: 200 adım eğitim (~9–10 saat, Ranger). 10. ve 40. adımda uyum ve sağlık denetimi; başta bozulursa AdamW ile baştan (`k25a`).
5. `ag-k-25`: yeni ağ, bugünkü ağa karşı (en çok 4000 oyun; ~3 saat).
6. Bot geçenlerin hepsiyle açılır. Hiçbiri geçmezse bugünkü sürümle açılır.

Toplam: genelde 12–16 saat, en kötü 18–19 saat (AdamW'ye dönülürse biraz daha uzun). Bilgisayar yeniden açılırsa kendiliğinden başlamaz: aynı komut kaldığı yerden sürdürür.

- Botu hemen istersen: klasöre boş `BOTU-AC.txt` koy; o ana kadar geçenlerle açılır. Eğitim sonra aynı komutla kaldığı yerden sürer.
- Her şeyi durdurmak: boş `DUR.txt`. Bot kapalı kalır.
- Günlük `durum.txt`, sonuçlar `sonuclar\ozet.txt`, geçen arama sürümü `kabul.txt`.
- İlk maç açılınca `sonuclar\arama-25.txt` içinde iki motorun da büyük sayfa kullandığına bak (biri alamazsa hız karşılaştırması yanlı olur).

## Açılış kitabı (`bot-kitap`, Yağız onaylarsa)
Bot kapalıyken: `VezirBOT\lichess-bot.mjs` yedeklenir (`lichess-bot-yedek-2512.mjs`), yerine `lichess-bot-kitap.mjs` konur; `kitap-25.json` VezirBOT klasörüne kopyalanır; `Botu-Baslat-11.bat` içinde `set BOT_KITAP_SUZGEC=20` satırının altına `set BOT_KITAP=%~dp0kitap-25.json` eklenir. Kapatmak için o satır silinir. Kitap açıkken usta oyunları sorgulanmaz; kitap dışında motor kendi düşünür.
