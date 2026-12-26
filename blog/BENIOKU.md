# Vezir'in Divanı (blog)

Vezir'in geliştirme günlüğü. Aynı yazılar iki yerde yayımlanır: Lichess blogu ve GitHub Pages (`docs/`).

## Klasörler

| Yol | Ne |
|---|---|
| `tr/`, `en/` | Yazıların kaynağı (markdown + üstte kısa bilgi bloğu). Tek doğru kaynak bunlar. |
| `kapaklar/` | Kapak görselleri, 1600×900 JPG (TR ve `-en` İngilizce). Lichess'e bunlar yüklenir. |
| `lichess/tr/`, `lichess/en/` | Lichess'e yapıştırmaya hazır metinler (üretilir, elle düzenleme). |
| `kapak-kaynak/` | Kapakların çizim kodu (`lib.js` ortak parçalar, `kapak-0N.js` her kapak), yazı tipleri ve tasarım felsefesi (`FELSEFE.md`). |
| `kapak-kaynak/3b/` | Kapaklardaki Paşa ve eşyaların 3B sahneleri (Blender kodu + çizilmiş saydam katmanlar). Yeniden çizmek için oradaki README. |
| `pasa/` | Sitedeki 3B Paşa görselleri: dört yüz ifadesi, tam boy, ana sayfa kemeri, favicon. Hangi notta hangi ifadenin çıkacağı `site.js` içindeki `IFADE` tablosunda. |
| `site.js` | Üretici: markdown → `docs/` sitesi + `lichess/` metinleri. |

## Lichess'te yayımlama

Her yazı için `lichess/<dil>/<yazı>.md` dosyasını aç:

1. Lichess → Topluluk → Bloglar → **Yeni blog yazısı**.
2. **Başlık** ve **Giriş** alanlarına dosyanın ilk iki satırını yapıştır.
3. **Kapak**: `KAPAK` satırındaki görseli yükle.
4. Çizginin altındaki her şeyi gövdeye yapıştır. Tek satırda duran `https://lichess.org/xxxxxxxx` oyun linkleri Lichess'te tahta olarak görünür.
5. Konular: Chess engine, Chess bot, Software Development. Dil: Türkçe ya da English.

İki blog var: **Vezir'in Divanı** (`tr/`, `en/` → `docs/`, Bölüm I–VI, kapandı) ve **Vezir'in Seferi** (`sefer/tr/`, `sefer/en/` → `docs/sefer/`, VezirBOT ile başlayan yeni blog, kendi Bölüm I'inden). Seferi'nin Lichess metinleri `lichess-sefer/`, kapakları `kapaklar/sNN-*.jpg` (kaynak `kapak-kaynak/kapak-sNN.js`).

## Yeniden üretme

```
node blog/kapak-kaynak/render.js 01 02 03 04 05 06 s01                 # Türkçe kapaklar
KAPAK_DIL=en node blog/kapak-kaynak/render.js 01 02 03 04 05 06 s01    # İngilizce kapaklar
node blog/site.js                                               # docs/ + lichess/
```

Playwright (Chromium) ve ImageMagick (`convert`) gerekir. Yazı tipleri OFL lisanslı, `kapak-kaynak/fonts/` ve `docs/assets/fonts/` içinde.

GitHub Pages: Settings → Pages → Branch `main`, klasör `/docs` → https://yagiz-tyl.github.io/vezir/

## Kurallar

- Yazılarda ve sitede projenin bir yapay zekâ asistanıyla yapıldığı yazmaz.
- Her sayı ölçülmüş bir sonuçtan gelir (HANDOFF.md ve `notlar/`). Uydurma sayı yok.
- Yeni yazı (Seferi): `sefer/tr/02-...md` + `sefer/en/02-...md`, `seri: 2`, yeni kapak `kapak-kaynak/kapak-s02.js` (adı `s02-...`). Divan kapandı, ona yazı eklenmez.
