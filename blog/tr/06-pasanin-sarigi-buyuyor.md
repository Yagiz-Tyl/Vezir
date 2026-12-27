---
baslik: Paşanın sarığı büyüyor
ozet: Üçüncü ağ +178 Elo getirdi, dördüncüsü hiçbir şey getirmedi, beşinci için kafayı büyütmek gerekti. Bu arada bot da 14 saat boyunca hiç gelmeyecek bir hamleyi bekledi.
tarih: 2026-12-14
kapak: 06-kavukluk.jpg
slug: pasanin-sarigi-buyuyor
seri: 6
---

# Paşanın sarığı büyüyor

İkinci bölümde Vezir'in bir zaafını yazmıştım: saldırmayı biliyor, beklemeyi bilmiyor. Bulmacalarda matları ve çatalları neredeyse hiç kaçırmıyor, ama zugzwang'da ve vezirli oyun sonlarında tökezliyordu. Üçüncü sinir ağının verisini bu yüzden oyun sonlarıyla doldurmuştum.

Bu bölüm o ağın ve ondan sonra gelenlerin hikâyesi. Kapakta bir kavukluk var: eski Osmanlı evlerinde sarıkların gece dinlendirildiği, duvara asılan süslü raf. Bizim kavukluğumuzda beş yer var, her biri Vezir'in bir sinir ağı için. Sarığın boyu ağın gücünü gösteriyor. Beşinci yer boş, çünkü en uzun sarık rafta değil, paşanın başında. Tepesinde de bir sorguç var.

## Üçüncü ağ: +178

Üçüncü ağ, ikinciden yaklaşık on sekiz kat fazla veriyle eğitildi: 140 milyonu aşkın konum, üçte biri on ya da daha az taşın kaldığı oyun sonları. Ağın yapısı hiç değişmedi. Yalnızca okuduğu kitap kalınlaştı.

İkinci ağa karşı maça çıktı. Test fazla düşünmedi ve kararını verdi: kabul, **+178 Elo**. Bu, serinin en büyük sıçraması; kum saatinin getirdiği +159'u bile geride bıraktı. Kapaktaki üçüncü sarığın ikinciden o kadar uzun olmasının sebebi bu.

>>> +178 | ± 53 | Üçüncü ağ, ikinciye karşı | kabul

Ders basit: Vezir'in kafasındaki yanlış anlamaların çoğu kötü bir fikirden değil, az veriden geliyormuş. Ona yeterince oyun sonu gösterince oyun sonunu öğrendi.

## Dördüncü ağ: aynı boy

Bir sonraki adım kendiliğinden belliydi: daha da fazla veri. Dördüncü ağ 170 milyona yakın konumla eğitildi; bunların bir kısmı üçüncü ağın kendi oyunlarından geliyordu. Üçüncüyle dördüncü binden fazla oyun oynadı.

Sonuç: fark yok. İki ağ birbirine denk çıktı.

>>> −1,8 | ± 14,2 | Dördüncü ağ, üçüncüye karşı | fark yok

Kapakta dördüncü sarığın üçüncüyle aynı boyda olması bir çizim hatası değil; ölçü gerçekten bu. En olası açıklama şu: ağın ortadaki katmanı¹ 256 nörondan oluşuyordu ve o kafa dolmuştu. Dolu bir rafa kitap sıkıştırmaya benziyordu; yeni gelen kitap eskisini itiyordu. Daha fazla bilgi için daha fazla yer lazımdı.

## 512: daha büyük bir kafa

Ortadaki katmanı iki katına çıkardım: 256 yerine 512 nöron.

Büyük kafanın iki bedeli olur. Birincisi hız: her konumda daha çok hesap yapılır. Ölçtüm; tarayıcıda Vezir yalnızca yüzde 9 civarı yavaşladı. İkincisi eğitim: 180 milyona yakın konumu belleğe tek seferde yüklemek ağır bir iş. Eğitim programını bu yüzden yeniden düzenledim: artık veriyi parça parça okuyabiliyor ve aynı iş için eskisinin onda birinden az bellek kullanıyor.

512 nöronlu ağ üçüncü ağa karşı maça çıktı: **+48 Elo**, kabul. Kapakta onun sarığını rafta değil, paşanın başında görüyorsunuz. Tepesindeki sorguç da ondan: Osmanlı'da sarığa takılan, rütbeyi gösteren mücevherli tüy süsü. Lichess'teki bot artık bu ağla oynuyor.

>>> +48 | ± 24 | 512 nöronlu ağ, üçüncüye karşı | kabul

>> Sorguç bana çok yakıştı. Kimse aksini iddia etmedi.

Geriye dönüp bir hesap yaptım. İkinci bölümde Vezir'in ağı el yapımı kurallara 142 Elo'ya kadar kaybediyordu. Bütün testleri uç uca eklersem bugünkü ağ o kuralların kabaca 400 Elo önünde. Kabaca, çünkü her test biraz farklı koşullarda yapıldı. Ama yönü tartışmasız ve hepsi, eksik o 2,6 yerine konduktan sonra geldi.

---

## 14 saatlik bekleyiş

Bu arada botun başına yine bir şeyler geldi. Dördüncü bölümü okuduysanız şaşırmazsınız.

