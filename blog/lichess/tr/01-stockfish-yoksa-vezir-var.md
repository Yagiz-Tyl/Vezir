BAŞLIK: Stockfish’i ödünç almak yerine kendi motorumu yazdım
GİRİŞ: Stockfish’le çalışan bir satranç koçu uygulaması planlıyordum. Sonra aklıma tehlikeli bir soru geldi: motoru kendim yazsam ne kadar zor olabilir? Çok geçmeden Vezir Lichess’te botları yeniyordu.
KAPAK: blog/kapaklar/01-dogus.jpg
ETİKETLER: Chess engine, Chess bot, Software Development
------------------------------------------------------------------ aşağıdan itibaren gövdeye yapıştır

Kasımın son haftasında kafamda gayet makul bir plan vardı: bir satranç koçu uygulaması. Konumu Stockfish analiz edecek, ben de bulduğu hamleyi insan diliyle anlatacaktım. “Burada atını oynamalısın, çünkü…” gibi. Düşünme işi dünyanın en güçlü motoruna, anlatma işi bana. Akıllıca, değil mi?

Yalnız çalıştığım geliştirme ortamı güvenlik gereği dış dünyaya kapalıydı. Stockfish'i içeri almak, kapıdaki nöbetçiyle uzun bir pazarlık demekti. Nöbetçiye bakarken aklıma satranç programcılığının belki de en tehlikeli sorusu geldi:

> “Motoru kendim yazsam ne kadar zor olabilir ki?”

Bu seri o sorunun cevabı. Bu ilk bölüm de cevabın ilk iki haftası.

> *Paşa der ki:* “Ne kadar zor olabilir ki?” diye başlayan işler benim divanımda en az iki hafta sürer. Bu da sürdü.

## Vezir

Motorun adı **Vezir**.

Satrançta vezir tahtadaki en güçlü taştır. Osmanlı'da ise vezir, divanda oturup devlet adına karar veren kişiydi. İkisi de bir satranç motoruna uyuyor. Motor da her hamlede küçük bir divan kurar: onlarca aday hamle masaya gelir, her biri tartılır, biri seçilir.

Kapaklardaki Vezir Paşa da öyle biri: kallavi sarıklı, kürk yakalı kaftanlı, elinde fermanı. Sarığı büyük, kendine güveni sarığından da büyük. Her kararından emindir. Kimi zaman haklı çıkar, kimi zaman çıkmaz; bu seride ikisini de göreceksiniz. Seriye de onun defteri gibi düşünüp *Divan Defteri* adını verdim.

## Bir motor neyden oluşur?

Bir satranç motoru kabaca dört iş yapar:

1. Tahtayı bellekte tutar ve her konumdaki yasal hamleleri bulur.
2. Hamleleri, cevapları ve cevapların cevaplarını bir ağaç gibi açarak arar.
3. Aramanın durduğu yerde konuma bir puan verir: “Beyaz ne kadar iyi?”
4. Ve çoğu anlatıda atlanan dördüncü iş: yapılan bir değişikliğin motoru gerçekten güçlendirip güçlendirmediğini ölçmek.

## Önce sayılar tutmalı

İlk adım en sıkıcısı gibi görünür ama en tehlikelisidir. Hamle üreticisinde tek bir hata varsa, mesela geçerken alma nadir bir durumda yanlış işliyorsa ya da kale oynayınca rok hakkı silinmiyorsa, motorun geri kalanı ne kadar iyi olursa olsun boşa gider. Üstelik bu tür hatalar oyun izleyerek bulunmaz. Motor bin oyunda bir kez saçma bir hamle yapar, sen de “hmm, ilginç bir fikir” deyip geçersin.

Bunun için **perft**¹ denen bir test var. Bir konumdan başlayıp belli bir derinliğe kadar bütün yasal hamle dizilerini sayarsın ve sonucu herkesçe bilinen doğru sayıyla karşılaştırırsın. Başlangıç konumundan beş yarım hamle² sonra tam olarak **4.865.609** farklı oyun vardır. Ne bir eksik ne bir fazla. Bu sayı tutana kadar elindeki şey bir motor değil, kendinden çok emin bir rastgele hamle makinesidir.

Vezir, satranç programcılarının kullandığı altı standart test konumunun hepsinde bu sayıları birebir tutturuyor. Bu sayılar birkaç gün sonra bir kez daha işime yarayacaktı.

## Vezir nasıl düşünür?

Aramanın temeli eski bir fikir: ben puanımı en yükseğe çıkaran hamleyi seçerim, rakibim de en düşüğe indireni. Yani rakibin her zaman en iyi cevabı vereceğini varsayarım.

Sorun, satranç ağacının çok hızlı büyümesi. Ortalama bir konumda 30 civarı yasal hamle var; yalnızca altı yarım hamle derinlik bile yüz milyonlarca konum demek. Burada **alfa-beta**³ devreye giriyor. Fikrini aslında hepimiz lokantada kullanırız. Menüdeki ilk yemeği zaten beğendin. İkinci yemeğin ilk malzemesi “haşlanmış ciğer”. Gerisini okumana gerek var mı? Yok; o yemek ilkinden iyi olamaz. Satrançta da öyle: bir hamleyi çürüten tek bir güçlü cevap bulduysan, rakibin öbür cevaplarına bakmazsın. Alfa-beta bir hamlenin elindeki en iyi seçenekten kötü olduğunu kanıtladığı anda o dala bakmayı bırakır.

> *Paşa der ki:* Ciğere haksızlık edildiği kanaatindeyim. Ama hesap doğru.

