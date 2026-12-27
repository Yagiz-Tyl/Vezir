# Çalışma kuralları

- Yağız ile gündelik Türkçe konuş, kısa ve net.
- Durum, planlar ve ayrıntılı notlar bu depoda değil: proje hafızasında ve proje dosyalarında (`/mnt/project-files/depo-notlari/`, önce `HANDOFF.md`).
- Motor değişikliği SPRT maçıyla ölçülmeden varsayılan olmaz.
- Commit yazarı ve commit'leyen her zaman Yagiz-Tyl; başka ad ya da ortak yazar satırı eklenmez. İlk commit'ten önce:
  `git config --global user.name Yagiz-Tyl && git config --global user.email 244790006+Yagiz-Tyl@users.noreply.github.com`
  Push'tan önce kontrol: `git log origin/main..HEAD --format='%an %cn'`.
- `.lichess-token` ve benzeri gizli dosyalar asla commit edilmez.
- Lisans "tüm hakları saklıdır". Açık kaynak lisansı eklenmez, "açık kaynak" denmez. Uygulama kodu ve iş planları buraya konmaz.

## Depoya ne girer

- **Girer:** çalışan kod, testleri, güncel ağ (yalnız bir tane), kabul edilen adımın `notlar/olcumler.md` satırı.
- **Girmez:** gece planı, ara rapor, devir notu, tarihli test paketi (`gece-24ara` gibi), oyun kaydı, eski ağ, kişisel bilgisayar yolu. Bunlar proje dosyalarına konur.
- README yalnız ziyaretçi için: ne olduğu, nasıl denendiği, neyin nerede durduğu. Her küçük güçlenmede değişmez.
- Bir iş bitince tek, anlaşılır commit. Ara denemeler dalda kalır.