Bir sabah botun kayıtlarına baktım. Vezir bütün gece tek bir oyun oynamamış, gelen her daveti “sonra” diye geri çevirmişti. Çünkü meşguldü. Neyle?

Akşam bir botla oyun başlamış. Rakip ilk hamlesini hiç yapmamış. Lichess böyle oyunları normalde kısa sürede iptal eder, ama bu oyun bir davetle başladığı için etmemiş. Vezir de kibar bir paşa olarak beklemiş. Tam **14 saat**.

>> Belki rakip düşünüyordu. Düşünen birini rahatsız etmek bize yakışmaz.

İkinci bölümde Vezir'in beklemeyi bilmediğini yazmıştım. Yanılmışım: beklememesi gereken yerde gayet güzel bekliyor.

Artık Vezir'in bir bekçisi var. Rakip ilk hamlesini 30 saniye içinde yapmazsa oyun iptal ediliyor. Rakip oyunu terk ederse Vezir galibiyeti istiyor. Sunucudan bir süre ses gelmezse bağlantı yenileniyor. Bunların hiçbiri işe yaramazsa beş dakika sonra o oyun bırakılıyor ve sıra yeni rakiplere geçiyor.

## İki paşa, tek divan

Dördüncü bölümde tek paşa iki divanda oturmuştu. Bir gece de tersi oldu. Aynı Lichess hesabıyla iki Vezir aynı anda oynadı: biri dört çekirdekle, öbürü on bir çekirdekle. İki pencere, iki ayrı program, aynı hesap. İkisi de davet gönderiyor, ikisi de oyun kabul ediyordu. Lichess'in gözünde tek bir bot vardı ve bu bot iki farklı hızda düşünüyordu.

Artık ilk açılan Vezir divanın kapısına bir kilit asıyor. İkinci bir Vezir açılmaya kalkarsa kilidi görüyor, “başka bir bot zaten çalışıyor” yazıp kendiliğinden kapanıyor. Bir divanda tek paşa olur.

## Önde olup beraberliğe razı olmak

Bir de çözümü hâlâ testte olan bir mesele var.

Kendinden 160 puan kadar zayıf bir bota karşı Vezir bir piyon öndeydi. Sonra aynı konumu üç kez tekrarladı ve oyun berabere bitti. Hata değildi: Vezir konumu neredeyse eşit görüyordu ve beraberlik onun gözünde sıfır puandı. Ama çok daha zayıf bir rakibe karşı beraberlik, Lichess puanından da bir şey götürür.

Satrançta bunun bir adı var: **contempt**², yani rakibi biraz küçümsemek. Güçlü oyuncular da yapar; zayıf rakibe karşı beraberliğe kolay razı olmazlar. Vezir'e de rakibin puanına göre beraberliği biraz daha az sevmeyi öğretiyorum. Fikir hazır, şimdi maçta. Divana mı girecek, mezarlığa mı gidecek, göreceğiz.

## Bugün

Bu serideki her şey Vezir'in ilk bot hesabında yaşandı. O hesapta blitz puanı, ilk bölümdeki 2300'lerden 2500'lerin üstüne çıktı. Şimdi Vezir yeni bir hesaba, [VezirBOT](https://lichess.org/@/VezirBOT)'a taşınıyor. Oyunun başında rakibine Türkçe ve İngilizce “Merhaba, iyi oyunlar” diyecek ve kendini “Türkiye'de yapıldı” diye tanıtacak. Puanı sıfırdan başlıyor; paşa yeni divana sıfır kıdemle giriyor, ama sarığını yanında getiriyor.

Sırada ne var? Kendinden güçlü motorlarla yaptığım uzun maçlarda bir şey çok net göründü: aynı sürede onlar 27 ile 30 yarım hamle derine iniyor, Vezir 22'de kalıyor. Paşanın kafası büyüdü. Şimdi sıra gözünde: daha uzağı görmesi lazım.

Bu blog burada tamamlanıyor. Altı bölümde Vezir, kendinden çok emin bir rastgele hamle makinesinden 2500'lük bir bota dönüştü. Yeni hesapla birlikte yeni bir blog başlıyor: [Vezir'in Seferi](https://yagiz-tyl.github.io/vezir/sefer/). Yeni hesapta sıfırdan tırmanışı ve 2800 hedefini orada anlatacağım. Divan burada kapanıyor; paşa sefere çıkıyor.

>> Yeni defterin ilk sayfası boş. Mürekkebi hazırladım bile.

Vezir'in kaynak kodu GitHub'da: [github.com/Yagiz-Tyl/vezir](https://github.com/Yagiz-Tyl/vezir)

---

## Notlar

1. **Ortadaki katman:** Sinir ağının giriş (tahta) ile çıkış (puan) arasındaki katmanı. Teknik adı “gizli katman”. Nöron sayısı ne kadar çoksa ağ o kadar çok ayrıntıyı aklında tutabilir, ama o kadar yavaş hesaplanır.
2. **Contempt:** İngilizcede “küçümseme”. Motorun beraberliği sıfır değil, biraz eksi saymasıdır. Böylece zayıf rakibe karşı tekrara ya da beraberliğe kolay razı olmaz, oyunu sürdürmeye çalışır.
