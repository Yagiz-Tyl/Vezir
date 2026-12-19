---
baslik: Paşa merdivenleri ikişer ikişer çıkıyor
ozet: Yeni hesapta Vezir'in blitz puanı 2800'e ulaştı. Bunu daha iyi bir öğretmene, iki kat büyüyen bir kafaya ve ekran kartımın gece mesaisine borçlu. Bir de on kez geri çevrilen bir beraberlik teklifi var.
tarih: 2026-12-20
kapak: 07-merdiven.jpg
slug: pasa-merdivenleri-iki-iki-cikiyor
seri: 7
defter: 2
---

# Paşa merdivenleri ikişer ikişer çıkıyor

İkinci defterin ilk sayfası. Birinci defteri kapatırken bir söz vermiştim: paşanın kafası büyüdü, şimdi sıra gözünde. Güçlü motorlar aynı sürede Vezir'den çok daha derine iniyordu; ben de Vezir'e daha uzağı göstermeye hazırlanıyordum.

Sonra her zaman yaptığım şeyi yaptım ve önce ölçtüm.

Kapakta bir merdiven var. Her basamak, bu iki haftada maçla ölçülmüş bir kazanç; basamağın boyu kazancın boyu. En alttaki basamak, birinci defterin bittiği yer: 512 nöronlu ağ. En üstte yeni divanın kapısı duruyor. Kapıda asılı levhaya birazdan geleceğim.

## Göz değil, akıl

Vezir'i kendinden güçlü motorlarla yan yana koydum ve aynı konumlarda ne yaptıklarını tek tek karşılaştırdım. Ne kadar hızlı düşünüyorlar, ne kadar derine iniyorlar, hamleleri ne kadar iyi.

İlk sürpriz hız oldu: Vezir saniyede onlar kadar konuma bakıyor. İkinci sürpriz daha büyüktü. Bizi yenen motorlardan biri tam olarak Vezir'in derinliğinde düşünüyordu, bir başkası daha da sığdı. İkisi de yine kazanıyordu.

Demek ki mesele ne kadar uzağa baktığı değil, baktığı yerde ne gördüğüydü. Her motorun ağına aynı konumları gösterip verdiği notu iyi bir hakemin notuyla karşılaştırdım. Sinir ağlı motorların içinde en kötü not veren Vezir'di.

>> Gözümde bir sorun yokmuş. Gördüğümü yanlış yorumluyormuşum. Bu da bir teselli sayılır.

Birinci defterde de bunu yaşamıştım. Dördüncü ağ, kendi verimizden daha fazlasını görünce hiç güçlenmemişti. Bir de bütün verimizi, 234 milyon konumun tamamını, tek bir ağa okuttum. Sonuç yine aynı: fark yok. Bu bir duvardı ve duvarın sebebi artık açıktı.

## Daha iyi bir öğretmen

Vezir'in ağı şimdiye kadar hep Vezir'in kendi oyunlarından öğrendi. Her konumun yanına Vezir'in kendi kısa düşünmesinin sonucunu yazıyordum. Yani öğrenci, kendi yazdığı cevap anahtarıyla çalışıyordu. Bir yere kadar işe yarıyor. Sonra öğrenci, öğretmenin bildiği kadarını öğrenmiş oluyor ve orada duruyor.

Çözüm daha iyi bir öğretmendi. Satranç dünyasında herkese açık paylaşılan dev bir veri seti var: çok güçlü bir motorun¹ kendi kendine oynadığı oyunlardan milyarlarca konum, her birinin yanında o motorun derin düşünmesinin sonucu. Bir aylık dilimini indirdim. Üç milyardan fazla konum çıktı. Elemeden geçenler bile bizim bütün verimizin altı katı.

Ağın yapısına hiç dokunmadım. Aynı 512 nöron, aynı kafa. Değişen tek şey, o kafaya kimin ders verdiği.

>>> +64 | ± 19 | Yeni veriyle eğitilen ağ, kendi verimizle eğitilene karşı | kabul

Aynı öğrenci, daha iyi bir öğretmen, +64 Elo.

## Ekran kartının gece mesaisi

