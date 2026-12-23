# CLAUDE.md

**Yeni oturumda ilk iş: [HANDOFF.md](HANDOFF.md) dosyasını baştan sona oku.** Proje durumu, açık işler, kullanıcı tercihleri ve sıradaki adımlar orada. Ayrıntılı kararlar ve geçmiş ölçümler `notlar/` klasöründe.

Kısa kurallar:
- Kullanıcıyla gündelik Türkçe konuş, kısa ve net.
- Doğrudan `main`'e commit/push etmek serbest (yerleşik pratik).
- Blog sitesinde (`docs/`) ve yazılarda projenin Claude ile yapıldığı yazmasın.
- Motor değişiklikleri maçla ölçülmeden (SPRT) motora girmez.
- `.lichess-token` ve benzeri gizli dosyalar asla commit edilmez.
- Bu repo AÇIK ama açık kaynak değil (LICENSE: tüm hakları saklıdır). Açık kaynak lisansı ekleme, "açık kaynak" yazma. Uygulama kodu ve iş planları buraya değil, gizli `Yagiz-Tyl/Vezir-app` reposuna.
- Commit yazarı ve commit'leyen HER ZAMAN Yagiz-Tyl (244790006+Yagiz-Tyl@users.noreply.github.com); Co-Authored-By: Claude satırı eklenmez (Yağız isteği: Contributors'ta yalnız o görünsün). Bulut ortamı varsayılanı `Claude <noreply@anthropic.com>`; ilk commit ya da merge'den önce şunu çalıştır (`.claude/settings.json` kancası da yapar):
  `git config --global user.name Yagiz-Tyl && git config --global user.email 244790006+Yagiz-Tyl@users.noreply.github.com`
  Merge commit'leri dahil. Push'tan önce `git log origin/main..HEAD --format='%an %cn'` ile kontrol et.
- Kabul edilen güç adımı README.md ve README.en.md tablosuna yazılır, sonra `node tools/elo-grafigi.mjs` grafiği yeniler.
- Yeni önemli karar ya da durum değişikliğinde HANDOFF.md'yi güncel tut.
