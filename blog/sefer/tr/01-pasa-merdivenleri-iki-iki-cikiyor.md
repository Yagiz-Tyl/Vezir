---
baslik: Paşa merdivenleri ikişer ikişer çıkıyor
ozet: Yeni hesapta Vezir'in blitz puanı 2800'e ulaştı. Bunu daha iyi bir öğretmene, iki kat büyüyen bir kafaya ve ekran kartımın gece mesaisine borçlu. Bir de on kez geri çevrilen bir beraberlik teklifi var.
tarih: 2026-12-20
kapak: s01-merdiven.jpg
slug: pasa-merdivenleri-iki-iki-cikiyor
seri: 1
---

# Paşa merdivenleri ikişer ikişer çıkıyor

Yeni bir blog, yeni bir sefer. Vezir, sıfırdan yazdığım satranç motoru. İlk altı bölümünü [Vezir'in Divanı](https://yagiz-tyl.github.io/Vezir/)'nda anlattım; bu blog, yeni Lichess hesabıyla başlayan hikâye.

Divan'ı kapatırken bir söz vermiştim: paşanın kafası büyüdü, şimdi sıra gözünde. Güçlü motorlar aynı sürede Vezir'den çok daha derine iniyordu; ben de Vezir'e daha uzağı göstermeye hazırlanıyordum.

Sonra her zaman yaptığım şeyi yaptım ve önce ölçtüm.

Kapakta bir merdiven var. Her basamak, bu iki haftada maçla ölçülmüş bir kazanç; basamağın boyu kazancın boyu. En alttaki basamak, ilk blogun bittiği yer: 512 nöronlu ağ. En üstte yeni divanın kapısı duruyor. Kapıda asılı levhaya birazdan geleceğim.

## Göz değil, akıl

Vezir'i kendinden güçlü motorlarla yan yana koydum ve aynı konumlarda ne yaptıklarını tek tek karşılaştırdım. Ne kadar hızlı düşünüyorlar, ne kadar derine iniyorlar, hamleleri ne kadar iyi.

İlk sürpriz hız oldu: Vezir saniyede onlar kadar konuma bakıyor. İkinci sürpriz daha büyüktü. Bizi yenen motorlardan biri tam olarak Vezir'in derinliğinde düşünüyordu, bir başkası daha da sığdı. İkisi de yine kazanıyordu.

Demek ki mesele ne kadar uzağa baktığı değil, baktığı yerde ne gördüğüydü. Her motorun ağına aynı konumları gösterip verdiği notu iyi bir hakemin notuyla karşılaştırdım. Sinir ağlı motorların içinde en kötü not veren Vezir'di.

>> Gözümde bir sorun yokmuş. Gördüğümü yanlış yorumluyormuşum. Bu da bir teselli sayılır.

İlk blogda da bunu yaşamıştım. Dördüncü ağ, kendi verimizden daha fazlasını görünce hiç güçlenmemişti. Bir de bütün verimizi, 234 milyon konumun tamamını, tek bir ağa okuttum. Sonuç yine aynı: fark yok. Bu bir duvardı ve duvarın sebebi artık açıktı.

## Daha iyi bir öğretmen

Vezir'in ağı şimdiye kadar hep Vezir'in kendi oyunlarından öğrendi. Her konumun yanına Vezir'in kendi kısa düşünmesinin sonucunu yazıyordum. Yani öğrenci, kendi yazdığı cevap anahtarıyla çalışıyordu. Bir yere kadar işe yarıyor. Sonra öğrenci, öğretmenin bildiği kadarını öğrenmiş oluyor ve orada duruyor.

Çözüm daha iyi bir öğretmendi. Satranç dünyasında herkese açık paylaşılan dev bir veri seti var: çok güçlü bir motorun¹ kendi kendine oynadığı oyunlardan milyarlarca konum, her birinin yanında o motorun derin düşünmesinin sonucu. Bir aylık dilimini indirdim. Üç milyardan fazla konum çıktı. Elemeden geçenler bile bizim bütün verimizin altı katı.

Ağın yapısına hiç dokunmadım. Aynı 512 nöron, aynı kafa. Değişen tek şey, o kafaya kimin ders verdiği.

>>> +64 | ± 19 | Yeni veriyle eğitilen ağ, kendi verimizle eğitilene karşı | kabul

Aynı öğrenci, daha iyi bir öğretmen, +64 Elo.

## Ekran kartının gece mesaisi

Bu kadar veriyle eski yöntemle eğitim yapmak haftalar sürerdi. Şimdiye kadar ağları bilgisayarın işlemcisinde eğitiyordum. İlk blogdaki 512 nöronlu ağ yaklaşık üç saat sürmüştü.

Masaüstü bilgisayarımda bir ekran kartı var. Ekran kartları tam da sinir ağlarının istediği türden hesapta, aynı basit işlemi binlerce sayı üzerinde birden yapmakta çok iyi. Eğitimi oraya taşıdım. Kart artık saniyede iki milyona yakın konum okuyor. Yeni ağ dört milyar konumu yarım saatten biraz fazla bir sürede bitirdi.

>> Ekran kartı gündüz padişahın, gece benim. Kimse şikâyetçi değil. En azından ekran kartı bir şey demedi.

## Kafa yine büyüdü: 1024

Öğretmen iyileşince eski bir soru yeniden açıldı. İlk blogda kafa dolduğu için onu 256'dan 512'ye çıkarmıştım. Şimdi yeni veriyle 512 de dolmuş olabilir miydi?

Ortadaki katmanı² bir kez daha iki katına çıkardım: 1024 nöron. Aynı ekran kartı, aynı veri. Bir değişiklik daha yaptım: ağın son kararı artık tahtada kaç taş kaldığına bakıyor. Kalabalık bir orta oyunla üç taşlı bir oyun sonu için ayrı bir “son söz” var. İkisi aynı oyun değil, aynı gözle bakılmamalı.

Büyük kafanın bedeli yine hız. Vezir her konumda daha çok hesap yapıyor; nerede ölçtüğüme göre yüzde 11 ile 22 arası yavaşladı. Ama düşündüğü her konumu daha iyi anlıyor ve bu bedelin fazlasıyla karşılığını veriyor.

>>> +85 | ± 21 | 1024 nöronlu ağ, yeni veriyle eğitilen 512'ye karşı | kabul

Bu, merdivenin en yüksek basamağı. Kapakta paşa onun üstünde duruyor.

## Tarayıcıdan çıkan paşa

Vezir bugüne kadar Lichess'te tarayıcı teknolojisiyle³ oynuyordu. Kolay ve her yerde çalışıyor, ama bilgisayarın bütün gücünü kullanamıyor.

Vezir'i doğrudan Windows'ta çalışan bir programa çevirdim. İşlemcinin bir seferde on altı sayıyı birden toplayabilen özel komutlarını da sinir ağının hesabına bağladım. İlk denemede program tarayıcıdaki hâlinden hızlı çıkmadı. Sebebi, programı derleyen aracın her düşünce zincirine ayrı not defteri tutarken dolambaçlı bir yol kullanmasıydı. Derleyiciyi değiştirince Vezir ilk kez gerçekten hızlandı.

>>> +35 | ± 19 | Windows programı, tarayıcıdaki Vezir'e karşı | kabul

Tek satır satranç bilgisi eklemeden 35 Elo. Aynı paşa, daha hızlı bir at.

## Üç küçük basamak

Aramada da üç küçük ayar maçtan geçti. Biri “pas geçme”⁴ hilesini biraz daha cesur kullanmak, biri boşa giden hesapları atlayarak hızlanmak, biri de açıkça önde olduğu dallarda daha erken vazgeçmek. Her biri 8 ile 12 Elo arası getirdi. Küçük ama birikiyor; kapakta “ayarlar” basamağı bu üçünün toplamı.

Bir dördüncü fikir, şah çeken hamlelerde aramayı daha az uzatmak, mezarlığa gitti. [Divan'ın üçüncü bölümünü](https://yagiz-tyl.github.io/Vezir/yazilar/tutmayan-fikirler-mezarligi.html) okuyanlar bilir: orası kalabalık ama huzurlu bir yer.

Basamakları uç uca eklersem ilk blogun sonundan bu yana kabaca 200 Elo çıkıyor. Kabaca, çünkü her maç biraz farklı koşullarda oynandı. Ama yönü tartışmasız.

---

## Yeni divan

İlk blogun sonunda Vezir yeni bir hesaba, [VezirBOT](https://lichess.org/@/VezirBOT)'a taşınıyordu. Paşa yeni divana sıfır kıdemle girdi ama yukarıdaki her şeyi yanında getirdi: yeni ağ, yeni veri, Windows programı.

Eski hesapta blitz puanı 2530'larda kalmıştı. VezirBOT daha ilk günlerinde 2800'e çıktı: ilk 108 oyunda 70 galibiyet, 23 beraberlik ve 15 yenilgi. Yazı yayına girerken puan 2860'a gelmişti; aradaki basamaklar sonraki yazının konusu.

>> Yeni divanda bana henüz kimse “efendim” demiyor. Ama karşıma oturan herkes artık iki kez düşünüyor.

## Teknik olarak imkânsız

Botun geçmiş maçlarını kontrol ederken bir şeye rastladım: süre yüzünden kaybedilmiş bir maç, hem de önde olduğumuz hâlde. Yüzlerce maç arasında bir maçı süreden kaybetmiş, ne olmuş ki diyebilirsiniz. Ama bu kritik bir hataydı. Çünkü botu tasarlarken kalan süreye göre hamle yapmak üzerine tasarlamıştım: ne kadar süresi varsa, kalan tahmini oyunu değerlendirip süresini ona göre harcıyordu. Teknik olarak süreden kaybetmesi imkânsızdı. Ya da ben öyle sanıyordum.

Bunun olması için tek bir hipotezim vardı, ama öyle olduğunu da düşünmüyordum: 1024'lük ağa geçiş. Testlerden gördüğüm üzere bu ağ bana ciddi bir Elo kazandırmış, fakat Vezir'i yüzde 22'ye varan oranda yavaşlatmıştı. Yine de bot, [Divan'ın dördüncü bölümündeki](https://yagiz-tyl.github.io/Vezir/yazilar/bot-bir-fare-tiklamasiyla-dondu.html) tıklama hatası dışında hiç süreden kaybetmemişti.

Oyunu hamle hamle açınca suçlunun ağ olmadığı ortaya çıktı.

Bir dakikalık bir oyun, oyun sonu. Tahtada iki fil ve birkaç piyon kalmış, filler aynı renk karelerde. Vezir kendini bir piyon kadar önde görüyordu. Oyun sonu tablosu⁵ ise başka konuşuyordu: beraberlik, kimse kazanamaz. Rakip bunu bildiği için beraberlik teklif etti. Vezir reddetti. Rakip yine teklif etti. Vezir yine reddetti. Bu on kez oldu.

Vezir'in gözünde her teklif bir tuzaktı; ne de olsa öndeydi. Sonra kırk hamleye yakın filini bir o yana bir bu yana oynattı ve sonunda süresi bitti. Kazanılması imkânsız bir oyunu, beraberliği reddettiği için kaybetti.

>> Bir paşa teklifleri öyle kolay kabul etmez. Ama saatine bakması gerekirdi, bunu kabul ediyorum.

Kayıtlarda bir şey daha vardı: Vezir'in her hamlesinde, düşünme süresinin dışında, saniyenin beşte biri kadar bir kayıp. Hamleyi göndermek, cevabı almak, bir sonraki konuma hazırlanmak. Üç dakikalık oyunda kimse fark etmez. Saatinde yedi saniye kalmış bir oyunda ise her şeydir. Süre planı kusursuz olabilir; plan bu görünmez saniyeleri bilmiyorsa saat yine biter.

Artık Vezir iki şeyi biliyor. Tablo beraberlik diyorsa ya da süre azken kazanılamayacak bir oyun sonundaysa beraberliği kabul ediyor, gerekirse kendisi teklif ediyor. Ve saatini hesaplarken o görünmez kaybı da sayıyor.

## Harcamayı değil, biriktirmeyi öğrenmek

Hatırlıyorsanız, Divan'ın beşinci bölümünde ([“Satranç bilgisi eklemeden +159 Elo”](https://yagiz-tyl.github.io/Vezir/yazilar/hicbir-sey-ogretmeden-159-elo.html)) motorumuza süresini verimli kullanmayı öğretip ciddi bir Elo kazanmıştık. Ama şimdi de süreden tasarruf etmeyi öğretmem gerekiyordu. Çünkü rakiplerimize kıyasla Vezir erken oyunda süresini çok daha fazla harcıyor, ileri oyunda az süresi kaldığı için derinlik kaybediyordu. Yenilgilerimizin çoğu da bu geç oyundaki derinlik kayıplarından geliyordu.

Kayıtlar bunu açıkça gösteriyordu. Güçlü bir rakiple oynarken kırkıncı hamle civarında rakibin saatinin yarısı ya da daha fazlası dururken Vezir'inkinin beşte biri kalıyordu. Yenilgilerin çoğu da kırk altıncı hamleden sonra, saatte on saniye civarı kala geliyordu. O noktada Vezir aceleyle düşünmek zorunda kalıyor ve bakabildiği derinlik neredeyse yarıya iniyordu.

Yeni süre planı dört şey yapıyor. Oyunun başında daha az, oyun ilerledikçe daha çok süre veriyor. Düşündükçe en iyi hamle değişmiyorsa erken bırakıyor, fikir değiştirip duruyorsa biraz daha düşünüyor. Artışsız oyunlarda kalan süreyi önünde en az otuz hamle daha varmış gibi bölüştürüyor. Bir de rakibin süresinde önceden düşündüğü hamle gelirse o düşünceyi boşa saymıyor.

İki maç oynattım: biri hamle başına küçük bir süre artışıyla, biri hiç artış olmadan.

>>> +11 | ± 8 | Yeni süre planı, artışlı oyunlarda | kabul

>>> +41 | ± 16 | Yeni süre planı, artışsız oyunlarda | kabul

Artışsız oyunlarda kazanç neredeyse dört kat büyük. Mantıklı: orada harcanan saniye bir daha geri gelmiyor.

>> Kum saatini ilk kez gördüğümde bütün kumu hemen kullanmak istemiştim. Meğer biraz da kenara ayırmak gerekiyormuş.

## Hayali beraberlik

Yenilgilerde bir şey daha tekrar tekrar karşıma çıktı. Vezir, oyun içinde bir konumu ikinci kez gördüğünde onu beraberlik sayıyordu. Kural aslında üç kez der. Bu kestirme yol çoğu zaman işe yarıyor, ama bazı oyunlarda Vezir onlarca hamle boyunca konumu olduğundan daha eşit gördü. Paşa, kimsenin istemediği bir beraberliğin hayalini kuruyordu.

Artık oyun geçmişindeki bir konum ancak üçüncü kez gelirse beraberlik sayılıyor. Maçta ne zarar ne de belirgin bir fayda çıktı; ortalama hafifçe artıda. Ama bu bir hata düzeltmesi: kural üç diyorsa Vezir de üç diyecek.

## Mesai saatleri

Bir de bir kural ekledim. Vezir artık botlarla bir günde en fazla 100 oyun oynuyor. Sayı dolunca gelen bot davetlerine kibarca “sonra gel” diyor ve kendisi de davet göndermeyi bırakıyor. Kapaktaki kapıda asılı duran levha bu: “Yarın gel.”

İnsanlara sınır yok. Bir insan Vezir'e meydan okumak isterse divanın kapısı her zaman açık.

## Kalan ders

Yenilgilerden çıkan üçüncü şey orta oyunda yavaş bir kayma. Tek bir büyük hata yok; küçük, sessiz tavizler birikiyor. Açılış kitabı ise temiz çıktı: Vezir kitaptan çıktığında genelde iyi durumda. Sorun kitaptan sonra başlıyor.

## Sırada

Yeni süre planı ve tekrar kuralı artık botta. Sırada orta oyun var: aramayı keskinleştirecek fikirlerden ilki maçtan geçti ve o da botta; kalanlar sırada. Divana mı girecekler, mezarlığa mı gidecekler, göreceğiz.

Bir de merdivenin kaç basamak olduğunu merak ediyorum. Elimdeki her şeyi bir araya koyup Vezir'in gerçek gücünü ölçen uzun bir test hazırlıyorum. Sonucu bir sonraki sayfada.

>> Kapıdaki levhada “yarın gel” yazıyor. Ben de yarın geleceğim. Merdivenin devamı var.

Vezir'in kaynak kodu GitHub'da: [github.com/Yagiz-Tyl/vezir](https://github.com/Yagiz-Tyl/vezir)

---

## Notlar

1. **Çok güçlü bir motor:** Leela Chess Zero. Kendi kendine oynayarak öğrenen bir motor; eğitim verisini herkesin kullanabileceği bir lisansla paylaşıyor. Vezir'in ağı bu konumlardan ders aldı ama Vezir'in kodu ve ağı tamamen kendi.
2. **Ortadaki katman:** Sinir ağının giriş (tahta) ile çıkış (puan) arasındaki katmanı. Teknik adı “gizli katman”. Nöron sayısı arttıkça ağ daha çok ayrıntıyı aklında tutabilir ama daha yavaş hesaplanır.
3. **Tarayıcı teknolojisi:** WebAssembly. Tarayıcıların içinde hızlı çalışan bir program biçimi. Her bilgisayarda aynı çalışır, ama işlemcinin bazı özel komutlarını kullanamaz.
4. **Pas geçme:** Satranç motorlarındaki “null move” hilesi. Motor, “sırayı rakibe bıraksam bile hâlâ çok iyi durumdaysam bu dalı derin düşünmeye gerek yok” diye düşünür. Satrançta pas yoktur, ama düşünürken işe yarar.
5. **Oyun sonu tablosu:** Az taş kalmış bütün konumların kesin sonucunu içeren hazır bir liste. Tahtada yedi ya da daha az taş kalınca Vezir buna bakar ve konumun kazanç mı, beraberlik mi, kayıp mı olduğunu düşünmeden bilir.