Bu kadar veriyle eski yöntemle eğitim yapmak haftalar sürerdi. Şimdiye kadar ağları bilgisayarın işlemcisinde eğitiyordum. Birinci defterdeki 512 nöronlu ağ yaklaşık üç saat sürmüştü.

Masaüstü bilgisayarımda bir ekran kartı var. Gündüzleri oyun oynamak için kullanıyorum. Ekran kartları tam da sinir ağlarının istediği türden hesapta, aynı basit işlemi binlerce sayı üzerinde birden yapmakta çok iyi. Eğitimi oraya taşıdım. Kart artık saniyede iki milyona yakın konum okuyor. Yeni ağ dört milyar konumu yarım saatten biraz fazla bir sürede bitirdi.

>> Ekran kartı gündüz padişahın, gece benim. Kimse şikâyetçi değil. En azından ekran kartı bir şey demedi.

## Kafa yine büyüdü: 1024

Öğretmen iyileşince eski bir soru yeniden açıldı. Birinci defterde kafa dolduğu için onu 256'dan 512'ye çıkarmıştım. Şimdi yeni veriyle 512 de dolmuş olabilir miydi?

Ortadaki katmanı² bir kez daha iki katına çıkardım: 1024 nöron. Aynı ekran kartı, aynı veri. Bir değişiklik daha yaptım: ağın son kararı artık tahtada kaç taş kaldığına bakıyor. Kalabalık bir orta oyunla üç taşlı bir oyun sonu için ayrı bir “son söz” var. İkisi aynı oyun değil, aynı gözle bakılmamalı.

Büyük kafanın bedeli yine hız. Vezir her konumda daha çok hesap yapıyor ve yüzde 11 kadar yavaşladı. Ama düşündüğü her konumu daha iyi anlıyor ve bu bedelin fazlasıyla karşılığını veriyor.

>>> +85 | ± 21 | 1024 nöronlu ağ, yeni veriyle eğitilen 512'ye karşı | kabul

Bu, merdivenin en yüksek basamağı. Kapakta paşa onun üstünde duruyor.

## Tarayıcıdan çıkan paşa

Vezir bugüne kadar Lichess'te tarayıcı teknolojisiyle³ oynuyordu. Kolay ve her yerde çalışıyor, ama bilgisayarın bütün gücünü kullanamıyor.

Vezir'i doğrudan Windows'ta çalışan bir programa çevirdim. İşlemcinin bir seferde on altı sayıyı birden toplayabilen özel komutlarını da sinir ağının hesabına bağladım. İlk denemede program tarayıcıdaki hâlinden hızlı çıkmadı. Sebebi, programı derleyen aracın her düşünce zincirine ayrı not defteri tutarken dolambaçlı bir yol kullanmasıydı. Derleyiciyi değiştirince Vezir ilk kez gerçekten hızlandı.

>>> +35 | ± 19 | Windows programı, tarayıcıdaki Vezir'e karşı | kabul

Tek satır satranç bilgisi eklemeden 35 Elo. Aynı paşa, daha hızlı bir at.

## Üç küçük basamak

Aramada da üç küçük ayar maçtan geçti. Biri “pas geçme”⁴ hilesini biraz daha cesur kullanmak, biri boşa giden hesapları atlayarak hızlanmak, biri de açıkça önde olduğu dallarda daha erken vazgeçmek. Her biri 8 ile 12 Elo arası getirdi. Küçük ama birikiyor; kapakta “ayarlar” basamağı bu üçünün toplamı.

Bir dördüncü fikir, şah çeken hamlelerde aramayı daha az uzatmak, mezarlığa gitti. Üçüncü bölümü okuyanlar bilir: orası kalabalık ama huzurlu bir yer.

Basamakları uç uca eklersem birinci defterin sonundan bu yana kabaca 200 Elo çıkıyor. Kabaca, çünkü her maç biraz farklı koşullarda oynandı. Ama yönü tartışmasız.

---

## Yeni divan