Bunun ne kadar işe yaradığı, hamlelere hangi sırayla bakıldığına bağlı. En iyi hamleye önce bakarsan ağacın büyük kısmı hiç açılmaz. Vezir'in divanında söz sırası bu yüzden bellidir: önce bir önceki aramadan hatırlanan hamle, sonra kârlı taş almalar, sonra başka dallarda işe yaramış hamleler, en son da geri kalanlar. Divanda da böyle değil midir? Önce kıdemliler konuşur.

Bir de **ufuk etkisi** var. Aramayı tam altıncı yarım hamlede kesersen paşa rakibin vezirini alıp bayram eder; ufkun hemen ötesinde kendi vezirinin de gideceğini görmez. Çözümü, derinlik bitince yalnızca taş almalara bakarak konum sakinleşene kadar devam etmek.

## JavaScript'ten C'ye

İlk motoru JavaScript'le yazdım, çünkü uygulama tarayıcıda çalışıyordu. Çalıştı da; birkaç geliştirme turunda kendi eski sürümlerine karşı belirgin şekilde güçlendi. Ama sınırına çabuk geldi: saniyede yaklaşık 300 bin konuma bakabiliyordu. Satrançta hız doğrudan güç demek. Aynı sürede bir hamle daha derine bakmak, pek çok “akıllı” fikirden daha değerli.

Daha hızlı bir dil lazımdı. Aklımda Rust da vardı ama sonunda satranç motorlarının onlarca yıldır en sevdiği dilde karar kıldım: C. Eski, sade, çok hızlı ve hiçbir hatayı affetmeyen bir dil. Motoru C ile baştan yazdım. Aynı kod hem tarayıcıda hem bilgisayarda çalışacak şekilde derleniyor.

Tahtayı tutma biçimini de bu sırada değiştirdim ve **bitboard**⁴ kullandım. Satranç tahtasında 64 kare var; bilgisayar da tek bir sayıyı 64 bitle tutar. Her taş türü için bir sayı, her bit bir kare. Böylece “atım hangi boş karelere gidebilir?” gibi sorular tek bir işlemle cevaplanıyor. Kapaktaki ızgara da böyle bir sayı: başlangıç konumunda taş bulunan bütün kareler. Bilgisayarın dilinde adı 0xFFFF00000000FFFF.

C'ye geçişin doğru olduğunu nasıl bildim? Yine sayılarla. C sürümü o altı perft sayısını birebir verdi; üstüne iki motor 8.946 farklı konumda birebir aynı puanı hesapladı. Bir sayı ya tutar ya tutmaz.

C sürümü tarayıcıda saniyede 1 milyon civarı, bilgisayarda 2 milyonun üstünde konuma bakıyor. JavaScript sürümüne karşı oynattığımda aradaki fark yaklaşık **250 Elo**⁵ çıktı. Satranç bilgisi aynı kaldı; Vezir sadece daha hızlı düşündü. Bazen en iyi yeni fikir, eski fikri daha hızlı düşünmektir.

## Vezir sahaya çıkıyor

Kendi eski sürümüne karşı oynamak ilerlemeyi ölçer ama biraz aynanın karşısında boks yapmaya benzer: her raundu kazanırsın, kimse de seni izlemez. Asıl sınav başka motorlardır.

Vezir için Lichess'te [bir bot hesabı](https://lichess.org/@/VezirBOT) açtım. Evdeki Windows bilgisayarım gece gündüz açık; Vezir orada başka botlarla oynuyor. 1 Aralık gecesi, Lichess'teki yapay zekânın en üst seviyesi olan Stockfish seviye 8'e karşı ilk galibiyetini aldı. Ardından bir tane daha:

https://lichess.org/vMmhTvZv

https://lichess.org/ypvsUA2T

O gece ekranın önünde bir paşa gibi kurulup oturduğumu itiraf etmeliyim.

O zamandan beri 3+2 blitzde⁶ 189 oyun oynadı, yarıdan fazlasını kazandı; blitz puanı 2300'ün üstünde. Kendinden güçlü botlar ona hâlâ ders veriyor ve verdikleri ders hep aynı: açılış eşit bitiyor, sonra oyun ortasında konum yavaş yavaş kötüleşiyor. Tek bir büyük hata yok, bir sürü küçük yanlış değerlendirme var.

Bunun sebebini aramak beni sinir ağlarına götürdü. Bir sonraki bölümde Vezir'e kendi oyunlarından öğrenen bir değerlendirmeyi nasıl taktığımı anlatacağım. İlk ağlar eski yönteme açık ara kaybetti. Sebebi bulduğumda gülmekten kendimi alamadım.

Vezir'in kaynak kodu GitHub'da: [github.com/Yagiz-Tyl/vezir](https://github.com/Yagiz-Tyl/vezir)

---

## Notlar

1. **Perft:** İngilizce “performance test” kısaltması. Motoru oynatmadan, yalnızca hamle üretiminin doğru olup olmadığını sayarak kontrol eder.
2. **Yarım hamle:** Tek bir tarafın hamlesi. Beyazın bir hamlesi ile siyahın cevabı birlikte iki yarım hamle eder.
3. **Alfa-beta:** Aramada, sonucu değiştiremeyeceği kanıtlanan dalları kesen yöntem. Doğru sırayla bakıldığında aynı sürede çok daha derine inmeyi sağlar.
4. **Bitboard:** Tahtayı 64 bitlik sayılarla tutma yöntemi. “Beyaz piyonlar” bir sayıdır; bir bit 1 ise o karede beyaz piyon vardır.
5. **Elo:** Satrançta göreli gücü ölçen puan. Aralarında 100 Elo fark olan iki oyuncudan güçlü olan, puanların yaklaşık yüzde 64'ünü alır.
6. **3+2:** Her oyuncuya 3 dakika verilen ve her hamleden sonra saate 2 saniye eklenen süre kontrolü.
