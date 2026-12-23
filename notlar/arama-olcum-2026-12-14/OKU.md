# Arama ölçüm araçları (14 Ara 2026)

Sonuçlar ve yorum: `notlar/guclu-motorlar-karsilastirma-2026-12-14.md`.

- `uci_olc.py motor konumlar.epd cikti.json "go movetime 2000" Hash=64 Threads=1`: her konumda derinlik başına düğüm/süre ve seçilen hamle.
- `ozet.py ad1 ad2 ...`: ortalama derinlik, düğüm/sn, derinlik 10/14 için düğüm, dallanma (ad.json dosyalarından).
- `abl.py base nmp ...`: `abl-<ad>.json` (sabit derinlik) düğüm oranları.
- `skor.py motor konumlar.epd cikti.json "go depth 1"`: konum başına skor; `dogruluk.py` hakemle ilişkiyi hesaplar.
- `hakem.py hakem_motor girdi.json cikti.json 22`: hakemin en iyi skoru ve verilen hamlelerin `searchmoves` skorları; `kalite.py kosul1 ...` hamle kaybı tablosu.
- `konum_sec.py`: Mac maçı PGN'inden `p160.epd`yi üretir (tohum 14).
- `ablasyon.patch`: ağaç boyu deneyinde kullanılan deney bayrakları (EXP_NOCHK, EXP_NMP, EXP_RFP, EXP_IIR, EXP_FUT, EXP_STATS). Ölçüm içindir, motora girmedi.

Konum dosyaları: `kritik40.epd` (başlangıç + 39 kritik konum), `p160.epd` (160 oyun konumu).
