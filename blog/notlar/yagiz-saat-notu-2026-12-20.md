# Yağız'ın notu: süreden kayıp ve süre tasarrufu (20 Ara 2026)

Yazıya kendi cümleleri ve yorumlarıyla katılacak. Yağız: "şimdiden başlama". Testler bitince devamı (test, sonuç, ne yaptık) eklenecek.

## Notun kendisi (olduğu gibi)

> Botun geçmiş maçlarıno kontrol ederken nir şeye rastladım. Süre yüzünden kaybedilmiş bir maç, hem de önde olduğumuz halde. Tabi yüzlerce maç arasından bir maçı süreden kaybetmiş ne olmuş ki diyebilirsiniz ama bu kritik bir hataydı. Çünkü botu tasarlarken botun kalan süreye göre hamle yapmak üzerine tasarlamıştım yani ne kadar süresi varsa kalan tahmini pozisyonu değerlendirip süresini ona göre harcıyordu teknik olarak süreden kaybetmesi imkansızdı, ya da ben öyle sanıyordum. Bunun olması için tek bir hipotezim vardı ama öyle olduğunu da düşünmüyordum. 1024 lük NNUE ağına geçiş. Testlerden gördüğüm üzere bu ağa geçmek bana ciddi bir elo kazandırmış fakat süreden %22 yavaşlamama neden olmuştu. Fakat dediğim gibi bot daha önce yaptığım tıklama hatası hariç süreden kaybetmemişti. Motorumuza daha önceden süresini verimli kullanmayı öğretip ciddi bir elo kazandırdığımızı hatırlıyorsunuzdur hatırlamıyorsanız (nerede olduğunu yaz hatırlamıyorum örn: blog 1 şu sekme gibi). Ama şimdi de motorumuza süreden tasarruf etmeyi öğretmem gerekiyordu çünkü rakiplerimize kıyasla motorumuz erken oyunda süresini rakiplerine göre çok daha fazla harcayıp ileri oyunda az süresi kaldığı için derinlik kaybediyordu ve yenilgilerimizin çoğu bu geç oyundaki derinlik kayıplarımızdan geliyordu…

## Yazarken

- "Daha önce süresini verimli kullanmayı öğrettik" yeri: **Bölüm V, "Satranç bilgisi eklemeden +159 Elo"**, özellikle "Kum saatinde iki çizgi" ve "Maç" kısımları (EN: Part V, "Two lines on the hourglass"). "Tıklama hatası": **Bölüm IV, "Bot bir fare tıklamasıyla dondu"**.
- Devamına: saat sorunu testleri ve sonuçları (koordinatörün aktardığı: yeni süre planı +11,4, artışsız koruma +44,8; yazmadan önce sonuç dosyalarından doğrula), ne değişti.
- Dikkat: Bölüm VII taslağında (PR #9) zaten "On kez hayır" (tablo beraberliğinde süreden kayıp, 1+0) ve "Yenilgilerden çıkanlar"daki saat dersi var. Notla birleştir, tekrar olmasın. O oyun ölçüme göre tablo beraberlikti; Yağız "önde olduğumuz halde" diyor: hangi oyun olduğunu kayıtlardan kontrol et (başka bir oyun olabilir).
- %22 yavaşlama Windows bot exe'sindeki clang ölçümü; maç içinde ölçülen yavaşlama %11. İkisini doğru yerde kullan.
- Claude'un adı geçmez.