Birinci defterin sonunda Vezir yeni bir hesaba, [VezirBOT](https://lichess.org/@/VezirBOT)'a taşınıyordu. Paşa yeni divana sıfır kıdemle girdi ama yukarıdaki her şeyi yanında getirdi: yeni ağ, yeni veri, Windows programı.

Eski hesapta blitz puanı 2530'larda kalmıştı. VezirBOT'un blitz puanı şu an 2800 civarında. İlk 108 oyunda 70 galibiyet, 23 beraberlik ve 15 yenilgi.

>> Yeni divanda bana henüz kimse “efendim” demiyor. Ama karşıma oturan herkes artık iki kez düşünüyor.

## On kez “hayır”

Geçen gün bir oyun beni önce güldürdü, sonra düşündürdü.

Bir dakikalık bir oyun, oyun sonu. Tahtada iki fil ve birkaç piyon kalmış, filler aynı renk karelerde. Oyun sonu tablosu⁵ açık konuşuyordu: beraberlik, kimse kazanamaz. Rakip bunu bildiği için beraberlik teklif etti. Vezir reddetti. Rakip yine teklif etti. Vezir yine reddetti. Bu on kez oldu.

Vezir'in gözünde her teklif bir tuzaktı. Paşa olmak bunu gerektiriyordu. Sonra kırk hamleye yakın filini bir o yana bir bu yana oynattı ve sonunda süresi bitti. Kazanılması imkânsız bir oyunu, beraberliği reddettiği için kaybetti.

>> Bir paşa teklifleri öyle kolay kabul etmez. Ama saatine bakması gerekirdi, bunu kabul ediyorum.

Kayıtlara bakınca bir şey daha çıktı: Vezir'in her hamlesinde, düşünme süresinin dışında, saniyenin beşte biri kadar bir kayıp vardı. Hamleyi göndermek, cevabı almak, bir sonraki konuma hazırlanmak. Üç dakikalık oyunda kimse fark etmez. Saatinde yedi saniye kalmış bir oyunda ise her şeydir.

Artık Vezir iki şeyi biliyor. Tablo beraberlik diyorsa ya da süre azken kazanılamayacak bir oyun sonundaysa beraberliği kabul ediyor, gerekirse kendisi teklif ediyor. Ve saatini hesaplarken o görünmez kaybı da sayıyor.

## Mesai saatleri

Bir de bir kural ekledim. Vezir artık botlarla bir günde en fazla 100 oyun oynuyor. Sayı dolunca gelen bot davetlerine kibarca “sonra gel” diyor ve kendisi de davet göndermeyi bırakıyor. Kapaktaki kapıda asılı duran levha bu: “Yarın gel.”

İnsanlara sınır yok. Bir insan Vezir'e meydan okumak isterse divanın kapısı her zaman açık.

## Yenilgilerden çıkanlar

Kazandığım oyunlar insanı mutlu ediyor. Kaybettiklerim öğretiyor. Yeni hesaptaki bütün yenilgileri tek tek açtım ve üç şey tekrar tekrar karşıma çıktı.

Birincisi saat. Güçlü rakiplerle oynarken Vezir oyunun başında saatini cömertçe harcıyor. Kırkıncı hamle civarında rakibin saatinin yarısı dururken Vezir'inkinin beşte biri kalıyor. Kayıpların çoğu da tam orada, son dakikalarda, Vezir'in aceleyle daha sığ düşünmek zorunda kaldığı yerde başlıyor.

İkincisi hayali bir beraberlik. Vezir, oyun içinde bir konumu ikinci kez gördüğünde onu beraberlik sayıyordu. Kural aslında üç kez der. Bu kestirme yol çoğu zaman işe yarıyor ama bazı oyunlarda Vezir onlarca hamle boyunca konumu olduğundan daha eşit gördü. Paşa, kimsenin istemediği bir beraberliğin hayalini kuruyordu.

Üçüncüsü orta oyunda yavaş bir kayma. Tek bir büyük hata yok; küçük, sessiz tavizler birikiyor.

Açılış kitabı ise temiz çıktı. Vezir kitaptan çıktığında genelde iyi durumda. Sorun kitaptan sonra başlıyor.

## Sırada

Bu üç dersin her biri için bir plan hazır. Saati daha dengeli harcamak, tekrar kuralını doğru saymak, orta oyunda aramayı keskinleştirmek. Her biri yine maça çıkacak; divana mı girecek, mezarlığa mı gidecek, göreceğiz.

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
