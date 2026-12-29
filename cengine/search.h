// Arama: src/engine/search.ts'nin karşılığı (PVS, aspirasyon, TT, boş hamle, LMR/LMP, SEE, geçmiş tabloları).
#define INF 32000
#define MATE 30000
#define MAX_PLY 96
#ifndef TT_BITS
#define TT_BITS 21
#endif
#define TT_SIZE (1u << TT_BITS)
#define NO_EVAL (-32768)
enum { EXACT = 0, LOWER = 1, UPPER = 2 };
static const int SEE_VAL[7] = {0, 100, 320, 330, 500, 900, 20000};
// Deney anahtarları (gece testi adayları -D ile derlenir)
// SINGULAR: tablo hamlesi rakipsizse (hamle dışarıda bırakılınca puan ttScore − derinlik'in altında kalıyorsa) uzatılır; fark
// SE_DBL'yi aşarsa iki kat. Rakipsiz değilse: doğrulama beta'yı geçerse kesilir, ttScore >= beta ise hamle kısaltılır.
// Doğrulama aramasında budama (razoring, RFP, NMP) kapalıdır; eski sürümde açıktı ve "rakipsiz" durumlar kaçıyordu.
#ifndef SINGULAR
#define SINGULAR 1
#endif
#ifndef SE_D
#define SE_D 8
#endif
#ifndef SE_DBL
#define SE_DBL 30
#endif
// CORR_ORTAK: düzeltme tabloları iş parçacıkları arasında ortak (yarışlar zararsız: TT gibi eşzamansız okunur/yazılır)
#ifndef CORR_ORTAK
#define CORR_ORTAK 1
#endif
// OYLAMA: çok iş parçacıklı aramada hamleyi bütün iş parçacıkları derinlik ve puan ağırlığıyla seçer (kapalıyken yalnız ana)
#ifndef OYLAMA
#define OYLAMA 1
#endif
#ifndef HISTPRUNE
#define HISTPRUNE 0
#endif
// Tam SEE budaması (VARSAYILAN AÇIK, 10 Ara 2026: gece testi main + net 3'e karşı 4000 oyun +8,9 ± 7,5 Elo, kabul edildi):
// sığ derinlikte SEE eşiğin altındaki sessiz/alma hamleleri atlanır, eski "piyonun vurduğu kareye taş" ve
// "kötü alma" sezgilerinin yerine geçer. Eski davranış: SEE_PRUNE=0.
#ifndef SEE_PRUNE
#define SEE_PRUNE 1
#endif
#ifndef SEE_Q
#define SEE_Q 60
#endif
#ifndef SEE_C
#define SEE_C 25
#endif
// İleri futility derinliği ve payı (varsayılan eski değerler: derinlik ≤ 4, pay 90 + 90·derinlik)
#ifndef FUT_DEPTH
#define FUT_DEPTH 4
#endif
#ifndef FUT_BASE
#define FUT_BASE 90
#endif
#ifndef FUT_MUL
#define FUT_MUL 90
#endif
#ifndef RFP_MARGIN
#define RFP_MARGIN 80
#endif
#ifndef RFP_MARGIN_IMP
#define RFP_MARGIN_IMP 60
#endif
// Düğüm paylı süre yönetimi (ADAY, varsayılan KAPALI): yumuşak sınır, en iyi kök hamlenin aldığı düğüm payına ve
// en iyi hamlenin kaç derinliktir değişmediğine göre ölçeklenir (en iyi hamle belirginse erken, kararsızsa geç durulur).
#ifndef TMNODES
#define TMNODES 0
#endif
// 19 Ara adayları (kaybettiğimiz botlardan). Hepsi varsayılan KAPALI.
// REP3: oyun geçmişindeki (kökten önceki ya da kökteki) konum ancak ÜÇÜNCÜ kez gelirse beraberlik; arama içindeki
//   tekrar hemen. Eskisi: tek tekrar = beraberlik → iki tarafın taş gezdirdiği konumlarda sahte 0 (A1wUM2G5, Bsn0X0rZ, XTwoGAfh).
#ifndef REP3
#define REP3 1
#endif
// TM2: yumuşak sınır her iterasyon sonunda 5 çarpanla ölçeklenir (en iyi hamlenin düğüm payı, en iyi hamle kaç derinliktir
//   aynı, puan kaç derinliktir oynamıyor, önceki hamleye göre puan düşüşü, bu derinlikte en iyi hamle kaç kez değişti).
//   Taban plan (uci.c / bot) hamle sayısıyla büyüyen pay kullanır. TMNODES'un yerine geçer.
#ifndef TM2
#define TM2 1
#endif
// QSPLUS: quiescence'ta TT hamlesi önce, en çok QS_MC hamle (şah yokken), fail-high ortalaması ((puan+beta)/2),
//   kazançsız almalarda futility (duruş + QS_FUT <= alfa ve SEE <= 0 ise atla).
#ifndef QSPLUS
#define QSPLUS 0
#endif
#ifndef QS_MC
#define QS_MC 3
#endif
#ifndef QS_FUT
#define QS_FUT 150
#endif
// LMRDS: azaltılmış arama alfayı geçince tam derinlik yerine "daha derin / daha sığ" yeniden arama
#ifndef LMRDS
#define LMRDS 0
#endif
// 3. paket (19 Ara). CONTSUM: devam geçmişi 1, 2 ve 4 yarım hamle önceki hamleye göre (aynı tablo); üçü birlikte
//   sıralamada ve LMR'de toplanır, güncellemede her biri TOPLAMA göre doyar (IronRook ContHistSum +14,6).
#ifndef CONTSUM
#define CONTSUM 0
#endif
// HISTLIN: geçmiş bonusu doğrusal (17·derinlik, en çok 225) — eskisi derinlik² (en çok 400): sığda çok küçük, derinde çok büyük.
#ifndef HISTLIN
#define HISTLIN 0
#endif
// THREATHIST: sessiz hamle geçmişi hamlenin çıkış ve varış karesinin rakip saldırısı altında olup olmadığına göre 4'e bölünür.
#ifndef THREATHIST
#define THREATHIST 1
#endif
// SURE_SERT (SPRT KABUL +7,3 ± 5,6, 3740 oyun, 8+0,08, 27 Ara 2026): süre çarpanının tavanı 2,5 yerine SERT_UST/100; sert sınır uci.c'de yumuşağın 3 yerine en çok
//   SERT_KAT/10 katı olur ama 3 katı aşan bölüm kalan saatin %SERT_SAAT'ini geçemez (artışsız oyunda sert sınır eskisi gibi).
//   Yumuşak pay SERT_PAY/100 ile çarpılır: zor hamleye giden süre kolay hamlelerden alınır, toplam harcama aynı kalır.
#ifndef SURE_SERT
#define SURE_SERT 1
#endif
#ifndef SERT_UST
#define SERT_UST 400
#endif
#ifndef SERT_KAT
#define SERT_KAT 60
#endif
#ifndef SERT_SAAT
#define SERT_SAAT 25
#endif
#ifndef SERT_PAY
#define SERT_PAY 90
#endif
// SURE_KARAR (aday, kapalı): puan eşikleri bizim ölçeğe çevrilir. TM2'nin sayıları Reckless'in iç biriminde yazılmıştı; orada
//   1 bizim santipiyon ≈ 2 birim (kaba tahmin), yani puan düşüşüne yarı yarıya az, küçük oynamaya fazla hoşgörülüydük.
#ifndef SURE_KARAR
#define SURE_KARAR 0
#endif
#ifndef KARAR_EGIM // puan düşüşünün eğimi (binde / santipiyon)
#define KARAR_EGIM (SURE_KARAR ? 100 : 48)
#endif
#ifndef KARAR_ESIK // puan bu kadar oynamadıysa kararlı sayılır
#define KARAR_ESIK (SURE_KARAR ? 6 : 12)
#endif
#define TM_UST (SURE_SERT ? SERT_UST / 100.0 : 2.5)
#define ROOTNODES (TMNODES || TM2)
#if THREATHIST
#define HIST_N (2 * 4 * 64 * 64)
#else
#define HIST_N (2 * 64 * 64)
#endif
// Ters futility: pay 80/60 SPRT KABUL (+11,9 ± 7,8, 16 Ara; eski 110/85). Derinlik 8 + pay 90/70 karar yok (+6,4).
#ifndef RFP_DEPTH
#define RFP_DEPTH 6
#endif
// 14 Ara adayları. NMP_BIG SPRT KABUL (+7,6 ± 5,7, 15 Ara) → varsayılan AÇIK; RFP_WIDE karar yok, CHK_EXT_D=6 RED → kapalı.
// RFP_WIDE: ters futility derinlik <= RFP_WIDE_D, pay RFP_WIDE_M·(derinlik − iyileşme), dönüş (eval + beta) / 2
#ifndef RFP_WIDE
#define RFP_WIDE 0
#endif
#ifndef RFP_WIDE_D
#define RFP_WIDE_D 10
#endif
#ifndef RFP_WIDE_M
#define RFP_WIDE_M 85
#endif
// NMP_BIG: boş hamle çocuğu derinlik − (4 + derinlik/5 + min(3, (eval − beta)/175)) ile aranır (şimdi R 2..6 + 1)
#ifndef NMP_BIG
#define NMP_BIG 1
#endif
// CHK_EXT_D: şah uzatması yalnız kalan derinlik <= CHK_EXT_D iken (varsayılan: her zaman)
#ifndef CHK_EXT_D
#define CHK_EXT_D 1000
#endif
#ifndef LMR_HIST_DIV
#define LMR_HIST_DIV 4698
#endif

// 24 Ara paketi. KOK dışındakiler birlikte SPRT KABUL (+122,3 ± 18,7, 414 oyun, 8+0,08) ve
//   varsayılan AÇIK; tek tek ölçülmediler. KOK onun üstüne KABUL (+29,7 ± 13,0, 692 oyun, 8+0,08). Hepsi 0 iken arama önceki sürümle düğüm düğüm aynıdır.
// TT_KORU: alfayı geçemeyen düğümde "en iyi" hamle gürültüdür; tabloya yazılmaz, aynı konumun eski hamlesi korunur.
//   Tablo hamlesi yoksa derinlik kısaltması (IIR) yalnız kesme beklenen ya da PV düğümünde yapılır.
#ifndef TT_KORU
#define TT_KORU 1
#endif
// TT_KUME: tablo 4'lü kümelere bölünür (bir önbellek satırı); sığ ve eski kayıt önce değişir, derin kayıt korunur
#ifndef TT_KUME
#define TT_KUME 1
#endif
// TT_PV: konum daha önce PV'de arandıysa tabloda işaretlenir (LMR2, BUDA2 ve SE2 daha az budar)
#ifndef TT_PV
#define TT_PV (LMR2 || BUDA2 || SE2 || KES2)
#endif
// LMR2: azaltma 1/1024 yarım hamle hassasiyetinde; kesme düğümü, tablo hamlesi türü, PV izi, çocukların kesme sayısı,
//   düzeltme büyüklüğü ve geçmiş birlikte; almalar ve şah çeken hamleler de (daha az) azaltılır; sonuca göre derin/sığ yeniden arama
#ifndef LMR2
#define LMR2 1
#endif
// BUDA2: sığ budama kalan derinlik yerine azaltılmış derinliğe göre; hamle sayısı sınırı her derinlikte, geçmiş ve SEE
//   eşiği birlikte, kazançsız almalarda futility, PV düğümlerinde de
#ifndef BUDA2
#define BUDA2 1
#endif
// KES2: düğüm başı budamalar: ters futility orta dönüş, boş hamle yalnız kesme düğümünde + derinde doğrulama,
//   razoring her derinlikte, tablo puanıyla düzeltilmiş durağan değer
#ifndef KES2
#define KES2 1
#endif
// PROBCUT: beta + pay üstüne çıkan iyi alma sığ aramada da tutuyorsa düğüm kesilir
#ifndef PROBCUT
#define PROBCUT 1
#endif
// GERIBAK (hindsight): ebeveyn çok azaltılmışsa ve durum kötüleşmediyse derinlik geri verilir; iki taraf da iyiyse kısaltılır
#ifndef GERIBAK
#define GERIBAK 1
#endif
// GEC2: geçmiş paketi: doğrusal bonus, 2 ve 4 yarım hamle önceki devam geçmişi, piyon geçmişi, alttan kalan düğümde önceki
//   hamleye bonus, durağan değer farkıyla sıralama
#ifndef GEC2
#define GEC2 1
#endif
// SE2: tek iyi hamlede üç kat uzatma, PV'de daha büyük payla iki kat, kesme düğümünde kısaltma
#ifndef SE2
#define SE2 1
#endif
// SAHSIZ: şahta otomatik derinlik artışı yok (şahta sakin aramaya düşülmez)
#ifndef SAHSIZ
#define SAHSIZ 1
#endif
// QS2: sakin aramada her sonuç tabloya yazılır (beta kesmeleri dahil, hamlesiyle), tablo hamlesi önce, alma geçmişiyle
//   sıralama, kazançsız almada futility, üçüncü hamleden sonra dur, şahtan kaçışta mat değilse tek sessiz hamle
// HIZ2: tablo hamlesi hamle üretiminden önce denenir (keserse üretim ve puanlama hiç yapılmaz); almaların değişim
//   denetimi (SEE) puanlarken değil, sırası gelince
#ifndef HIZ2
#define HIZ2 1
#endif
// KOK: süre bitince yarım kalan derinlikte bulunan daha iyi kök hamlesi atılmaz; pencere daha dar başlar, üstten
//   taşınca derinlik geçici olarak azalır (süre o sırada dolarsa taşan hamle oynanır); geçmiş tabloları hamleden hamleye 1/4 yerine 3/4 taşınır
#ifndef KOK
#define KOK 1
#endif
#ifndef KOK_PEN
#define KOK_PEN 14
#endif
#ifndef QS2
#define QS2 1
#endif
// 25 Ara: SIRA2, ALMA2, LMR3, KUCUK3, SPSA sayıları ve CORR_ORTAK + NMPTEK SPRT ile geçti, AÇIK. TTGEC, TEKRAR, OLCEK, CORR2, QSTEH kapalı.
// SIRA2: sessiz hamle sırası: öldürücü/karşı hamle sabit önceliği yerine geçmiş toplamına ek puan; ucuz taşın vurduğu taşı
//   kurtarma, vurulan kareye gitmeme, şah çeken ve taş tehdit eden güvenli kare, şah önü piyonunu oynatmama
#ifndef SIRA2
#define SIRA2 1
#endif
// ALMA2: "iyi alma" eşiği alınan taşa ve alma geçmişine göre kayar (piyon almada sıkı, büyük taşta gevşek)
#ifndef ALMA2
#define ALMA2 1
#endif
// TTGEC: tablo kesmesinde tablo hamlesinin geçmişi güçlenir; kesme yalnız düğüm türü uyuyorsa ya da derindeyse, 50 hamleye yakınken yok
#ifndef TTGEC
#define TTGEC 0
#endif
// TEKRAR: sıradaki tek hamleyle eski bir konuma dönülebiliyorsa beraberlik eldedir: alfa en az beraberlik
#ifndef TEKRAR
#define TEKRAR 0
#endif
// OLCEK: ağın değeri tahtadaki malzemeyle ve 50 hamle sayacıyla ölçeklenir (kazanan taraf taş değişmeyi azaltır, sayacı sıfırlar)
#ifndef OLCEK
#define OLCEK 0
#endif
// CORR3: tabloların hedefi arama puanı − ham ağ değeri; arama puanı düzeltmeyi zaten içerir. Okurken dört tablo toplam
// (C4_PIYON + 2 C4_TAS + C4_CONT) / 1024 = 1,9 ağırlıkla toplandığı için eski düzeltme her turda büyüyüp tavana dayanıyordu
// (27 Ara: ölü beraberlikte sabit ±47). 1: eski düzeltme bu toplama bölünür (kazanç 1). 2: ayrıca %80'i tutulur, sönümlenir
// (29 Ara KABUL: gerilemiyor, +12,8 ± 14,8).
#ifndef CORR3
#define CORR3 2
#endif
// CORR2: düzeltme tablolarına 4 yarım hamle önceki hamleyle eşleşme eklenir; piyon düzeltmesi vezirli/vezirsiz ayrılır
#ifndef CORR2
#define CORR2 0
#endif
// LMR3: PV'de alfa yükseldikten sonra, tablo puanı alfanın altındayken ve durağan değer alfanın altındayken daha çok azaltma;
//   azaltılmış arama alfayı geçerse devam geçmişine bonus
#ifndef LMR3
#define LMR3 1
#endif
// KUCUK3: boş hamle az farkla tutmazsa derinlik bir azalır; durağan değer beta üstündeyse "iyileşiyor" sayılır;
//   durağan değer sonucu öngörmediyse geçmiş bir derinlik fazla öğrenir
#ifndef KUCUK3
#define KUCUK3 1
#endif
// QSTEH: sakin aramada şahtan kaçışlar bu düğümün tehdit haritasıyla sıralanır (kapalıyken başka düğümden kalan harita)
#ifndef QSTEH
#define QSTEH 0
#endif
// NMPTEK: tek numaralı iş parçacıkları boş hamlede bir derinlik az azaltır (yalnız çok iş parçacığında)
#ifndef NMPTEK
#define NMPTEK 1
#endif
// 26 Ara gecesi adayları (hepsi varsayılan KAPALI; hepsi 0 iken düğüm sayısı aynı). Fikirlerin kaynağı güçlü motorların ölçülmüş
//   değişiklikleri, kod kendi yazımımız. Alt anahtarlar (ör. LMR4_ILK) tek parçayı çıkarıp denemek için.
// YUMUSAK: beta'yı aşan puan derinliğe göre beta'ya doğru karıştırılır (sığ sonuç daha çok); çoklu kesmede de
#ifndef YUMUSAK
#define YUMUSAK 0
#endif
// IYI2: "iyileşiyor" bayrağı yerine iyileşme miktarı (cp): iki önceki değer yoksa dört önceki; azaltma, hamle sayısı sınırı,
//   ters futility ve boş hamle bununla kademeli ayarlanır
#ifndef IYI2
#define IYI2 0
#endif
// PC2: ProbCut yalnız kesme düğümünde ve tablo puanı (yoksa durağan değer) destekliyorsa; ön arama payı büyükse daha sığ ama daha
//   yüksek eşikle; ayrıca küçük ProbCut: tabloda beta'nın çok üstünde yeterince derin alt sınır varsa hemen dönülür
#ifndef PC2
#define PC2 0
#endif
#ifndef PC2_KUCUK
#define PC2_KUCUK PC2
#endif
#ifndef PC2_KPAY
#define PC2_KPAY 350
#endif
// LMR4: azaltmaya eklenenler: tablo hamlesi alternatiflerinden çok iyiyse, kökten beri geç sıradaki hamlelerle gelinmişse,
//   her hamlenin alttan kalması beklenen düğümde. LMR4_ILK: PV dışı düğümde ilk hamle de umut vermiyorsa bir-iki derinlik az aranır
#ifndef LMR4
#define LMR4 0
#endif
#ifndef LMR4_ILK
#define LMR4_ILK LMR4
#endif
// ONCEKI: alttan kalan düğümde önceki hamlenin ödülü ne kadar beklenmedik olduğuna göre ölçeklenir (alma da ödüllenir), yalnız kesme/PV
//   düğümünde; önceki hamle rakibin ilk denediği sessiz hamleyse ve çürütüldüyse devam geçmişi cezalanır
#ifndef ONCEKI
#define ONCEKI 0
#endif
// GEC3: altı yarım hamle önceki devam geçmişi, köke yakın katmanlar için ayrı geçmiş tablosu, PV'de alfayı yükselten en iyi hamleye
//   de geçmiş ödülü, sakin aramada kesen almaya küçük ödül
#ifndef GEC3
#define GEC3 0
#endif
#ifndef GEC3_ALTI
#define GEC3_ALTI GEC3
#endif
#ifndef GEC3_KOKE
#define GEC3_KOKE GEC3
#endif
#ifndef GEC3_PV
#define GEC3_PV GEC3
#endif
#ifndef GEC3_QS
#define GEC3_QS GEC3
#endif
// QS3: sakin aramada son iki hamlenin düzeltmesi, PV'de de tablo kesmesi, şah çeken alma sayı/futility sınırına takılmaz,
//   değişim (SEE) eşiği alfaya uzaklığa, alma geçmişine ve düzeltme büyüklüğüne göre
#ifndef QS3
#define QS3 0
#endif
// KOK2: istek penceresi puanların ortalamasına kurulur; arama kararlıysa daha dar, puan büyükse daha geniş; alttan/üstten taşınca
//   pencerenin öbür ucu da yaklaşır
#ifndef KOK2
#define KOK2 0
#endif
// KUCUK4: küçük parçalar: PV izi alttan kalan çocuğa taşınır; 50 hamle sınırına yakın tablo kesmesi yok; futility payı ve uzatma
//   eşiği düzeltme büyüklüğüne bakar; yeni PV'de çoklu uzatma zorlaşır; tekil aday düğümde boş hamle yok; çoklu kesme düzeltmeye öğretir
#ifndef KUCUK4
#define KUCUK4 0
#endif
#define YENI26 (YUMUSAK || IYI2 || PC2 || LMR4 || LMR4_ILK || ONCEKI || GEC3 || GEC3_ALTI || GEC3_KOKE || GEC3_PV || GEC3_QS || QS3 || KOK2 || KUCUK4)
#if YENI26 && !(LMR2 && LMR3 && BUDA2 && KES2 && GEC2 && SE2 && PROBCUT && QS2 && KOK && KUCUK3 && SIRA2 && HIZ2 && CORRHIST && THREATHIST && TT_PV)
#error "26 Ara adayları varsayılan aramanın (LMR2, KES2, GEC2, ...) üstüne yazıldı"
#endif
// ---- Çok iş parçacığı adayları (26 Ara gecesi). Hepsi varsayılan kapalı; Threads=1 iken aramayı değiştirmezler (PIYON_ORTAK ve
//      SMP_HATA'nın yeni oyun temizliği hariç: bunlar tek iş parçacığında da etkiler).
// CONT_ORTAK: hamle zinciri geçmişi (cont_t) bütün iş parçacıklarında ortak. Kökteki eskitme aramadan önce bir kez yapılır.
#ifndef CONT_ORTAK
#define CONT_ORTAK 0
#endif
// PIYON_ORTAK: piyon geçmişi ortak ve PIYON_BOY girişli (tek başına 1024)
#ifndef PIYON_ORTAK
#define PIYON_ORTAK 0
#endif
#ifndef PIYON_BOY
#define PIYON_BOY 8192
#endif
// ORTAK_SAYFA: ortak tablolar (düzeltme + yukarıdakiler) büyük sayfalı bellekte (yalnız uci.c). Aramayı değiştirmez, yalnız hız.
#ifndef ORTAK_SAYFA
#define ORTAK_SAYFA (CONT_ORTAK || PIYON_ORTAK)
#endif
// SURE_OY: her iş parçacığı kendi derinliği bitince süre kararını verir; SURE_OY_ESIK % kadarı "yeter" derse arama durur
#ifndef SURE_OY
#define SURE_OY 0
#endif
#ifndef SURE_OY_ESIK
#define SURE_OY_ESIK 65
#endif
// LMR_GURULTU: azaltmaya ±64/1024 yarım hamle gürültü (1: düğüm sayısından; 2: iş parçacığına göre sabit, ana iş parçacığında yok)
#ifndef LMR_GURULTU
#define LMR_GURULTU 0
#endif
// ARASONUC: PV düğümünde alfayı yükselten hamle, düğüm bitmeden alt sınır olarak tabloya yazılır (öbür iş parçacıkları görsün)
#ifndef ARASONUC
#define ARASONUC 0
#endif
// PENCERE_SMP: yardımcıların ilk aspirasyon penceresi (tid % 8) · PENCERE_SMP santipiyon daha geniş
#ifndef PENCERE_SMP
#define PENCERE_SMP 0
#endif
// SMP_HATA: düzeltmeler: yeni oyunda yardımcıların tabloları ve süre yönetiminin eski puanı da silinir; yarım kalan derinlikteki
//   kanıtlanmamış "mat oluyoruz" puanı sonuç sayılmaz (oylamayı bozuyordu); yarıda oynanan taşan hamlenin devam yolu eskisi olmaz; tablo kuşağı yardımcılar başlamadan artar
#ifndef SMP_HATA
#define SMP_HATA 0
#endif
// Aşağıdaki sayılar (B2_/K2_/L2_/… dahil) 2. SPSA turundan; hız işiyle birlikte SPRT KABUL +11,0 ± 7,3 (2250 oyun, 8+0,08, 26 Ara 2026)
#ifndef S2_KATIL
#define S2_KATIL 8861
#endif
#ifndef S2_KACIS
#define S2_KACIS 566   // tehdit puanlarının 1/1024 ölçeği
#endif
#ifndef L3_ALFA
#define L3_ALFA 1026
#endif
#ifndef L3_TTALT
#define L3_TTALT 585
#endif
#ifndef L3_FARK
#define L3_FARK 4
#endif
// 26 Ara: önceden koda gömülü ağırlıklar da ayarlanabilir (2. SPSA turu)
#ifndef S4_PIYON
#define S4_PIYON 45
#endif
#ifndef S4_C1
#define S4_C1 92
#endif
#ifndef S4_C2
#define S4_C2 55
#endif
#ifndef S4_C4
#define S4_C4 43
#endif
#ifndef S4_GIRIS
#define S4_GIRIS 6675
#endif
#ifndef S4_HUCUM
#define S4_HUCUM 2478
#endif
#ifndef S4_DUVAR
#define S4_DUVAR 5910
#endif
#ifndef S4_SAH
#define S4_SAH 15969
#endif
#ifndef G4_ANA
#define G4_ANA 59
#endif
#ifndef G4_C1
#define G4_C1 82
#endif
#ifndef G4_C2
#define G4_C2 30
#endif
#ifndef G4_C4
#define G4_C4 2
#endif
#ifndef G4_PIYON
#define G4_PIYON 31
#endif
#ifndef C4_PIYON
#define C4_PIYON 337
#endif
#ifndef C4_TAS
#define C4_TAS 595
#endif
#ifndef C4_CONT
#define C4_CONT 393
#endif
#ifndef C4_HIZ
#define C4_HIZ 22
#endif
#ifndef SE4_PAY
#define SE4_PAY 33
#endif
#ifndef SE4_IKI
#define SE4_IKI 5
#endif
#ifndef SE4_UC
#define SE4_UC 45
#endif
#ifndef SE4_D
#define SE4_D 5
#endif
#ifndef B4_GEC0
#define B4_GEC0 5
#endif
#ifndef B4_GEC1
#define B4_GEC1 67
#endif
#ifndef G4_CEZA
#define G4_CEZA 88
#endif
#ifndef L4_ARTI
#define L4_ARTI 92
#endif
#ifndef L4_EKSI
#define L4_EKSI 23
#endif
#ifndef A4_ESIK
#define A4_ESIK 106
#endif
#ifndef A4_KURBAN
#define A4_KURBAN 23
#endif
#ifndef K4_NMP_EK
#define K4_NMP_EK 153
#endif
// Adayların sayıları (L2 azaltma 1/1024 yarım hamle; diğerleri santipiyon ya da geçmiş birimi). AYAR=1 derlemesinde UCI seçeneği olur.
#ifndef Q2_FUT
#define Q2_FUT 139
#endif
#ifndef Q2_MC
#define Q2_MC 3
#endif
#ifndef Q2_SEE
#define Q2_SEE (-20)
#endif
#ifndef L2_TABAN
#define L2_TABAN 326
#endif
#ifndef L2_BOL
#define L2_BOL 602
#endif
#ifndef L2_IYI
#define L2_IYI 706
#endif
#ifndef L2_KESME
#define L2_KESME 1426
#endif
#ifndef L2_KESME_TT
#define L2_KESME_TT 591
#endif
#ifndef L2_TTALMA
#define L2_TTALMA 668
#endif
#ifndef L2_PV
#define L2_PV 836
#endif
#ifndef L2_IZ
#define L2_IZ 477
#endif
#ifndef L2_IZ_PUAN
#define L2_IZ_PUAN 709
#endif
#ifndef L2_IZ_DER
#define L2_IZ_DER 542
#endif
#ifndef L2_COCUK
#define L2_COCUK 953
#endif
#ifndef L2_SAH
#define L2_SAH 848
#endif
#ifndef L2_KATIL
#define L2_KATIL 1004
#endif
#ifndef L2_ALMA
#define L2_ALMA 899
#endif
#ifndef L2_DUZ
#define L2_DUZ 19
#endif
#ifndef L2_DERIN
#define L2_DERIN 38
#endif
#ifndef L2_SIG
#define L2_SIG 8
#endif
#ifndef B2_FUT_D
#define B2_FUT_D 9
#endif
#ifndef B2_FUT
#define B2_FUT 52
#endif
#ifndef B2_FUT_M
#define B2_FUT_M 85
#endif
#ifndef B2_FUT_G
#define B2_FUT_G 142   // geçmişin 1/B2_FUT_G'si cp
#endif
#ifndef B2_GEC_D
#define B2_GEC_D 4
#endif
#ifndef B2_GEC
#define B2_GEC 2655
#endif
#ifndef B2_SEE_Q
#define B2_SEE_Q 28
#endif
#ifndef B2_SEE_C
#define B2_SEE_C 80
#endif
#ifndef B2_AFUT
#define B2_AFUT 174
#endif
#ifndef B2_AFUT_M
#define B2_AFUT_M 182
#endif
#ifndef K2_RAZ
#define K2_RAZ 253
#endif
#ifndef K2_RAZ_M
#define K2_RAZ_M 219
#endif
#ifndef K2_RFP_D
#define K2_RFP_D 9
#endif
#ifndef K2_RFP
#define K2_RFP 74
#endif
#ifndef K2_RFP_IYI
#define K2_RFP_IYI 15
#endif
#ifndef K2_NMP
#define K2_NMP 103
#endif
#ifndef K2_NMP_M
#define K2_NMP_M 16
#endif
#ifndef K2_NMP_R
#define K2_NMP_R 4
#endif
#ifndef K2_NMP_BOL
#define K2_NMP_BOL 4
#endif
#ifndef PC_PAY
#define PC_PAY 172
#endif
#ifndef PC_IYI
#define PC_IYI 64
#endif
#ifndef PC_D
#define PC_D 5
#endif
#ifndef GB_R
#define GB_R 3
#endif
#ifndef GB_PAY
#define GB_PAY 171
#endif
#ifndef G2_BONUS
#define G2_BONUS 22
#endif
#ifndef G2_BONUS_MAX
#define G2_BONUS_MAX 152
#endif
#ifndef G2_ONCEKI
#define G2_ONCEKI 10
#endif
#ifndef G2_FARK
#define G2_FARK 1
#endif
#ifndef AYAR
#define AYAR 0
#endif
#if AYAR
#include "ayar.h"
#endif
#define CUTN (LMR2 || BUDA2 || KES2 || PROBCUT || SE2 || TT_KORU)
#if CUTN
#define CUTP , int cutNode
#define CUTA(x) , (x)
#else
#define CUTP
#define CUTA(x)
#endif
#define TT_FL(e) ((e)->flag & 3) // alt iki bit sınır türü, 4 = PV izi
typedef struct { uint32_t key; int32_t move; i16 score, eval; int8_t depth; uint8_t flag; uint16_t pad; } TTE;
#if BUYUK_SAYFA
static TTE *tt;
#else
static TTE tt[TT_SIZE] __attribute__((aligned(64)));
#endif
static inline void tt_prefetch(U64 key) { __builtin_prefetch(&tt[key & (TT_SIZE - 1)]); }
static uint16_t tt_gen = 0; // arama kuşağı: eski aramaların kayıtları öncelikle değiştirilir
#if TT_KUME
// Konumun kümesindeki girdisi; yoksa değiştirilecek en değersiz girdi (*hit = 0)
static inline TTE *tt_probe(U64 key, int *hit) {
  TTE *c = &tt[key & (TT_SIZE - 1) & ~3ULL], *b = c;
  uint32_t k = (uint32_t)(key >> 32);
  int enAz = 1 << 30;
  for (int i = 0; i < 4; i++) {
    if (c[i].depth < 0) { if (enAz > -(1 << 20)) { enAz = -(1 << 20); b = &c[i]; } continue; }
    if (c[i].key == k) { *hit = 1; return &c[i]; }
    int yas = (uint16_t)(tt_gen - c[i].pad); if (yas > 60) yas = 60;
    int v = c[i].depth - 8 * yas;
    if (v < enAz) { enAz = v; b = &c[i]; }
  }
  *hit = 0;
  return b;
}
#else
static inline TTE *tt_probe(U64 key, int *hit) {
  TTE *e = &tt[key & (TT_SIZE - 1)];
  *hit = e->depth >= 0 && e->key == (uint32_t)(key >> 32);
  return e;
}
#endif

#if GEC2
#ifndef PIYON_N
#define PIYON_N (PIYON_ORTAK ? PIYON_BOY : 1024) // piyon geçmişi: piyon yapısına göre (taş, varış karesi)
#endif
#endif
#if CORRHIST
#ifndef CORR_N
#define CORR_N (CORR_ORTAK ? 262144 : 16384) // ortak tabloyu bütün iş parçacıkları doldurur
#endif
#if CORR2
#define CORR_P(p) (((p)->pkey ^ ((p)->bb[PC(QUEEN, 0)] | (p)->bb[PC(QUEEN, 1)] ? 0x2b5dULL : 0)) & (CORR_N - 1))
#else
#define CORR_P(p) ((p)->pkey & (CORR_N - 1))
#endif
typedef struct {
  i16 pawn[2][CORR_N];         // piyon yapısı
  i16 np[2][2][CORR_N];        // piyon dışı taşlar, her renk ayrı anahtar (iki renk tek anahtarda neredeyse hiç tekrar etmiyordu)
  i16 cont[16 * 64 * 16 * 64]; // son iki hamle
} CorrTab;
#if CORR_ORTAK || !SMP
#define CORR_T (&ortak->corr)
#else
#define CORR_T (&td->corr)
#endif
#endif
// Bütün iş parçacıklarının paylaştığı geçmiş tabloları. Okuma/yazma eşzamansızdır: güncelleme değeri bir kez okuyup hesapladığı
// için yarışta en çok bir güncelleme kaybolur, değer sınırın dışına çıkmaz.
typedef struct {
  U64 bos[8];
#if CORRHIST && (CORR_ORTAK || !SMP)
  CorrTab corr;
#endif
#if CONT_ORTAK
  i16 cont[16 * 64 * 16 * 64] __attribute__((aligned(64)));
#endif
#if PIYON_ORTAK
  i16 piyon[PIYON_N * 16 * 64] __attribute__((aligned(64)));
#endif
} OrtakTab;
#if BUYUK_SAYFA && ORTAK_SAYFA
static OrtakTab *ortak; // uci.c açılışta ayırır
#else
static OrtakTab ortak_tab __attribute__((aligned(64)));
#define ortak (&ortak_tab)
#endif

#if SMP
// Büyük arama tabloları iş parçacığı başına bir yapıda (TLS görüntüsü küçük kalsın diye TLS'te yalnız işaretçi var).
#ifndef SMP_TD_MAX
#define SMP_TD_MAX 4
#endif
typedef struct {
  int32_t history_t[HIST_N];
  int32_t killers[MAX_PLY * 2];
  int32_t counter_t[16 * 64];
#if !CONT_ORTAK
  i16 cont_t[16 * 64 * 16 * 64];
#endif
  i16 caphist[16 * 64 * 8];
  U64 ec_key[1 << 16];
  i16 ec_val[1 << 16];
  int pv_table[MAX_PLY * MAX_PLY];
  int pv_len[MAX_PLY + 4];
  int mbuf[MAX_PLY + 8][256];
  int sbuf[MAX_PLY + 8][256];
  i16 eval_stack[MAX_PLY + 8];
  int tried_q[MAX_PLY + 8][64];
  int tried_c[MAX_PLY + 8][64];
  int tried_c2[MAX_PLY + 8][64], tried_c4[MAX_PLY + 8][64];
#if GEC2
  int tried_p[MAX_PLY + 8][64];
#if !PIYON_ORTAK
  i16 piyon_t[PIYON_N * 16 * 64];
#endif
#endif
  U64 threat_bb[MAX_PLY + 8];
  int tried_cap[MAX_PLY + 8][32];
  uint8_t mv_pc[MAX_PLY + 8];
  uint8_t mv_to[MAX_PLY + 8];
  Pos stk[MAX_PLY + 8];
  int skip_move[MAX_PLY + 8];
#if CORRHIST && !CORR_ORTAK
  CorrTab corr;
#endif
  U64 keys[2048 + MAX_PLY + 8];
} ThreadData;
#if BUYUK_SAYFA
static ThreadData *td_all;
static TLS ThreadData *td; // ana iş parçacığında bellek ayrılınca atanır
#else
static ThreadData td_all[SMP_TD_MAX];
static TLS ThreadData *td = &td_all[0];
#endif
#define history_t (td->history_t)
#define killers (td->killers)
#define counter_t (td->counter_t)
#if CONT_ORTAK
#define cont_t (ortak->cont)
#else
#define cont_t (td->cont_t)
#endif
#define caphist (td->caphist)
#define ec_key (td->ec_key)
#define ec_val (td->ec_val)
#define pv_table (td->pv_table)
#define pv_len (td->pv_len)
#define mbuf (td->mbuf)
#define sbuf (td->sbuf)
#define eval_stack (td->eval_stack)
#define tried_q (td->tried_q)
#define tried_c (td->tried_c)
#define tried_c2 (td->tried_c2)
#define tried_c4 (td->tried_c4)
#define threat_bb (td->threat_bb)
#if GEC2
#define tried_p (td->tried_p)
#if PIYON_ORTAK
#define piyon_t (ortak->piyon)
#else
#define piyon_t (td->piyon_t)
#endif
#endif
#define tried_cap (td->tried_cap)
#define mv_pc (td->mv_pc)
#define mv_to (td->mv_to)
#define stk (td->stk)
#define skip_move (td->skip_move)
#define keys (td->keys)
#else
static int32_t history_t[HIST_N];
static int32_t killers[MAX_PLY * 2];
static int32_t counter_t[16 * 64];
static i16 cont_t[16 * 64 * 16 * 64];
static i16 caphist[16 * 64 * 8];
static U64 ec_key[1 << 16];
static i16 ec_val[1 << 16];
static int pv_table[MAX_PLY * MAX_PLY], pv_len[MAX_PLY + 4];
static int mbuf[MAX_PLY + 8][256], sbuf[MAX_PLY + 8][256];
static i16 eval_stack[MAX_PLY + 8];
static int tried_q[MAX_PLY + 8][64], tried_c[MAX_PLY + 8][64], tried_cap[MAX_PLY + 8][32];
static int tried_c2[MAX_PLY + 8][64], tried_c4[MAX_PLY + 8][64];
#if GEC2
static int tried_p[MAX_PLY + 8][64];
static i16 piyon_t[PIYON_N * 16 * 64];
#endif
static U64 threat_bb[MAX_PLY + 8];
static uint8_t mv_pc[MAX_PLY + 8], mv_to[MAX_PLY + 8];
static Pos stk[MAX_PLY + 8];
static int skip_move[MAX_PLY + 8];
static U64 keys[2048 + MAX_PLY + 8];
#endif
#if ROOTNODES
static TLS double root_nodes[64 * 64]; // kökte her hamlenin (kaynak*64+hedef) altında aranan düğüm (yalnız ana iş parçacığı kullanır)
#endif
static TLS int sp = 0; // keys[0..sp-1]: önceki konumların anahtarları (oyun geçmişi + arama yolu)
static TLS int root_sp = 0; // keys[root_sp] = kök konum (kökten sonra aranan konumlar daha büyük indislerde)
#if TM2
static TLS int bm_changes = 0; // bu derinlikte kökte en iyi hamlenin değişme sayısı
static int tm_prev_score = 0, tm_prev_valid = 0; // önceki aramanın (bir önceki hamlemizin) son puanı; yalnız ana iş parçacığı
#endif

static TLS double s_nodes, s_node_limit, s_deadline, s_start;
static TLS int s_stopped, s_completed;
#if SINGULAR
static TLS int s_rootd; // kökün o anki derinliği (uzatma sınırı)
#endif
static TLS int root_excl[256], n_root_excl;
static TLS int multi_excl[256], n_multi_excl;
static TLS char pv_text[4096];

// ---- Lazy SMP: yardımcı iş parçacıkları aynı kökü kendi geçmiş tablolarıyla arar, yalnız TT ortaktır.
// Ana iş parçacığı (s_tid 0) süreyi yönetir ve sonucu verir; bitince smp_abort ile yardımcıları durdurur.
static TLS int s_tid = 0;
static int smp_threads = 1;
static int smp_abort = 0;
static U64 smp_keys[2048 + MAX_PLY + 8];
static int smp_sp = 0, smp_maxdepth = 64, smp_excl[256], smp_n_excl = 0;
#if SURE_OY
static int smp_oy = 0;       // "süre yeter" diyen iş parçacığı sayısı
static double smp_basla = 0; // aramanın başlangıcı (bütün iş parçacıkları aynı saate bakar)
static TLS int oyVerdi = 0;  // bu iş parçacığının şu anki oyu
// Oyu değiştirir; "yeter" diyenler eşiği bulduysa aramayı durdurur
static void sure_oyu(int yeter, int durdur) {
  if (yeter == oyVerdi) return;
  oyVerdi = yeter;
  int n = __atomic_add_fetch(&smp_oy, yeter ? 1 : -1, __ATOMIC_ACQ_REL);
  if (yeter && durdur && n * 100 >= smp_threads * SURE_OY_ESIK) __atomic_store_n(&smp_abort, 1, __ATOMIC_RELEASE);
}
#endif
#if SMP_HATA
static int smp_enCok = 1; // şimdiye dek açılan en çok iş parçacığı: yeni oyunda bu kadarının tabloları silinir
#endif

static void tt_clear(void) { for (unsigned i = 0; i < TT_SIZE; i++) { tt[i].depth = -1; tt[i].key = 0; } }
static void search_clear(void) {
  tt_clear();
  MEMSET(history_t, 0, sizeof history_t); MEMSET(killers, 0, sizeof killers); MEMSET(counter_t, 0, sizeof counter_t);
  MEMSET(ec_key, 0, sizeof ec_key); MEMSET(caphist, 0, sizeof caphist); MEMSET(cont_t, 0, sizeof cont_t);
  MEMSET(skip_move, 0, sizeof skip_move);
#if GEC2
  MEMSET(piyon_t, 0, sizeof piyon_t);
#endif
#if CORRHIST
  MEMSET(CORR_T, 0, sizeof(CorrTab));
#endif
#if SMP_HATA
#if SMP
  for (int i = 1; i < smp_enCok; i++) MEMSET(&td_all[i], 0, sizeof td_all[i]);
#endif
#if TM2
  tm_prev_valid = 0;
#endif
#endif
}

static inline int evaluate(Pos *p) {
  if (nnue_on) { acc_materialize(p); return NN_DEGER(p); }
  return hce_eval(p);
}
// Deneme (varsayılan kapalı). 6 Aralık kendi kendine maç, 60 ms/hamle, tam geçmiş, gerçek kurallar:
//   DRAWISH_SCALE + RULE50_SCALE birlikte: 760 oyun, -9 ± 19 Elo, üstünken beraberlik artmış → kapalı.
//   Yalnız RULE50_SCALE: 760 oyun, -4 ± 18 Elo (nötr); üstünken beraberlik %22 → %16.5 ama puana yansımadı → kapalı.
//   Açmak için: EXTRA="-DRULE50_SCALE=1" cengine/build.sh ...  (daha uzun süreli maçta yeniden denenebilir)
#ifndef DRAWISH_SCALE
#define DRAWISH_SCALE 0
#endif
#ifndef RULE50_SCALE
#define RULE50_SCALE 0
#endif
#if RULE50_SCALE && NNUE_R50
#error "RULE50_SCALE ile NNUE_R50 birlikte olmaz: ağ sayacı zaten biliyor"
#endif
// Ağın bilmediği beraberliğe yakın oyun sonları: üstün tarafın değerlendirmesi kısılır (64 = olduğu gibi).
// - Zıt renkli filler, başka taş yok: 1/2 (piyon farkı çoğu zaman yetmez)
// - Üstün tarafın piyonu yok ve taş üstünlüğü en çok bir hafif taş kadar (KR-KN, KR-KB, KQ-KR+hafif...): 1/8
// - Üstün tarafın piyonu yok, yalnız iki atı var: 0'a yakın
static int drawish_scale(const Pos *p, int v) {
  int strong = (v > 0) == (p->side == WHITE) ? WHITE : BLACK, weak = strong ^ 1;
  static const int VAL[7] = { 0, 100, 320, 330, 500, 950, 0 };
  int npm[2] = { 0, 0 };
  for (int c = 0; c < 2; c++) for (int t = KNIGHT; t <= QUEEN; t++) npm[c] += VAL[t] * popcnt(p->bb[PC(t, c)]);
  U64 sp_ = p->bb[PC(PAWN, strong)];
  if (!sp_) {
    if (npm[strong] - npm[weak] <= 350) return 8;
    if (npm[strong] == 2 * VAL[KNIGHT] && popcnt(p->bb[PC(KNIGHT, strong)]) == 2 && !p->bb[PC(PAWN, weak)]) return 2;
  }
  const U64 DARK = 0xAA55AA55AA55AA55ULL;
  U64 wb = p->bb[PC(BISHOP, WHITE)], bb_ = p->bb[PC(BISHOP, BLACK)];
  if (npm[WHITE] == VAL[BISHOP] && npm[BLACK] == VAL[BISHOP] && popcnt(wb) == 1 && popcnt(bb_) == 1 && !(wb & DARK) != !(bb_ & DARK)) return 32;
  return 64;
}
#if NNUE_R50
#define EC_ANAHTAR(p) ((p)->key ^ r50_anahtar((p)->half)) // önbellekteki değer sayaç kovasına bağlı (R50_TT'den bağımsız)
#else
#define EC_ANAHTAR(p) ((p)->key)
#endif
// Yeni konumun hemen ardından okunacak satırları: tablo, değerlendirme önbelleği, düzeltme tabloları
static inline void cocuk_iste(const Pos *q) {
  tt_prefetch(TT_ANAHTAR(q));
  __builtin_prefetch(&ec_key[EC_ANAHTAR(q) & 0xffff]);
#if CORRHIST
  const CorrTab *c = CORR_T;
  __builtin_prefetch(&c->pawn[q->side][CORR_P(q)]);
  __builtin_prefetch(&c->np[0][q->side][q->npk[0] & (CORR_N - 1)]);
  __builtin_prefetch(&c->np[1][q->side][q->npk[1] & (CORR_N - 1)]);
#endif
}
static inline int eval_cached(Pos *p) {
  const U64 ka = EC_ANAHTAR(p);
  int i = (int)(ka & 0xffff);
  int v;
  if (ec_key[i] == ka) v = ec_val[i];
  else {
    v = evaluate(p);
#if DRAWISH_SCALE
    if (v) v = v * drawish_scale(p, v) / 64;
#endif
    ec_key[i] = ka; ec_val[i] = (i16)v;
  }
#if RULE50_SCALE
  // 50 hamle kuralı yaklaştıkça değerlendirme sıfıra doğru çekilir: kazançlı konumda boş dolaşmak yerine
  // piyon sürmeyi / taş almayı (sayacı sıfırlayan hamleleri) tercih etsin.
  if (p->half > 8) v = v * (220 - p->half) / 212;
#endif
  return v;
}

#if OLCEK
#ifndef OL_A
#define OL_A 21000
#endif
#ifndef OL_B
#define OL_B 27000
#endif
static inline int olcekle(const Pos *p, int v) {
  int m = 100 * popcnt(p->bb[PC(PAWN, 0)] | p->bb[PC(PAWN, 1)]) + 325 * popcnt(p->bb[PC(KNIGHT, 0)] | p->bb[PC(KNIGHT, 1)] | p->bb[PC(BISHOP, 0)] | p->bb[PC(BISHOP, 1)]) +
          500 * popcnt(p->bb[PC(ROOK, 0)] | p->bb[PC(ROOK, 1)]) + 900 * popcnt(p->bb[PC(QUEEN, 0)] | p->bb[PC(QUEEN, 1)]);
#if NNUE_R50
  return v * (OL_A + m) / OL_B; // sayacı ağ biliyor
#else
  return v * (OL_A + m) / OL_B * (200 - p->half) / 200;
#endif
}
#else
static inline int olcekle(const Pos *p, int v) { (void)p; return v; }
#endif

// Dışarıdan durdurma (yerel UCI: "stop", "ponderhit" sonrası süre). WebAssembly'de kullanılmaz.
static volatile int ext_stop = 0;
static volatile double ext_deadline = 1e300;
// Yumuşak süre sınırı (ms, 0 = kapalı): bir iterasyon bittiğinde bu kadar süre geçtiyse yenisine başlanmaz.
// Sert sınır movetime'dır (s_deadline). Yalnız ana iş parçacığı bakar.
static volatile double ext_soft_ms = 0;
// Beraberlik değeri (contempt, santipiyon): kökteki taraf için tekrar / 50 hamle beraberliği -contempt sayılır.
// Rakibin süresi azken beraberliğe razı olmamak için (0 = normal).
static volatile int contempt_cp = 0, contempt_side = 0;
API void cv_set_soft(double ms) { ext_soft_ms = ms > 0 ? ms : 0; }
API void cv_set_contempt(int cp) { contempt_cp = cp; }
static inline int draw_score(const Pos *p) { return contempt_cp == 0 ? 0 : p->side == contempt_side ? -contempt_cp : contempt_cp; }
static inline void check_time(void) {
#if SMP
#if SURE_OY
  if (__atomic_load_n(&smp_abort, __ATOMIC_RELAXED) && (s_tid || s_completed >= 1)) { s_stopped = 1; return; } // oylama anayı da durdurur
#else
  if (__atomic_load_n(&smp_abort, __ATOMIC_RELAXED)) { s_stopped = 1; return; }
#endif
#endif
  if (s_completed >= 1 && (s_nodes >= s_node_limit || ext_stop || host_now() >= (s_deadline < ext_deadline ? s_deadline : ext_deadline))) s_stopped = 1;
}

static int is_rep(const Pos *p) {
  int limit = sp - p->half; if (limit < 0) limit = 0;
#if REP3
  int cnt = 0;
  for (int j = sp - 2; j >= limit; j -= 2)
    if (keys[j] == p->key) { if (j > root_sp || ++cnt >= 2) return 1; }
  return 0;
#else
  for (int j = sp - 2; j >= limit; j -= 2) if (keys[j] == p->key) return 1;
  return 0;
#endif
}

#if TEKRAR
// Geri alınabilir her taş hamlesinin anahtar farkı, iki gözlü (guguk kuşu) karma tabloda: iki konumun anahtar farkı tek hamleye eşitse bulunur
#define GUGUK_N 8192
static U64 guguk[GUGUK_N];
static uint8_t guguk_a[GUGUK_N], guguk_b[GUGUK_N];
#define GUGUK1(k) ((int)((k) & (GUGUK_N - 1)))
#define GUGUK2(k) ((int)(((k) >> 16) & (GUGUK_N - 1)))
static void guguk_kur(void) {
  for (int c = 0; c < 2; c++) for (int t = KNIGHT; t <= KING; t++) for (int a = 0; a < 64; a++) for (int b = a + 1; b < 64; b++) {
    U64 v = t == KNIGHT ? KNIGHT_ATT[a] : t == KING ? KING_ATT[a] : (t != ROOK ? bishop_att(a, 0) : 0) | (t != BISHOP ? rook_att(a, 0) : 0);
    if (!(v & BIT(b))) continue;
    U64 k = Z_PC[PC(t, c)][a] ^ Z_PC[PC(t, c)][b] ^ Z_SIDE;
    uint8_t x = (uint8_t)a, y = (uint8_t)b;
    for (int i = GUGUK1(k);;) {
      U64 ek = guguk[i]; uint8_t ex = guguk_a[i], ey = guguk_b[i];
      guguk[i] = k; guguk_a[i] = x; guguk_b[i] = y;
      if (!ek) break;
      k = ek; x = ex; y = ey;
      i = i == GUGUK1(k) ? GUGUK2(k) : GUGUK1(k);
    }
  }
}
// Sıradaki taraf tek hamleyle bu aramada görülmüş (ya da oyunda iki kez görülmüş) bir konuma dönebiliyor mu
static int tekrar_yakin(const Pos *p, int ply) {
  int son = p->half < sp ? p->half : sp;
  if (ply >= 1 && !mv_pc[ply]) return 0;
  if (ply >= 2 && !mv_pc[ply - 1]) return 0;
  for (int i = 3; i <= son; i += 2) {
    if ((ply - i + 1 >= 1 && !mv_pc[ply - i + 1]) || (ply - i + 2 >= 1 && !mv_pc[ply - i + 2])) return 0; // araya boş hamle girdi
    int j = sp - i;
    U64 k = p->key ^ keys[j];
    int g = GUGUK1(k);
    if (guguk[g] != k) { g = GUGUK2(k); if (guguk[g] != k) continue; }
    int a = guguk_a[g], b = guguk_b[g];
    if (BETWEEN[a][b] & p->all) continue;
    if (j > root_sp) return 1;
    int kare = p->board[a] ? a : b; // kökten önceki konum: hamleyi yapan sıradaki taraf olmalı ve konum zaten iki kez gelmiş olmalı
    if ((p->board[kare] >> 3) != p->side) continue;
    for (int l = j - 2; l >= sp - son && l >= 0; l -= 2) if (keys[l] == keys[j]) return 1;
  }
  return 0;
}
#endif

static int see(const Pos *p, int m) {
  int from = M_FROM(m), to = M_TO(m), ep = (M_FLAGS(m) & F_EP) != 0;
  int gain[40];
  int mover = p->board[from];
  gain[0] = ep ? 100 : SEE_VAL[p->board[to] & 7];
  int attackerVal = SEE_VAL[mover & 7];
  U64 occ = p->all ^ BIT(from);
  if (ep) occ ^= BIT(to + ((mover >> 3) == WHITE ? -8 : 8));
  occ |= BIT(to);
  U64 bq = p->bb[PC(BISHOP, 0)] | p->bb[PC(BISHOP, 1)] | p->bb[PC(QUEEN, 0)] | p->bb[PC(QUEEN, 1)];
  U64 rq = p->bb[PC(ROOK, 0)] | p->bb[PC(ROOK, 1)] | p->bb[PC(QUEEN, 0)] | p->bb[PC(QUEEN, 1)];
  U64 att = attackers_to(p, to, occ) & occ;
  int side = (mover >> 3) ^ 1, d = 0;
  while (d < 30) {
    U64 mine = att & p->occ[side] & occ;
    if (!mine) break;
    int t, s = -1;
    for (t = PAWN; t <= KING; t++) { U64 x = mine & p->bb[PC(t, side)]; if (x) { s = lsb(x); break; } }
    if (s < 0) break;
    if (t == KING && (att & p->occ[side ^ 1] & occ & ~BIT(to))) break;
    d++;
    gain[d] = attackerVal - gain[d - 1];
    attackerVal = SEE_VAL[t];
    occ ^= BIT(s);
    att |= (bishop_att(to, occ) & bq) | (rook_att(to, occ) & rq);
    att &= occ;
    side ^= 1;
  }
  while (d > 0) { int x = -gain[d - 1]; gain[d - 1] = -(x > gain[d] ? x : gain[d]); d--; }
  return gain[0];
}
// see(p, m) >= esik ile aynı cevap, tam değişimi hesaplamadan
static int see_ge(const Pos *p, int m, int esik) {
  int from = M_FROM(m), to = M_TO(m), ep = (M_FLAGS(m) & F_EP) != 0, mover = p->board[from];
  int d = (ep ? 100 : SEE_VAL[p->board[to] & 7]) - esik; // hamleden sonra eşiğin üstünde kalan
  if (d < 0) return 0;
  d = SEE_VAL[mover & 7] - d;                            // taşımız geri alınırsa eksik kalan
  if (d <= 0) return 1;
  U64 occ = p->all ^ BIT(from);
  if (ep) occ ^= BIT(to + ((mover >> 3) == WHITE ? -8 : 8));
  occ |= BIT(to);
  U64 bq = p->bb[PC(BISHOP, 0)] | p->bb[PC(BISHOP, 1)] | p->bb[PC(QUEEN, 0)] | p->bb[PC(QUEEN, 1)];
  U64 rq = p->bb[PC(ROOK, 0)] | p->bb[PC(ROOK, 1)] | p->bb[PC(QUEEN, 0)] | p->bb[PC(QUEEN, 1)];
  U64 att = attackers_to(p, to, occ) & occ & ~BIT(to);
  int side = mover >> 3, res = 1;
  for (;;) {
    side ^= 1;
    att &= occ;
    U64 mine = att & p->occ[side];
    if (!mine) break;
    res ^= 1;
    int t; U64 x = 0;
    for (t = PAWN; t < KING; t++) if ((x = mine & p->bb[PC(t, side)]) != 0) break;
    if (t == KING) return (att & p->occ[side ^ 1]) ? res ^ 1 : res; // savunulan taşı şah alamaz
    d = SEE_VAL[t] - d;
    if (d < res) break;
    occ ^= x & (0 - x);
    if (t == PAWN || t == BISHOP || t == QUEEN) att |= bishop_att(to, occ) & bq;
    if (t == ROOK || t == QUEEN) att |= rook_att(to, occ) & rq;
  }
  return res;
}

#if THREATHIST
static TLS U64 cur_thr; // bu düğümde rakibin saldırdığı kareler (hist_index için)
static inline int hist_index(const Pos *p, int m) {
  int f = M_FROM(m), t = M_TO(m);
  return ((p->side * 4 + (int)((cur_thr >> f) & 1) * 2 + (int)((cur_thr >> t) & 1)) * 64 + f) * 64 + t;
}
// "by" renginin saldırdığı tüm kareler
static U64 threats_by(const Pos *p, int by) {
  U64 r = 0, b;
  U64 pw = p->bb[PC(PAWN, by)];
  r |= by == WHITE ? ((pw << 7) & ~0x8080808080808080ULL) | ((pw << 9) & ~0x0101010101010101ULL)
                   : ((pw >> 9) & ~0x8080808080808080ULL) | ((pw >> 7) & ~0x0101010101010101ULL);
  for (b = p->bb[PC(KNIGHT, by)]; b; b &= b - 1) r |= KNIGHT_ATT[lsb(b)];
  for (b = p->bb[PC(BISHOP, by)] | p->bb[PC(QUEEN, by)]; b; b &= b - 1) r |= bishop_att(lsb(b), p->all);
  for (b = p->bb[PC(ROOK, by)] | p->bb[PC(QUEEN, by)]; b; b &= b - 1) r |= rook_att(lsb(b), p->all);
  r |= KING_ATT[p->ksq[by]];
  return r;
}
#else
static inline int hist_index(const Pos *p, int m) { return (p->side * 64 + M_FROM(m)) * 64 + M_TO(m); }
#endif
static inline int cap_index(const Pos *p, int m) {
  int victim = (M_FLAGS(m) & F_EP) ? PAWN : (p->board[M_TO(m)] & 7);
  return ((p->board[M_FROM(m)] & 15) * 64 + M_TO(m)) * 8 + victim;
}
static inline void upd_hist(int idx, int bonus) { int h = history_t[idx], b = bonus * 16; history_t[idx] = h + b - ((h * iabs(b)) >> 14); }
static inline void upd_cont(int idx, int bonus) { int h = cont_t[idx], b = bonus * 16; cont_t[idx] = (i16)(h + b - ((h * iabs(b)) >> 14)); }
#if GEC2
static inline int piyon_index(const Pos *p, int pc, int to) { return ((int)(p->pkey & (PIYON_N - 1)) * 16 + pc) * 64 + to; }
static inline void upd_piyon(int idx, int bonus) { int h = piyon_t[idx], b = bonus * 16; piyon_t[idx] = (i16)(h + b - ((h * iabs(b)) >> 14)); }
#endif
#if CONTSUM
// Toplama göre doyma: her tablo kendi değerine değil üç devam geçmişinin toplamına göre sınırlanır
static inline void upd_cont_sum(int idx, int bonus, int sum) {
  int h = cont_t[idx], b = bonus * 16;
  int v = h + b - ((sum * iabs(b)) >> 14);
  if (v > 16000) v = 16000; if (v < -16000) v = -16000;
  cont_t[idx] = (i16)v;
}
#endif
static inline void upd_cap(int idx, int bonus) { int h = caphist[idx], b = bonus * 16; caphist[idx] = (i16)(h + b - ((h * iabs(b)) >> 14)); }

// Hamleden sonraki konumun tablo girdisini erkenden iste (rok hakkı ve terfi yok sayılır: yanlışsa yalnız boş istek)
static inline void erken_iste(const Pos *p, int m) {
  int f = M_FROM(m), t = M_TO(m), c = p->board[t];
  U64 k = p->key ^ Z_PC[p->board[f]][f] ^ Z_PC[p->board[f]][t] ^ Z_SIDE;
  if (c) k ^= Z_PC[c][t];
  if (p->ep >= 0) k ^= Z_EP[p->ep & 7];
#if R50_TT
  if (!c && (p->board[f] & 7) != PAWN) k ^= r50_anahtar(p->half + 1);
#endif
  tt_prefetch(k);
}
// s[i..n) içindeki en büyüğün (eşitse ilkinin) yeri. İki geçiş: en büyük değer dallanmasız, sonra yeri
// (yazmaçlı yol dizinin sonrasını okur: s en az n + 15 elemanlık olmalı; fazlası değeri etkilemez)
static inline int en_buyuk(const int *s, int i, int n) {
#if NN_VEC == 32
  __m512i m = _mm512_set1_epi32(s[i]);
  for (int j = i; j < n; j += 16) m = _mm512_mask_max_epi32(m, (__mmask16)(n - j >= 16 ? 0xFFFF : (1 << (n - j)) - 1), m, _mm512_loadu_si512((const void *)(s + j)));
  m = _mm512_set1_epi32(_mm512_reduce_max_epi32(m));
  for (;; i += 16) { unsigned k = _mm512_cmpeq_epi32_mask(m, _mm512_loadu_si512((const void *)(s + i))); if (k) return i + __builtin_ctz(k); }
#else
  int b = s[i];
  for (int j = i + 1; j < n; j++) b = s[j] > b ? s[j] : b;
#if NN_VEC == 16
  const __m256i m = _mm256_set1_epi32(b);
  for (;; i += 8) { unsigned k = (unsigned)_mm256_movemask_ps(_mm256_castsi256_ps(_mm256_cmpeq_epi32(m, _mm256_loadu_si256((const __m256i *)(s + i))))); if (k) return i + __builtin_ctz(k); }
#endif
  while (s[i] != b) i++;
  return i;
#endif
}

#if SIRA2
// Bu düğümün sessiz hamle puanlaması için kareler: ucuz taşın vurduğu yerler, şah çekilen ve taş tehdit edilen güvenli kareler
static TLS U64 sr_tehdit[7], sr_sah[7], sr_hucum[7], sr_duvar;
static void sira_kur(const Pos *p) {
  int us = p->side, them = us ^ 1, ek = p->ksq[them], k = p->ksq[us];
  U64 pw = p->bb[PC(PAWN, them)], b, minor, kale;
  U64 pt = them == WHITE ? ((pw << 7) & ~0x8080808080808080ULL) | ((pw << 9) & ~0x0101010101010101ULL)
                         : ((pw >> 9) & ~0x8080808080808080ULL) | ((pw >> 7) & ~0x0101010101010101ULL);
  minor = pt;
  for (b = p->bb[PC(KNIGHT, them)]; b; b &= b - 1) minor |= KNIGHT_ATT[lsb(b)];
  for (b = p->bb[PC(BISHOP, them)]; b; b &= b - 1) minor |= bishop_att(lsb(b), p->all);
  kale = minor;
  for (b = p->bb[PC(ROOK, them)]; b; b &= b - 1) kale |= rook_att(lsb(b), p->all);
  sr_tehdit[PAWN] = 0; sr_tehdit[KNIGHT] = sr_tehdit[BISHOP] = pt; sr_tehdit[ROOK] = minor; sr_tehdit[QUEEN] = kale; sr_tehdit[KING] = 0;
  U64 capraz = bishop_att(ek, p->all), duz = rook_att(ek, p->all), bos = ~cur_thr;
  sr_sah[PAWN] = PAWN_ATT[them][ek]; sr_sah[KNIGHT] = KNIGHT_ATT[ek]; sr_sah[BISHOP] = capraz; sr_sah[ROOK] = duz; sr_sah[QUEEN] = capraz | duz; sr_sah[KING] = 0;
  U64 h = 0, acikFil = p->bb[PC(BISHOP, them)] & bos, acikKale = p->bb[PC(ROOK, them)] & bos;
  for (b = p->occ[them] & ~p->bb[PC(PAWN, them)]; b; b &= b - 1) h |= PAWN_ATT[them][lsb(b)];
  sr_hucum[PAWN] = h & bos;
  for (h = 0, b = acikFil | p->bb[PC(ROOK, them)] | p->bb[PC(QUEEN, them)]; b; b &= b - 1) h |= KNIGHT_ATT[lsb(b)];
  sr_hucum[KNIGHT] = h & bos;
  for (h = 0, b = p->bb[PC(ROOK, them)]; b; b &= b - 1) h |= bishop_att(lsb(b), p->all);
  sr_hucum[BISHOP] = h & bos;
  sr_hucum[ROOK] = (0x0101010101010101ULL << (ek & 7)) & bos;
  for (h = 0, b = acikFil; b; b &= b - 1) h |= rook_att(lsb(b), p->all);
  for (b = acikKale; b; b &= b - 1) h |= bishop_att(lsb(b), p->all);
  sr_hucum[QUEEN] = h & bos; sr_hucum[KING] = 0;
  sr_duvar = (us == WHITE ? 0xffULL : 0xff00000000000000ULL) & BIT(k) ? KING_ATT[k] & p->bb[PC(PAWN, us)] : 0;
}
static inline int sira_ek(const Pos *p, int m) {
  static const int KACIS[7] = {0, 0, 10000, 10000, 16000, 23000, 0};
  int f = M_FROM(m), t = M_TO(m), ty = p->board[f] & 7, v = 0;
  if (sr_tehdit[ty] & BIT(f)) v += KACIS[ty];
  if (sr_tehdit[ty] & BIT(t)) v -= S4_GIRIS;
  if (sr_hucum[ty] & BIT(t)) v += S4_HUCUM;
  if (sr_duvar & BIT(f)) v -= S4_DUVAR;
  if ((sr_sah[ty] & BIT(t)) && see_ge(p, m, -75)) v += S4_SAH;
  return v * S2_KACIS / 1024;
}
#endif
#if GEC3_ALTI
static TLS int sr_ctx6 = -1; // puanlanan düğümün altı yarım hamle önceki hamlesi (devam geçmişi tabanı)
#endif
#if GEC3_KOKE
#define KOKE_N 4
static TLS i16 koke_t[KOKE_N][64 * 64]; // kökten uzaklığa göre hamle geçmişi, her aramada sıfırdan
static inline void upd_koke(int ply, int m, int bonus) {
  if (ply >= KOKE_N) return;
  i16 *k = &koke_t[ply][M_FROM(m) * 64 + M_TO(m)];
  int h = *k, b = bonus * 16;
  *k = (i16)(h + b - ((h * iabs(b)) >> 14));
}
#endif
static int score_move(const Pos *p, int m, int ttMove, int ply, int ctx, int counterMove, int ctx2, int ctx4) {
  if (m == ttMove) return 2000000;
  int fl = M_FLAGS(m);
  if (fl & F_CAP) {
    int victim = (fl & F_EP) ? PAWN : (p->board[M_TO(m)] & 7);
    int attacker = p->board[M_FROM(m)] & 7;
    int mvv = victim * 16 - attacker;
    int ch = caphist[cap_index(p, m)] >> 3;
    if (!HIZ2 && victim < attacker && !M_PROMO(m) && !see_ge(p, m, 0)) return -1000000 + mvv * 2048 + ch;
    return 1000000 + mvv * 2048 + ch;
  }
  int promo = M_PROMO(m);
  if (promo) return promo == QUEEN ? 950000 : -900000 + promo;
#if SIRA2
  { int d = (p->board[M_FROM(m)] & 15) * 64 + M_TO(m), h = history_t[hist_index(p, m)] + piyon_t[piyon_index(p, p->board[M_FROM(m)] & 15, M_TO(m))] * S4_PIYON / 64;
    if (ctx >= 0) h += cont_t[ctx + d] * S4_C1 / 64;
    if (ctx2 >= 0) h += cont_t[ctx2 + d] * S4_C2 / 64;
    if (ctx4 >= 0) h += cont_t[ctx4 + d] * S4_C4 / 64;
#if GEC3_ALTI
    if (sr_ctx6 >= 0) h += cont_t[sr_ctx6 + d] / 2;
#endif
#if GEC3_KOKE
    if (ply < KOKE_N) h += koke_t[ply][M_FROM(m) * 64 + M_TO(m)] * 2 / (1 + ply);
#endif
    if (m == killers[ply * 2]) h += S2_KATIL; else if (m == killers[ply * 2 + 1]) h += S2_KATIL * 3 / 4;
    if (m == counterMove) h += S2_KATIL / 2;
    return h + sira_ek(p, m); }
#endif
  if (m == killers[ply * 2]) return 800000;
  if (m == killers[ply * 2 + 1]) return 700000;
  if (m == counterMove) return 650000;
  int h = history_t[hist_index(p, m)];
  if (ctx >= 0) h += cont_t[ctx + (p->board[M_FROM(m)] & 15) * 64 + M_TO(m)];
#if GEC2
  { int d = (p->board[M_FROM(m)] & 15) * 64 + M_TO(m);
    if (ctx2 >= 0) h += cont_t[ctx2 + d];
    if (ctx4 >= 0) h += cont_t[ctx4 + d] / 2;
    h += piyon_t[piyon_index(p, p->board[M_FROM(m)] & 15, M_TO(m))]; }
#elif CONTSUM
  if (ctx2 >= 0) h += cont_t[ctx2 + (p->board[M_FROM(m)] & 15) * 64 + M_TO(m)];
  if (ctx4 >= 0) h += cont_t[ctx4 + (p->board[M_FROM(m)] & 15) * 64 + M_TO(m)];
#else
  (void)ctx2; (void)ctx4;
#endif
  return h;
}

#if CORRHIST
static inline i16 *corr_cont(int ply) { // son iki hamlenin girdisi; biri yoksa (kök, boş hamle) 0
  if (ply < 1 || !mv_pc[ply] || !mv_pc[ply - 1]) return 0;
  return &CORR_T->cont[(mv_pc[ply - 1] * 64 + mv_to[ply - 1]) * 1024 + mv_pc[ply] * 64 + mv_to[ply]];
}
#if CORR2
static inline i16 *corr_cont4(int ply) { // dört yarım hamle önceki hamleyle eşleşme
  if (ply < 4 || !mv_pc[ply] || !mv_pc[ply - 3]) return 0;
  return &CORR_T->cont[(mv_pc[ply - 3] * 64 + mv_to[ply - 3]) * 1024 + mv_pc[ply] * 64 + mv_to[ply]];
}
#endif
static inline int clamp_eval(int v) {
  return v > MATE - MAX_PLY - 1 ? MATE - MAX_PLY - 1 : v < -MATE + MAX_PLY + 1 ? -MATE + MAX_PLY + 1 : v;
}
/** Durağan değere eklenecek düzeltme (cp). cont: son iki hamlenin girdisi ya da 0. Tablolar 256 kat ölçekli, ağırlıklar 2/5. */
static inline int corr_get(const Pos *p, const i16 *cont) {
  const CorrTab *c = CORR_T;
  int v = c->pawn[p->side][CORR_P(p)] * C4_PIYON + (c->np[0][p->side][p->npk[0] & (CORR_N - 1)] + c->np[1][p->side][p->npk[1] & (CORR_N - 1)]) * C4_TAS +
          (cont ? *cont : 0) * C4_CONT;
  return v / (1024 * 256);
}
static inline void corr_step(i16 *c, int hedef, int w) {
  int u = (*c * (256 - w) + hedef * w) / 256, enCok = 32 * 256;
  *c = (i16)(u > enCok ? enCok : u < -enCok ? -enCok : u);
}
/** Hedefe katılacak eski düzeltme (cp): duzeltme = düzeltilmiş − ham ağ değeri. */
static inline int corr_eski(int duzeltme) {
#if CORR3
  return duzeltme * (CORR3 == 2 ? 819 : 1024) / (C4_PIYON + 2 * C4_TAS + C4_CONT);
#else
  return duzeltme;
#endif
}
/** fark: arama puanı − ham ağ değeri (cp); derin arama tabloları daha hızlı değiştirir. */
static void corr_update(const Pos *p, i16 *cont, int fark, int depth) {
  CorrTab *c = CORR_T;
  int w = (depth + 1) * C4_HIZ / 16; if (w > C4_HIZ) w = C4_HIZ;
  corr_step(&c->pawn[p->side][CORR_P(p)], fark * 256, w);
  corr_step(&c->np[0][p->side][p->npk[0] & (CORR_N - 1)], fark * 256, w);
  corr_step(&c->np[1][p->side][p->npk[1] & (CORR_N - 1)], fark * 256, w);
  if (cont) corr_step(cont, fark * 256, w);
}
#endif
static inline void push_key(const Pos *p) { keys[sp++] = p->key; }

#if QS2
static void qs_yaz(const Pos *pos, int ply, int puan, int tur, int hamle, int eval) {
  int h; TTE *e = tt_probe(TT_ANAHTAR(pos), &h);
  if (h ? e->depth > 0 && e->pad == tt_gen : !TT_KUME && e->depth > 0 && e->pad == tt_gen) return;
  if (puan > MATE - MAX_PLY) puan += ply; else if (puan < -MATE + MAX_PLY) puan -= ply;
  if (hamle || !h) e->move = hamle;
  e->flag = (uint8_t)((TT_PV && h ? e->flag & 4 : 0) | tur);
  e->key = (uint32_t)(TT_ANAHTAR(pos) >> 32); e->score = (i16)puan; e->depth = 0; e->pad = tt_gen;
  e->eval = (i16)(eval == -INF ? NO_EVAL : eval);
}
static inline int qs_orta(int s, int beta) { return iabs(s) < MATE - MAX_PLY && iabs(beta) < MATE - MAX_PLY ? (s + beta) / 2 : s; }
static int quiesce(int alpha, int beta, int ply, int qd, int known) {
  if (((long long)(++s_nodes) & 1023) == 0) check_time();
  if (s_stopped) return 0;
  Pos *pos = &stk[ply];
  if (ply >= MAX_PLY - 2) return evaluate(pos);
  int inCheck = qd < 6 && (known >= 0 ? known == 1 : in_check(pos));
  int hit; TTE *e = tt_probe(TT_ANAHTAR(pos), &hit);
  int ttm = hit ? e->move : 0, te = hit ? e->eval : NO_EVAL, ts = 0, tf = -1;
  if (hit) {
    ts = e->score; tf = TT_FL(e);
    if (ts > MATE - MAX_PLY) ts -= ply; else if (ts < -MATE + MAX_PLY) ts += ply;
    if ((beta - alpha == 1 || (QS3 && iabs(ts) < MATE - MAX_PLY)) && (tf == EXACT || (tf == LOWER && ts >= beta) || (tf == UPPER && ts <= alpha))) return ts;
  }
  int alfa0 = alpha, best = -INF, ham = -INF, stand = -INF;
#if QS3
  int duz = 0; // düzeltmenin büyüklüğü (cp)
#endif
  if (!inCheck) {
    ham = te != NO_EVAL ? te : eval_cached(pos);
    stand = olcekle(pos, ham);
#if CORRHIST
#if QS3
    { int c = corr_get(pos, corr_cont(ply)); stand = clamp_eval(stand + c); duz = iabs(c); if (duz > 60) duz = 60; }
#else
    stand = clamp_eval(stand + corr_get(pos, 0));
#endif
#endif
    // Tablodaki sınır durağan değerden daha iyi bir tahmin olabilir
    if (hit && iabs(ts) < MATE - MAX_PLY && (tf == EXACT || (tf == LOWER && ts > stand) || (tf == UPPER && ts < stand))) stand = ts;
    if (stand >= beta) { stand = qs_orta(stand, beta); if (!hit) qs_yaz(pos, ply, stand, LOWER, 0, ham); return stand; }
    if (stand > alpha) alpha = stand;
    best = stand;
  }
  int *moves = mbuf[ply], *scores = sbuf[ply];
  int n = gen_moves(pos, moves, !inCheck);
  const uint8_t *b = pos->board;
#if QSTEH && THREATHIST
  if (inCheck) cur_thr = threats_by(pos, pos->side ^ 1);
#endif
  for (int i = 0; i < n; i++) {
    int m = moves[i], fl = M_FLAGS(m);
    if (m == ttm) scores[i] = 1 << 28;
    else if (fl & F_CAP) scores[i] = (1 << 24) + ((fl & F_EP) ? PAWN : (b[M_TO(m)] & 7)) * 16384 - (b[M_FROM(m)] & 7) * 64 + caphist[cap_index(pos, m)] + (M_PROMO(m) ? 1 << 18 : 0);
    else scores[i] = M_PROMO(m) == QUEEN ? (1 << 24) : history_t[hist_index(pos, m)];
  }
  int legal = 0, enIyi = 0, sessiz = 0;
  U64 qpinned = (qd < 6 && !inCheck && n > 1) ? pinned_mask(pos) : ~0ULL;
  for (int i = 0; i < n; i++) {
    int bi = en_buyuk(scores, i, n);
    if (bi != i) { int t = moves[i]; moves[i] = moves[bi]; moves[bi] = t; t = scores[i]; scores[i] = scores[bi]; scores[bi] = t; }
    int m = moves[i], fl = M_FLAGS(m), promo = M_PROMO(m), from = M_FROM(m);
    if (best > -MATE + MAX_PLY) {
      if (inCheck) {
        if (!(fl & F_CAP) && !promo && sessiz) continue;
      } else {
        int victim = (fl & F_EP) ? PAWN : (b[M_TO(m)] & 7);
#if QS3
        int pay = Q2_FUT + duz / 2;
        if (!promo && !gives_check(pos, m)) { // şah çeken (ya da çekip çekmediği ucuza anlaşılmayan) hamle aranır
          if (i > 0 && legal >= Q2_MC) continue;
          int f = stand + pay + SEE_VAL[victim];
          if (f <= alpha) { if (f > best) best = f; continue; }
          if (stand + pay <= alpha && !see_ge(pos, m, 1)) { if (stand + pay > best) best = stand + pay; continue; }
        }
        int uzak = (alpha - stand) / 8; if (uzak > 40) uzak = 40;
        int es = Q2_SEE + uzak - duz / 2 - ((fl & F_CAP) ? caphist[cap_index(pos, m)] / 256 : 0);
        if ((es > 0 || promo || SEE_VAL[victim] - es < SEE_VAL[b[from] & 7]) && !see_ge(pos, m, es)) continue;
#else
        if (!promo && i > 0 && legal >= Q2_MC) break;
        if (!promo) {
          int f = stand + Q2_FUT + SEE_VAL[victim];
          if (f <= alpha) { if (f > best) best = f; continue; }
          if (stand + Q2_FUT <= alpha && !see_ge(pos, m, 1)) { if (stand + Q2_FUT > best) best = stand + Q2_FUT; continue; }
        }
        if ((promo || victim < (b[from] & 7)) && !see_ge(pos, m, Q2_SEE)) continue;
#endif
      }
    }
    if (!make_move_lx(pos, &stk[ply + 1], m, inCheck || (b[from] & 7) == KING || (fl & F_EP) || (qpinned & BIT(from)))) continue;
    legal++;
    if (!(fl & F_CAP) && !promo) sessiz++;
#if QS3
    mv_pc[ply + 1] = b[from] & 15; mv_to[ply + 1] = (uint8_t)M_TO(m);
#endif
    push_key(pos);
    int gk = qd + 1 < 6 ? in_check(&stk[ply + 1]) : -1;
    int s = -quiesce(-beta, -alpha, ply + 1, qd + 1, gk);
    sp--;
    if (s_stopped) return 0;
    if (s > best) {
      best = s;
      if (s > alpha) { alpha = s; enIyi = m; if (s >= beta) break; }
    }
  }
  if (inCheck && legal == 0) return -MATE + ply;
#if GEC3_QS
  if (best >= beta && enIyi && (M_FLAGS(enIyi) & F_CAP)) upd_cap(cap_index(pos, enIyi), 8);
#endif
  if (best >= beta) best = qs_orta(best, beta);
  qs_yaz(pos, ply, best, best >= beta ? LOWER : best > alfa0 && beta - alfa0 > 1 ? EXACT : UPPER, enIyi, ham);
  return best;
}
#else
static int quiesce(int alpha, int beta, int ply, int qd, int known) {
  if (((long long)(++s_nodes) & 1023) == 0) check_time();
  if (s_stopped) return 0;
  Pos *pos = &stk[ply];
  if (ply >= MAX_PLY - 2) return evaluate(pos);
  int inCheck = qd < 6 && (known >= 0 ? known == 1 : in_check(pos));
  int qHit;
  TTE *e = tt_probe(TT_ANAHTAR(pos), &qHit);
  uint32_t k32 = (uint32_t)(TT_ANAHTAR(pos) >> 32);
  if (qHit) {
    if (beta - alpha == 1) {
      int ts = e->score;
      if (ts > MATE - MAX_PLY) ts -= ply; else if (ts < -MATE + MAX_PLY) ts += ply;
      int fl = TT_FL(e);
      if (fl == EXACT || (fl == LOWER && ts >= beta) || (fl == UPPER && ts <= alpha)) return ts;
    }
  }
  int alphaStart = alpha, stand = -INF, rawStand = -INF;
  if (!inCheck) {
    int te = qHit ? e->eval : NO_EVAL;
    rawStand = stand = te != NO_EVAL ? te : eval_cached(pos);
#if CORRHIST
    stand = clamp_eval(stand + corr_get(pos, 0));
#endif
#if QSPLUS
    if (stand >= beta) return iabs(stand) < MATE - MAX_PLY && iabs(beta) < MATE - MAX_PLY ? (stand + beta) / 2 : stand;
#else
    if (stand >= beta) return stand;
#endif
    if (stand > alpha) alpha = stand;
  }
  int *moves = mbuf[ply], *scores = sbuf[ply];
  int n = gen_moves(pos, moves, !inCheck);
  const uint8_t *b = pos->board;
  for (int i = 0; i < n; i++) {
    int m = moves[i], fl = M_FLAGS(m);
    if (fl & F_CAP) {
      int victim = (fl & F_EP) ? PAWN : (b[M_TO(m)] & 7);
      scores[i] = victim * 16 - (b[M_FROM(m)] & 7) + (M_PROMO(m) ? 100 : 0) + 1000;
    } else scores[i] = M_PROMO(m) ? 900 : 0;
#if QSPLUS
    if (qHit && m == e->move) scores[i] += 1000000;
#endif
  }
  int legal = 0, best = inCheck ? -INF : stand;
  // Şah durumu yalnız qd < 6'da biliniyor; bilinmiyorsa her hamle tam yasallık testinden geçer
  U64 qpinned = (qd < 6 && !inCheck && n > 1) ? pinned_mask(pos) : ~0ULL;
  for (int i = 0; i < n; i++) {
    int bi = en_buyuk(scores, i, n);
    if (bi != i) { int t = moves[i]; moves[i] = moves[bi]; moves[bi] = t; t = scores[i]; scores[i] = scores[bi]; scores[bi] = t; }
    int m = moves[i];
    if (!inCheck) {
      int fl = M_FLAGS(m), promo = M_PROMO(m);
      int victim = (fl & F_EP) ? PAWN : (b[M_TO(m)] & 7);
      if (!promo && stand + SEE_VAL[victim] + 200 < alpha) continue;
      if (!promo && victim < (b[M_FROM(m)] & 7) && !see_ge(pos, m, 0)) continue;
#if QSPLUS
      if (legal >= QS_MC && best > -MATE + MAX_PLY) break;
      if (!promo && stand + QS_FUT <= alpha && !see_ge(pos, m, 1)) continue;
#endif
    }
    int qfl = M_FLAGS(m), qfrom = M_FROM(m);
    if (inCheck || (b[qfrom] & 7) == KING || (qfl & F_EP) || (qpinned & BIT(qfrom))) { if (!make_move_lx(pos, &stk[ply + 1], m, 1)) continue; }
    else make_move_lx(pos, &stk[ply + 1], m, 0);
    legal++;
    push_key(pos);
    int gk = qd + 1 < 6 ? in_check(&stk[ply + 1]) : -1;
    int s = -quiesce(-beta, -alpha, ply + 1, qd + 1, gk);
    sp--;
    if (s_stopped) return 0;
    if (s > best) best = s;
#if QSPLUS
    if (s > alpha) { alpha = s; if (s >= beta) return iabs(s) < MATE - MAX_PLY && iabs(beta) < MATE - MAX_PLY ? (s + beta) / 2 : s; }
#else
    if (s > alpha) { alpha = s; if (s >= beta) return s; }
#endif
  }
  if (inCheck && legal == 0) return -MATE + ply;
  int res = best > alpha ? best : alpha;
#if TT_KUME
  { int h; e = tt_probe(TT_ANAHTAR(pos), &h); } // çocuklar kümeyi değiştirmiş olabilir
#endif
  if (e->depth <= 0 || e->pad != tt_gen) {
    int st = res;
    if (st > MATE - MAX_PLY) st += ply; else if (st < -MATE + MAX_PLY) st -= ply;
    int iz = TT_PV && qHit && e->depth >= 0 && e->key == k32 ? e->flag & 4 : 0;
    if (e->depth < 0 || e->key != k32) e->move = 0;
    e->key = k32; e->score = (i16)st; e->depth = 0; e->pad = tt_gen;
    e->flag = (uint8_t)(iz | (res <= alphaStart ? UPPER : res >= beta ? LOWER : EXACT));
    e->eval = (i16)(rawStand == -INF ? NO_EVAL : rawStand);
  }
  return res;
}
#endif

static inline int has_npm(const Pos *p, int c) {
  return (p->bb[PC(KNIGHT, c)] | p->bb[PC(BISHOP, c)] | p->bb[PC(ROOK, c)] | p->bb[PC(QUEEN, c)]) != 0;
}

static int in_list(const int *l, int n, int m) { for (int i = 0; i < n; i++) if (l[i] == m) return 1; return 0; }

#if LMR2 || BUDA2
// ln(derinlik)·ln(sıra) tabanlı azaltma, 1/1024 yarım hamle (cv_init kurar)
static int LMR2_T[64][64];
// 2^-24 duyarlıklı ln (libm yok): x = m·2^e, ln x = e·ln2 + 2·atanh((m−1)/(m+1))
static double ln_yak(int x) {
  double m = x; int e = 0;
  while (m >= 1.5) { m /= 2; e++; }
  double z = (m - 1) / (m + 1), z2 = z * z, t = z, r = 0;
  for (int k = 1; k < 20; k += 2) { r += t / k; t *= z2; }
  return e * 0.69314718055994531 + 2 * r;
}
static void lmr2_kur(void) {
  for (int d = 1; d < 64; d++) for (int m = 1; m < 64; m++) LMR2_T[d][m] = (int)(L2_TABAN + ln_yak(d) * ln_yak(m) * L2_BOL);
}
#endif
#if KES2
static TLS int nmp_enaz = 0; // doğrulama araması sürerken boş hamle ancak bu derinlikten (ply) sonra
#endif
#if LMR2 || BUDA2 || GERIBAK || KES2
static TLS int kesme_say[MAX_PLY + 12]; // bu düğümün çocuklarında kaç kez beta aşıldı
static TLS int azalt_st[MAX_PLY + 12];  // bu düğüme inerken uygulanan azaltma (yarım hamle)
#endif
#if GEC2
static TLS int onc_h[MAX_PLY + 12], onc_c[MAX_PLY + 12], onc_p[MAX_PLY + 12]; // bu düğüme gelen sessiz hamlenin geçmiş girdileri (-1: yok)
#endif
#if ONCEKI
static TLS int onc_c2[MAX_PLY + 12], onc_a[MAX_PLY + 12]; // aynı hamlenin iki önceki devam geçmişi; alma ise alma geçmişi girdisi (-1: yok)
static TLS int onc_sira[MAX_PLY + 12], onc_tt[MAX_PLY + 12]; // ebeveynde kaçıncı hamleydi, tablo hamlesi miydi
#endif
#if LMR4
static TLS int yan_st[MAX_PLY + 12]; // kökten buraya geç sıradaki hamle birikimi (log2)
#endif
#if KUCUK4
static TLS uint8_t iz_st[MAX_PLY + 12]; // düğümün PV izi
#endif
#if YENI26
static inline int log2_(int x) { return x < 2 ? 0 : 31 - __builtin_clz((unsigned)x); }
#endif

#if KOK
static TLS int kok_puan = 0; // bu derinlikte alfayı en son geçen kök hamlesinin puanı
#endif
static int negamax(int depth, int alpha, int beta, int ply, int allowNull, int knownCheck CUTP) {
  pv_len[ply] = ply;
  if (((long long)(++s_nodes) & 1023) == 0) check_time();
  if (s_stopped) return 0;
  Pos *pos = &stk[ply];
  if (ply > 0) {
    if (pos->half >= 100 || is_rep(pos) || insufficient(pos)) return draw_score(pos);
    if (alpha < -MATE + ply) alpha = -MATE + ply;
    if (beta > MATE - ply - 1) beta = MATE - ply - 1;
    if (alpha >= beta) return alpha;
#if TEKRAR
    if (alpha < draw_score(pos) && pos->half >= 3 && tekrar_yakin(pos, ply)) { alpha = draw_score(pos); if (alpha >= beta) return alpha; }
#endif
  }
  int inCheck = knownCheck >= 0 ? knownCheck : in_check(pos);
#if SAHSIZ
  if (inCheck && depth <= 0) depth = 1;
#else
  if (inCheck && depth <= CHK_EXT_D) depth++;
#endif
  if (depth <= 0 || ply >= MAX_PLY - 8) return quiesce(alpha, beta, ply, 0, inCheck);

  int pvNode = beta - alpha > 1;
  int ttMove = 0, ttHit;
  TTE *e = tt_probe(TT_ANAHTAR(pos), &ttHit);
  uint32_t k32 = (uint32_t)(TT_ANAHTAR(pos) >> 32);
  int skipM = skip_move[ply];
#if TT_PV || KES2 || PROBCUT
  int ttPv = pvNode || (ttHit && (e->flag & 4)), ttFl = ttHit ? TT_FL(e) : -1, ttDepth = ttHit ? e->depth : -1, ttScore = 0;
  if (ttHit) { ttScore = e->score; if (ttScore > MATE - MAX_PLY) ttScore -= ply; else if (ttScore < -MATE + MAX_PLY) ttScore += ply; }
  (void)ttPv; (void)ttFl; (void)ttDepth;
#endif
  if (ttHit) {
    ttMove = e->move;
    if (ply > 0 && !pvNode && !skipM && e->depth >= depth) {
      int s = e->score;
      if (s > MATE - MAX_PLY) s -= ply; else if (s < -MATE + MAX_PLY) s += ply;
      int fl = TT_FL(e);
#if TTGEC
      int kes = fl == EXACT || (fl == LOWER && s >= beta && (cutNode || depth > 5)) || (fl == UPPER && s <= alpha && (!cutNode || depth > 5));
      if (s >= beta && e->depth == depth) kes = 0; // beta üstü puanda bir derinlik fazlası istenir
      if (kes && s >= beta && ttMove && !(M_FLAGS(ttMove) & F_CAP) && !M_PROMO(ttMove) && pos->board[M_FROM(ttMove)] && (pos->board[M_FROM(ttMove)] >> 3) == pos->side) {
        int b = 11 * depth - 4; if (b > 110) b = 110;
        int d = (pos->board[M_FROM(ttMove)] & 15) * 64 + M_TO(ttMove);
        cur_thr = threats_by(pos, pos->side ^ 1);
        upd_hist(hist_index(pos, ttMove), b);
        if (mv_pc[ply]) upd_cont((mv_pc[ply] * 64 + mv_to[ply]) * 1024 + d, b);
        if (ply >= 1 && mv_pc[ply - 1]) upd_cont((mv_pc[ply - 1] * 64 + mv_to[ply - 1]) * 1024 + d, b);
      }
      if (kes && pos->half < 90) return s;
#else
#if KUCUK4
      if (pos->half < 90)
#endif
      {
      if (fl == EXACT) return s;
      if (fl == LOWER && s >= beta) return s;
      if (fl == UPPER && s <= alpha) return s;
      }
#endif
    }
  }

#if SINGULAR
  // Tablo girdisi alt aramalarda değişebilir: tekil hamle denetimi için şimdi okunur
  int seScore = ttHit ? e->score : 0;
  int seOk = ttHit && !skipM && ply > 0 && depth >= SE4_D && ttMove && TT_FL(e) != UPPER && e->depth >= depth - 3 && iabs(seScore) < MATE - MAX_PLY;
#if SE2
  int seTam = TT_FL(e) == EXACT;
#if KUCUK4
  int yeniPv = pvNode && ttHit && !(e->flag & 4); // konum ilk kez PV'de
  iz_st[ply] = (uint8_t)ttPv;
#endif
#endif
#endif
  int staticEval = -INF, rawEval = -INF, olcEval = -INF, improving = 0;
  (void)olcEval;
#if IYI2
  int iyi = 0; // kendi önceki sıramıza göre durağan değer farkı (cp); şahta ya da bilinmiyorsa 0
#endif
#if LMR2 || BUDA2 || KES2
  int duz = 0; // düzeltme tablolarının büyüklüğü (cp): konumun ne kadar güvenilmez değerlendirildiği
#endif
  if (!inCheck) {
    int te = ttHit ? e->eval : NO_EVAL;
    rawEval = te != NO_EVAL ? te : eval_cached(pos);
    staticEval = olcEval = olcekle(pos, rawEval);
#if CORRHIST
#if CORR2
    { const i16 *c4 = corr_cont4(ply); staticEval = clamp_eval(staticEval + corr_get(pos, corr_cont(ply)) + (c4 ? *c4 / 640 : 0)); }
#else
    staticEval = clamp_eval(staticEval + corr_get(pos, corr_cont(ply)));
#endif
#if LMR2 || BUDA2 || KES2
    duz = iabs(staticEval - olcEval);
#endif
#endif
    eval_stack[ply] = (i16)staticEval;
#if IYI2
    if (ply >= 2 && eval_stack[ply - 2] > -INF) iyi = staticEval - eval_stack[ply - 2];
    else if (ply >= 4 && eval_stack[ply - 4] > -INF) iyi = staticEval - eval_stack[ply - 4];
    improving = iyi > 0;
#else
    improving = ply >= 2 && eval_stack[ply - 2] > -INF && staticEval > eval_stack[ply - 2];
#endif
  } else eval_stack[ply] = -INF;
#if LMR2 || BUDA2 || GERIBAK || KES2
  if (!skipM) kesme_say[ply + 2] = 0;
#endif

#if GEC2 && G2_FARK
  // Rakibin son sessiz hamlesi durağan değere göre iyi miydi: iki tarafın değerlerinin toplamı (ebeveyn + şimdi)
  if (!inCheck && !skipM && ply > 0 && onc_h[ply] >= 0 && eval_stack[ply - 1] > -INF) {
    int f = -(staticEval + eval_stack[ply - 1]); // > 0: hamle rakibin (hamleyi yapanın) lehine
    int b = f / 2; b = b > 60 ? 60 : b < -40 ? -40 : b;
    upd_hist(onc_h[ply], b);
  }
#endif
#if GERIBAK
  if (!inCheck && !skipM && ply > 0 && eval_stack[ply - 1] > -INF) {
    int top = staticEval + eval_stack[ply - 1]; // < 0: rakip hamlesiyle kazandı
    if (azalt_st[ply] >= GB_R && top <= 0) depth++;
    else if (azalt_st[ply] >= 1 && depth >= 2 && top > GB_PAY && !pvNode) depth--;
  }
#endif

  if (!inCheck && !pvNode && ply > 0 && !(SINGULAR && skipM)) {
#if KES2
    // Tablo puanı sınırı uyuyorsa durağan değerden daha iyi bir tahmindir
    int tah = staticEval;
    if (ttHit && iabs(ttScore) < MATE - MAX_PLY && (ttFl == EXACT || (ttFl == LOWER && ttScore > tah) || (ttFl == UPPER && ttScore < tah))) tah = ttScore;
    int ttSessiz = ttMove && !(M_FLAGS(ttMove) & F_CAP) && !M_PROMO(ttMove);
    if (depth <= 6 && tah + K2_RAZ + K2_RAZ_M * depth * depth <= alpha && !(ttSessiz && ttFl != UPPER) && iabs(alpha) < MATE - 200) {
      int q = quiesce(alpha, alpha + 1, ply, 0, 0);
      if (s_stopped) return 0;
      if (q <= alpha) return q;
    }
    int rfp = improving ? K2_RFP_IYI : K2_RFP;
#if IYI2
    rfp = (K2_RFP + K2_RFP_IYI) / 2 - iyi; // iki uç arasında kademeli
    if (ply > 0 && eval_stack[ply - 1] > -INF && staticEval + eval_stack[ply - 1] > 0) rfp -= 8; // rakibin son hamlesi ona yaramadı
    rfp = rfp > K2_RFP ? K2_RFP : rfp < K2_RFP_IYI ? K2_RFP_IYI : rfp;
#endif
    if (depth <= K2_RFP_D && !ttPv && tah < MATE - MAX_PLY && iabs(beta) < MATE - 200 &&
        tah - rfp * depth - duz / 2 >= beta)
      return (2 * tah + beta) / 3;
    int nmpEk = 0; // boş hamle eşiğine ek
#if IYI2
    nmpEk = iyi > 300 ? -30 : iyi < -300 ? 30 : -iyi / 10;
#endif
    if (allowNull && cutNode && depth >= 3 && ply >= nmp_enaz && !(KUCUK4 && seOk) && tah >= beta && staticEval >= beta + K2_NMP - K2_NMP_M * depth + nmpEk && has_npm(pos, pos->side) &&
        iabs(beta) < MATE - 200 && !(ttFl == LOWER && ttMove && (M_FLAGS(ttMove) & F_CAP) && (pos->board[M_TO(ttMove)] & 7) >= KNIGHT)) {
      int ex = (tah - beta) / K4_NMP_EK; if (ex > 3) ex = 3; if (ex < 0) ex = 0;
      int nd = depth - K2_NMP_R - depth / K2_NMP_BOL - ex;
#if IYI2
      if (iyi > 30) nd--;
#endif
#if NMPTEK && SMP
      nd += s_tid & 1;
#endif
      make_null(pos, &stk[ply + 1]);
      push_key(pos);
      mv_pc[ply + 1] = 0;
      azalt_st[ply + 1] = 0;
#if GEC2
      onc_h[ply + 1] = -1;
#if ONCEKI
      onc_a[ply + 1] = -1;
#endif
#if LMR4
      yan_st[ply + 1] = 0;
#endif
#endif
      int s = -negamax(nd, -beta, -beta + 1, ply + 1, 0, 0 CUTA(0));
      sp--;
      if (s_stopped) return 0;
      if (s >= beta) {
        if (s > MATE - MAX_PLY) s = beta;
        if (nmp_enaz || depth < 14) return s;
        // Derinde zugzwang'a karşı: boş hamlesiz azaltılmış arama da beta'yı geçmeli
        nmp_enaz = ply + 3 * (nd > 0 ? nd : 0) / 4 + 1;
        int v = negamax(nd, beta - 1, beta, ply, 0, 0 CUTA(0));
        nmp_enaz = 0;
        if (s_stopped) return 0;
        if (v >= beta) return s;
      }
#if KUCUK3
      else if (s >= beta - 20 && depth >= 2) depth--;
#endif
    }
#else
    if (depth == 1 && staticEval + 280 <= alpha) {
      int q = quiesce(alpha, alpha + 1, ply, 0, 0);
      if (s_stopped) return 0;
      if (q <= alpha) return q;
    }
#if RFP_WIDE
    if (depth <= RFP_WIDE_D && staticEval - RFP_WIDE_M * (depth - improving) >= beta && iabs(beta) < MATE - 200)
      return (staticEval + beta) / 2;
#else
    if (depth <= RFP_DEPTH && staticEval - (improving ? RFP_MARGIN_IMP : RFP_MARGIN) * depth >= beta && iabs(beta) < MATE - 200)
      return staticEval - (improving ? RFP_MARGIN_IMP : RFP_MARGIN) * depth;
#endif
    if (allowNull && depth >= 3 && staticEval >= beta && has_npm(pos, pos->side)) {
#if NMP_BIG
      int ex = (staticEval - beta) / 175; if (ex > 3) ex = 3;
      int R = 3 + depth / 5 + ex;
#else
      int ex = (staticEval - beta) / 200; if (ex > 2) ex = 2;
      int R = 2 + (depth >= 6) + (depth >= 10) + ex;
#endif
      make_null(pos, &stk[ply + 1]);
      push_key(pos);
      mv_pc[ply + 1] = 0;
#if LMR2 || BUDA2 || GERIBAK
      azalt_st[ply + 1] = 0;
#endif
#if GEC2
      onc_h[ply + 1] = -1;
#if ONCEKI
      onc_a[ply + 1] = -1;
#endif
#if LMR4
      yan_st[ply + 1] = 0;
#endif
#endif
      int s = -negamax(depth - 1 - R, -beta, -beta + 1, ply + 1, 0, 0 CUTA(!cutNode));
      sp--;
      if (s_stopped) return 0;
      if (s >= beta) return s > MATE - MAX_PLY ? beta : s;
    }
#endif
  }

#if KUCUK3
  if (!inCheck && staticEval >= beta) improving = 1;
#endif
  int *moves = mbuf[ply], *scores = sbuf[ply];
#if PROBCUT
#if PC2
  if (!inCheck && cutNode && !pvNode && ply > 0 && !skipM && depth >= PC_D - 1 && iabs(beta) < MATE - 200) {
    int pb = beta + PC_PAY - PC_IYI * improving, ttTak = !ttMove || (M_FLAGS(ttMove) & F_CAP) || M_PROMO(ttMove);
    if (ttTak && (ttHit ? ttScore >= pb && iabs(ttScore) < MATE - MAX_PLY : staticEval >= beta)) {
      int taban = depth - 4 - improving; if (taban < 0) taban = 0;
#else
  if (!inCheck && !pvNode && ply > 0 && !skipM && depth >= PC_D && iabs(beta) < MATE - 200) {
    int pb = beta + PC_PAY - PC_IYI * improving;
    if (!(ttHit && ttDepth >= depth - 3 && ttScore < pb)) {
      int pd = depth - 4;
#endif
      int pn = gen_moves(pos, moves, 1);
      for (int i = 0; i < pn; i++) {
        int m = moves[i];
        scores[i] = ((M_FLAGS(m) & F_EP) ? PAWN : (pos->board[M_TO(m)] & 7)) * 4096 - (pos->board[M_FROM(m)] & 7) * 16 + (m == ttMove ? 1 << 20 : 0) +
                    ((M_FLAGS(m) & F_CAP) ? caphist[cap_index(pos, m)] / 8 : 0);
      }
      for (int i = 0; i < pn; i++) {
        int bi = en_buyuk(scores, i, pn);
        if (bi != i) { int t = moves[i]; moves[i] = moves[bi]; moves[bi] = t; t = scores[i]; scores[i] = scores[bi]; scores[bi] = t; }
        int m = moves[i];
        if (!M_PROMO(m) && !see_ge(pos, m, pb - staticEval)) continue;
        if (!make_move_lx(pos, &stk[ply + 1], m, 1)) continue;
        mv_pc[ply + 1] = pos->board[M_FROM(m)] & 15; mv_to[ply + 1] = (uint8_t)M_TO(m);
#if LMR2 || BUDA2 || GERIBAK || KES2
        azalt_st[ply + 1] = 0;
#endif
#if GEC2
        onc_h[ply + 1] = -1;
#endif
#if ONCEKI
        onc_a[ply + 1] = -1;
#endif
#if LMR4
        yan_st[ply + 1] = ply > 0 ? yan_st[ply] : 0;
#endif
        push_key(pos);
        int gc = in_check(&stk[ply + 1]);
        int s = -quiesce(-pb, -pb + 1, ply + 1, 0, gc);
#if PC2
        // Ön arama eşiği çok aştıysa daha sığ ama daha yüksek eşikle dene; o tutmazsa olağan derinlik
        int pd = taban, pb2 = pb;
        if (s >= pb && taban > 0 && !s_stopped) {
          pd = taban - (s - pb) / 250; if (pd < 0) pd = 0;
          pb2 = pb + 150 * (taban - pd);
          if (pb2 > MATE - 200) { pb2 = pb; pd = taban; }
          if (pd > 0) s = -negamax(pd, -pb2, -pb2 + 1, ply + 1, 1, gc CUTA(0));
          if (s < pb2 && pb2 > pb && !s_stopped) { pd = taban; s = -negamax(pd, -pb, -pb + 1, ply + 1, 1, gc CUTA(0)); }
        }
#else
        if (s >= pb && pd > 0 && !s_stopped) s = -negamax(pd, -pb, -pb + 1, ply + 1, 1, gc CUTA(!cutNode));
#endif
        sp--;
        if (s_stopped) return 0;
        if (s >= pb) {
          int h; TTE *w = tt_probe(TT_ANAHTAR(pos), &h);
          int yd = PC2 ? pd + 1 : depth - 3;
          if (!h || w->depth < yd || w->pad != tt_gen) {
            w->key = k32; w->move = m; w->pad = tt_gen; w->depth = (int8_t)yd; w->eval = (i16)rawEval;
            w->score = (i16)(s > MATE - MAX_PLY ? s + ply : s < -MATE + MAX_PLY ? s - ply : s);
            w->flag = (uint8_t)(LOWER | (TT_PV && ttPv ? 4 : 0));
          }
          return iabs(s) < MATE - MAX_PLY ? s - (pb - beta) : s;
        }
      }
    }
  }
#endif

#if PC2_KUCUK
  // Küçük ProbCut: önceki arama az eksik derinlikte beta'yı büyük farkla geçmiş
  if (!pvNode && ply > 0 && !skipM && ttHit && ttFl == LOWER && ttDepth >= depth - 4 && ttDepth > 0 && ttScore >= beta + PC2_KPAY &&
      iabs(ttScore) < MATE - MAX_PLY && iabs(beta) < MATE - 400 && pos->half < 90) return beta + PC2_KPAY;
#endif

#if TT_KORU
  if (ttMove == 0 && depth >= 5 && !skipM && (pvNode || cutNode)) depth--;
#else
  if (ttMove == 0 && depth >= 5 && !pvNode) depth--;
#endif

#if HIZ2
  int n = 1, uretildi = 0;
  if (ttMove && !skipM && sozde_yasal(pos, ttMove)) { moves[0] = ttMove; scores[0] = 2000000; }
  else { n = gen_moves(pos, moves, 0); uretildi = 1; }
#else
  int n = gen_moves(pos, moves, 0);
#endif
  int prevPc = mv_pc[ply];
  int ctx = prevPc ? (prevPc * 64 + mv_to[ply]) * 1024 : -1;
  int counterMove = prevPc ? counter_t[prevPc * 64 + mv_to[ply]] : 0;
  int ctx2 = -1, ctx4 = -1;
#if CONTSUM || GEC2
  if (ply >= 1 && mv_pc[ply - 1]) ctx2 = (mv_pc[ply - 1] * 64 + mv_to[ply - 1]) * 1024;
  if (ply >= 3 && mv_pc[ply - 3]) ctx4 = (mv_pc[ply - 3] * 64 + mv_to[ply - 3]) * 1024;
#if GEC3_ALTI
  int ctx6 = ply >= 5 && mv_pc[ply - 5] ? (mv_pc[ply - 5] * 64 + mv_to[ply - 5]) * 1024 : -1;
#endif
#endif
#if THREATHIST
  cur_thr = threat_bb[ply] = threats_by(pos, pos->side ^ 1);
#endif
#if HIZ2
  if (uretildi)
#endif
#if SIRA2
  sira_kur(pos);
#endif
#if SIRA2 && HIZ2
  if (uretildi)
#endif
  {
#if GEC3_ALTI
  sr_ctx6 = ctx6;
#endif
  for (int i = 0; i < n; i++) scores[i] = score_move(pos, moves[i], ttMove, ply, ctx, counterMove, ctx2, ctx4);
  }

  U64 pinned = inCheck ? 0 : pinned_mask(pos);
  int alphaOrig = alpha, bestScore = -INF, bestMove = 0, legal = 0, capN = 0, triedN = 0;
#if LMR4
  int hepsi = !pvNode && !cutNode, tekPuan = INF, ttPuan = INF; // tablo hamlesi dışındakilerin (tekil denetim) ve tablo hamlesinin puanı
#endif
#if GEC3_PV
  int enH = -1, enC = -1, enC2 = -1, enC4 = -1, enP = -1, enA = -1; // alfayı yükselten son hamlenin geçmiş girdileri
#endif
  int turnBefore = pos->side;
  (void)turnBefore;
  Pos *child = &stk[ply + 1];
#if LMR2
  int ttAlma = ttMove && ((M_FLAGS(ttMove) & F_CAP) || M_PROMO(ttMove));
#endif

#if HIZ2
  for (int i = 0;; i++) {
    if (!uretildi && i == 1) { // tablo hamlesi yetmedi: kalanlar üretilir, tablo hamlesi başa alınır
      uretildi = 1;
      n = gen_moves(pos, moves, 0);
#if THREATHIST
      cur_thr = threat_bb[ply];
#endif
#if SIRA2
      sira_kur(pos);
#endif
#if GEC3_ALTI
      sr_ctx6 = ctx6;
#endif
      for (int k = 0; k < n; k++) scores[k] = score_move(pos, moves[k], ttMove, ply, ctx, counterMove, ctx2, ctx4);
      for (int k = 1; k < n; k++) if (moves[k] == ttMove) { moves[k] = moves[0]; moves[0] = ttMove; int t = scores[k]; scores[k] = scores[0]; scores[0] = t; break; }
    }
    if (i >= n) break;
    int bi;
    for (;;) {
      bi = en_buyuk(scores, i, n);
      int m = moves[bi];
#if ALMA2
      int esik = 0;
      if (scores[bi] >= 1000000 && m != ttMove && (M_FLAGS(m) & F_CAP)) {
        int kurban = (M_FLAGS(m) & F_EP) ? PAWN : (pos->board[M_TO(m)] & 7);
        esik = A4_ESIK - (A4_KURBAN * SEE_VAL[kurban] + caphist[cap_index(pos, m)] * 3 / 4) / 50;
        if (esik > 95) esik = 95;
      }
      if (scores[bi] < 1000000 || m == ttMove || M_PROMO(m) || see_ge(pos, m, esik)) break;
#else
      if (scores[bi] < 1000000 || m == ttMove || M_PROMO(m) || see_ge(pos, m, 0)) break;
#endif
      scores[bi] -= 2000000; // zararlı alma: sessizlerden sonraya
    }
#else
  for (int i = 0; i < n; i++) {
    int bi = en_buyuk(scores, i, n);
#endif
    if (bi != i) { int t = moves[i]; moves[i] = moves[bi]; moves[bi] = t; t = scores[i]; scores[i] = scores[bi]; scores[bi] = t; }
    int m = moves[i];
    if (skipM && m == skipM) continue;
    if (ply == 0) {
      if (n_multi_excl && in_list(multi_excl, n_multi_excl, m)) continue;
      if (n_root_excl && in_list(root_excl, n_root_excl, m)) continue;
    }
    erken_iste(pos, m);
#if THREATHIST
    cur_thr = threat_bb[ply]; // çocuk düğümler cur_thr'ı değiştirir
#endif
    int hIdx = hist_index(pos, m);
    int fl = M_FLAGS(m);
    int quiet = !(fl & F_CAP) && !M_PROMO(m);
    int mPc = pos->board[M_FROM(m)] & 15, mTo = M_TO(m);
    int cIdx = ctx >= 0 ? ctx + mPc * 64 + mTo : -1;
    int cIdx2 = ctx2 >= 0 ? ctx2 + mPc * 64 + mTo : -1, cIdx4 = ctx4 >= 0 ? ctx4 + mPc * 64 + mTo : -1;
    (void)cIdx2; (void)cIdx4;
    int capI = (fl & F_CAP) ? cap_index(pos, m) : -1;
#if GEC2
    int pIdx = quiet ? piyon_index(pos, mPc, mTo) : -1;
#endif
#if LMR2 || BUDA2 || GEC2
    int gec = !quiet ? (capI >= 0 ? caphist[capI] : 0) : (history_t[hIdx] * G4_ANA + (cIdx >= 0 ? cont_t[cIdx] : 0) * G4_C1
#if GEC2
      + (cIdx2 >= 0 ? cont_t[cIdx2] : 0) * G4_C2 + piyon_t[pIdx] * G4_PIYON + (cIdx4 >= 0 ? cont_t[cIdx4] : 0) * G4_C4
#endif
      ) / 64;
#endif
    int badSee = 0;
#if BUDA2
    // Eşikler aşağıda (yasallık ve şah çekme belli olunca)
#elif SEE_PRUNE
    if (!pvNode && !inCheck && depth <= 8 && legal > 0 && bestScore > -MATE + MAX_PLY && !M_PROMO(m))
      badSee = !see_ge(pos, m, quiet ? -SEE_Q * depth : -SEE_C * depth * depth);
#else
    if (!pvNode && !inCheck && depth <= 6 && legal > 0 && bestScore > -MATE + MAX_PLY) {
      if (quiet) {
        if ((pos->board[M_FROM(m)] & 7) > PAWN && depth <= 5)
          badSee = (PAWN_ATT[pos->side][mTo] & pos->bb[PC(PAWN, pos->side ^ 1)]) != 0;
      } else if (scores[i] < 0) badSee = depth <= 4;
    }
#endif
#if HISTPRUNE
    if (quiet && !pvNode && !inCheck && depth <= 3 && legal > 0 && bestScore > -MATE + MAX_PLY &&
        history_t[hIdx] + (cIdx >= 0 ? cont_t[cIdx] : 0) < -4000 * depth) continue;
#endif
    int ext = 0;
#if SINGULAR
    if (legal == 0 && m == ttMove && seOk) {
#if SE2
      int sBeta = seScore - (seTam ? (depth * SE4_PAY + 32) / 64 : depth * SE4_PAY / 32) - (ttPv && !pvNode ? depth / 2 : 0);
#else
      int sBeta = seScore - depth;
#endif
      int savedM[256], savedS[256];
      MEMCPY(savedM, moves, n * sizeof(int)); MEMCPY(savedS, scores, n * sizeof(int));
      skip_move[ply] = m;
      int sv = negamax((depth - 1) >> 1, sBeta - 1, sBeta, ply, 0, inCheck CUTA(cutNode));
      skip_move[ply] = 0;
      MEMCPY(moves, savedM, n * sizeof(int)); MEMCPY(scores, savedS, n * sizeof(int));
      pv_len[ply] = ply;
      if (s_stopped) return 0;
#if LMR4
      if (iabs(sv) < MATE - MAX_PLY) tekPuan = sv;
#endif
#if KUCUK4
      { int k = duz / 6; if (k > 12) k = 12; // güvenilmez değerlendirmede daha kolay, PV'ye yeni giren konumda daha zor
        if (sv < sBeta) ext = 1 + (sv < sBeta - (pvNode ? 180 + 48 * yeniPv : quiet ? SE4_IKI : SE4_IKI + 15) + k) + (sv < sBeta - (pvNode ? 300 + 56 * yeniPv : quiet ? SE4_UC : SE4_UC + 30) + k); }
      if (sv < sBeta) { }
      else if (sv >= beta && iabs(sv) < MATE - MAX_PLY && !inCheck && sv > staticEval) {
        int f = sv - staticEval; if (f > 128) f = 128;
        corr_update(pos, corr_cont(ply), f + corr_eski(staticEval - olcEval), depth / 2);
        return YUMUSAK ? (3 * sv + 2 * beta) / 5 : sv;
      }
#elif SE2
      if (sv < sBeta) ext = 1 + (sv < sBeta - (pvNode ? 180 : quiet ? SE4_IKI : SE4_IKI + 15)) + (sv < sBeta - (pvNode ? 300 : quiet ? SE4_UC : SE4_UC + 30)) - (!SAHSIZ && inCheck);
#else
      if (sv < sBeta) ext = 1 + (!pvNode && sv < sBeta - SE_DBL) - (!SAHSIZ && inCheck != 0); // şahta derinlik zaten bir artmıştı
#endif
      else if (sv >= beta && iabs(sv) < MATE - MAX_PLY) return YUMUSAK ? (3 * sv + 2 * beta) / 5 : sv; // tablo hamlesi olmadan da beta aşılıyor
      else if (seScore >= beta) ext = -2 - SE2;
#if SE2
      else if (cutNode) ext = -2;
#endif
      if (ext > 0 && ply >= 2 * s_rootd) ext = 0;
    }
#endif
    // Yasallık: şahta değilsek, şah hamlesi / geçerken alma / açmazlı taş dışındaki hamleler kesin yasal
    int made = 0;
    if (inCheck || (pos->board[M_FROM(m)] & 7) == KING || (fl & F_EP) || (pinned & BIT(M_FROM(m)))) {
      if (!make_move_lx(pos, child, m, 1)) continue;
      made = 1;
    }
    legal++;
    int givesCheck = made ? in_check(child) : gives_check(pos, m);
    if (givesCheck < 0) { make_move_lx(pos, child, m, 0); made = 1; givesCheck = in_check(child); }
#if LMR2 || BUDA2
    int r2 = 0;
    if (legal > 1) {
      r2 = LMR2_T[depth > 63 ? 63 : depth][legal > 63 ? 63 : legal];
      if (!improving) r2 += L2_IYI;
#if IYI2
      r2 -= iyi > 240 ? 720 : iyi < -70 ? -210 : iyi * 3;
#endif
      if (cutNode) r2 += L2_KESME + (ttMove ? 0 : L2_KESME_TT);
      if (pvNode) r2 -= L2_PV;
      if (ttPv) {
        r2 -= L2_IZ;
        if (ttHit && ttScore > alpha) r2 -= L2_IZ_PUAN;
        if (ttDepth >= depth) r2 -= L2_IZ_DER;
      }
      if (kesme_say[ply + 1] > 2) r2 += L2_COCUK;
      if (givesCheck) r2 -= L2_SAH;
      if (inCheck) r2 -= 1024;
      r2 -= duz * L2_DUZ;
#if LMR2
      if (ttAlma) r2 += L2_TTALMA;
#endif
#if LMR3
      if (bestMove) r2 += L3_ALFA; // PV'de alfa zaten yükseldi
      if (ttHit && ttFl != LOWER && ttScore <= alpha) r2 += L3_TTALT;
      if (!inCheck && quiet) { int f = alpha - staticEval; f = f > 90 ? 90 : f < -65 ? -65 : f; r2 += f * L3_FARK; }
#endif
      if (quiet) {
        if (m == killers[ply * 2] || m == killers[ply * 2 + 1]) r2 -= L2_KATIL;
        r2 -= gec * 128 / (LMR_HIST_DIV / 8);
      } else {
        r2 -= L2_ALMA + gec * 128 / (LMR_HIST_DIV / 8);
        if (scores[i] < 0) r2 += 512;
      }
    }
#endif
#if BUDA2
    if (ply > 0 && legal > 1 && bestScore > -MATE + MAX_PLY && !M_PROMO(m) && has_npm(pos, pos->side)) {
      int ld = depth - 1 - r2 / 1024; if (ld < 0) ld = 0; if (ld > depth) ld = depth;
      if (quiet) {
        if (!inCheck && !givesCheck) {
#if IYI2
          // Sınır, iyileşmeye göre yarısı ile tamamı arasında; iyi geçmiş bir-iki hamle hak kazandırır
          int oran = staticEval >= beta || iyi >= 60 ? 128 : iyi <= -60 ? 64 : 96 + iyi * 32 / 60;
          if (legal > ((B4_GEC0 + depth * depth * B4_GEC1 / 64) * oran >> 7) + gec / 14000 && !(pvNode && depth > 8)) continue;
#else
          if (legal > (B4_GEC0 + depth * depth * B4_GEC1 / 64) >> (improving ? 0 : 1) && !(pvNode && depth > 8)) continue;
#endif
          int f = staticEval + B2_FUT + B2_FUT_M * ld + gec / B2_FUT_G + (KUCUK4 ? duz / 2 : 0);
          if (ld <= B2_FUT_D && f <= alpha) { if (bestScore < f && iabs(bestScore) < MATE - MAX_PLY) bestScore = f; continue; }
        }
        if (ld <= B2_GEC_D && gec < -B2_GEC * depth) continue;
        if (ld <= 10 && !see_ge(pos, m, -B2_SEE_Q * ld * ld)) continue;
      } else {
        if (!inCheck && !givesCheck && ld <= 6 && scores[i] < 0) {
          int f = staticEval + B2_AFUT + B2_AFUT_M * ld + SEE_VAL[(fl & F_EP) ? PAWN : pos->board[mTo] & 7] + gec / 64;
          if (f <= alpha) continue;
        }
        if (depth <= 12 && scores[i] < 0 && !see_ge(pos, m, -B2_SEE_C * depth - gec / 64)) continue;
      }
    }
#else
    if (badSee && !givesCheck) continue;
    if (quiet && !pvNode && !inCheck && !givesCheck && depth <= 4 && legal > 1 && bestScore > -MATE + MAX_PLY &&
        legal > ((3 + depth * depth) >> (improving ? 0 : 1))) continue;
    if (quiet && !pvNode && !inCheck && !givesCheck && depth <= FUT_DEPTH && legal > 1 &&
        bestScore > -MATE + MAX_PLY && staticEval + FUT_BASE + FUT_MUL * depth <= alpha) continue;
#endif
    if (!made) make_move_lx(pos, child, m, 0);

    mv_pc[ply + 1] = (uint8_t)mPc;
    mv_to[ply + 1] = (uint8_t)mTo;
#if GEC2
    onc_h[ply + 1] = quiet ? hIdx : -1; onc_c[ply + 1] = cIdx; onc_p[ply + 1] = pIdx;
#endif
#if ONCEKI
    onc_c2[ply + 1] = cIdx2; onc_a[ply + 1] = capI; onc_sira[ply + 1] = legal; onc_tt[ply + 1] = m == ttMove;
#endif
#if LMR4
    yan_st[ply + 1] = (ply > 0 ? yan_st[ply] : 0) + (legal >= 4 ? log2_(legal) - 1 : 0);
    if (legal > 1) {
      // Tekil denetimde öbür hamleler tablo hamlesinin çok gerisinde kaldıysa kalanlar daha az derin aranır
      if (tekPuan < INF && ttPuan < INF && ttPuan - tekPuan > 150) { int f = (ttPuan - tekPuan - 150) * 4; r2 += f > 1800 ? 1800 : f; }
      if (!pvNode) r2 += 32 * (yan_st[ply + 1] > 24 ? 24 : yan_st[ply + 1]) - 96;
      if (hepsi && kesme_say[ply + 1] > 2) r2 += 400;
      if (hepsi && r2 > 0) r2 += r2 * 268 / (256 * depth + 286);
    }
#endif
    push_key(pos);
#if ROOTNODES
    double rootN0 = s_nodes;
#endif
    int score;
#if LMR2 || BUDA2 || GERIBAK || KES2
    azalt_st[ply + 1] = 0;
#endif
    if (legal == 1) {
#if LMR4_ILK
      int ilk = 0;
      if (!pvNode && ext <= 0 && depth >= 2) { // ilk hamle: azaltma ancak çok işaret birleşince
        int r = 200 * log2_(depth) + (quiet ? 1450 - gec / 8 : 940 - gec / 10) + (improving ? 0 : 300) - duz * 12;
        if (ttPv) r -= 850 + (ttDepth >= depth ? 1100 : 0);
        else if (cutNode) r += 1250 + (ttMove ? 0 : 2100);
        if (kesme_say[ply + 1] > 2) r += cutNode ? 1400 : 1650;
        if (m == ttMove) r -= 3000;
        ilk = (r >= 2650) + (r >= 5600);
      }
      ext -= ilk;
#endif
      score = -negamax(depth - 1 + ext, -beta, -alpha, ply + 1, 1, givesCheck CUTA(pvNode ? 0 : !cutNode));
    } else {
#if LMR2
#if LMR_GURULTU == 1 && SMP
      if (smp_threads > 1) r2 += (((int)(long long)s_nodes + s_tid * 23) & 127) - 64;
#elif LMR_GURULTU == 2 && SMP
      if (s_tid) { static const int G[4] = {48, -96, 96, -48}; r2 += G[s_tid & 3]; }
#endif
      int nd = depth - 1, rd = nd;
      if (depth >= 2) {
        rd = nd - (r2 > 0 ? r2 / 1024 : r2 <= -1024 && ttPv ? -1 : 0);
        if (rd < 1) rd = 1;
        if (rd > nd + 1) rd = nd + 1;
      }
      azalt_st[ply + 1] = nd - rd > 0 ? nd - rd : 0;
      score = -negamax(rd, -alpha - 1, -alpha, ply + 1, 1, givesCheck CUTA(rd < nd || !cutNode));
      azalt_st[ply + 1] = 0;
      if (score > alpha && rd < nd) {
        if (ply > 0) { if (score > bestScore + L2_DERIN + 2 * nd) nd++; else if (score < bestScore + L2_SIG) nd--; }
        if (nd > rd) score = -negamax(nd, -alpha - 1, -alpha, ply + 1, 1, givesCheck CUTA(!cutNode));
#if LMR3
        if (quiet && !s_stopped) {
          int b = score > alpha ? L4_ARTI : -L4_EKSI;
          if (cIdx >= 0) upd_cont(cIdx, b);
          if (cIdx2 >= 0) upd_cont(cIdx2, b);
        }
#endif
      }
      if (score > alpha && score < beta) score = -negamax(nd, -beta, -alpha, ply + 1, 1, givesCheck CUTA(0));
#else
      int r = 0;
      if (depth >= 3 && legal > 1 && !inCheck && !givesCheck && (quiet || scores[i] < 0)) {
        r = LMR_T[depth > 63 ? 63 : depth][legal > 63 ? 63 : legal];
        if (pvNode) r--;
        if (!improving) r++;
        if (m == killers[ply * 2] || m == killers[ply * 2 + 1]) r--;
#if CONTSUM
        if (quiet) r -= (history_t[hIdx] + (cIdx >= 0 ? cont_t[cIdx] : 0) + (cIdx2 >= 0 ? cont_t[cIdx2] : 0) + (cIdx4 >= 0 ? cont_t[cIdx4] : 0)) / LMR_HIST_DIV;
#elif GEC2
        if (quiet) r -= gec / LMR_HIST_DIV;
#else
        if (quiet) r -= (history_t[hIdx] + (cIdx >= 0 ? cont_t[cIdx] : 0)) / LMR_HIST_DIV;
#endif
        if (r < 0) r = 0;
        if (r > depth - 2) r = depth - 2;
      }
#if BUDA2 || GERIBAK || KES2
      azalt_st[ply + 1] = r;
#endif
      score = -negamax(depth - 1 - r, -alpha - 1, -alpha, ply + 1, 1, givesCheck CUTA(r > 0 || !cutNode));
#if BUDA2 || GERIBAK || KES2
      azalt_st[ply + 1] = 0;
#endif
#if LMRDS
      if (score > alpha && r > 0) {
        int nd = depth - 1;
        if (score > bestScore + 50 + 2 * nd) nd++;
        else if (score < bestScore + 9) nd--;
        if (nd > depth - 1 - r) score = -negamax(nd, -alpha - 1, -alpha, ply + 1, 1, givesCheck CUTA(!cutNode));
      }
#else
      if (score > alpha && r > 0) score = -negamax(depth - 1, -alpha - 1, -alpha, ply + 1, 1, givesCheck CUTA(!cutNode));
#endif
      if (score > alpha && score < beta) score = -negamax(depth - 1, -beta, -alpha, ply + 1, 1, givesCheck CUTA(0));
#endif
    }
    sp--;
#if ROOTNODES
    if (ply == 0) root_nodes[M_FROM(m) * 64 + M_TO(m)] += s_nodes - rootN0;
#endif
    if (s_stopped) return 0;
#if LMR4
    if (legal == 1 && m == ttMove && iabs(score) < MATE - MAX_PLY) ttPuan = score;
#endif

    if (score > bestScore) {
      bestScore = score;
#if !TT_KORU
      bestMove = m;
#endif
      if (score > alpha) {
        bestMove = m;
#if KOK
        if (ply == 0) kok_puan = score;
#endif
#if TM2
        if (ply == 0 && legal > 1) bm_changes++;
#endif
        alpha = score;
#if GEC3_PV
        enH = quiet ? hIdx : -1; enC = cIdx; enC2 = cIdx2; enC4 = cIdx4; enP = pIdx; enA = capI;
#endif
        int base = ply * MAX_PLY;
        pv_table[base + ply] = m;
        int cl = pv_len[ply + 1];
        for (int k = ply + 1; k < cl; k++) pv_table[base + k] = pv_table[(ply + 1) * MAX_PLY + k];
        pv_len[ply] = cl;
        if (score >= beta) {
#if LMR2 || BUDA2 || GERIBAK || KES2
          if (!skipM) kesme_say[ply]++;
#endif
          if (quiet) {
            if (killers[ply * 2] != m) { killers[ply * 2 + 1] = killers[ply * 2]; killers[ply * 2] = m; }
#if HISTLIN
            int bonus = 17 * depth; if (bonus > 225) bonus = 225;
#elif GEC2
            int bonus = G2_BONUS * (depth + (KUCUK3 && !inCheck && staticEval <= bestScore)) - 4; if (bonus > G2_BONUS_MAX) bonus = G2_BONUS_MAX;
#else
            int bonus = depth * depth; if (bonus > 400) bonus = 400;
#endif
            upd_hist(hIdx, bonus);
#if GEC2
            upd_piyon(pIdx, bonus);
            if (cIdx >= 0) upd_cont(cIdx, bonus);
            if (cIdx2 >= 0) upd_cont(cIdx2, bonus);
            if (cIdx4 >= 0) upd_cont(cIdx4, bonus / 2);
#if GEC3_ALTI
            if (ctx6 >= 0) upd_cont(ctx6 + mPc * 64 + mTo, bonus / 2);
#endif
#if GEC3_KOKE
            upd_koke(ply, m, bonus);
            for (int t = 0; ply < KOKE_N && t < triedN; t++) upd_koke(ply, (tried_q[ply][t] >> 6 & 63) | (tried_q[ply][t] & 63) << 6, -(bonus * G4_CEZA / (64 + 4 * t)));
#endif
            for (int t = 0; t < triedN; t++) {
              int mal = -(bonus * G4_CEZA / (64 + 4 * t)); // geç denenen hamlenin cezası azalır
              upd_hist(tried_q[ply][t], mal); upd_piyon(tried_p[ply][t], mal);
              if (tried_c[ply][t] >= 0) upd_cont(tried_c[ply][t], mal);
              if (tried_c2[ply][t] >= 0) upd_cont(tried_c2[ply][t], mal);
              if (tried_c4[ply][t] >= 0) upd_cont(tried_c4[ply][t], mal / 2);
#if GEC3_ALTI
              if (ctx6 >= 0) upd_cont(ctx6 + (tried_p[ply][t] & 1023), mal / 2);
#endif
            }
#else
            for (int t = 0; t < triedN; t++) upd_hist(tried_q[ply][t], -bonus);
#endif
            if (prevPc) counter_t[prevPc * 64 + mv_to[ply]] = m;
#if CONTSUM
            {
              int sm = (cIdx >= 0 ? cont_t[cIdx] : 0) + (cIdx2 >= 0 ? cont_t[cIdx2] : 0) + (cIdx4 >= 0 ? cont_t[cIdx4] : 0);
              if (cIdx >= 0) upd_cont_sum(cIdx, bonus, sm);
              if (cIdx2 >= 0) upd_cont_sum(cIdx2, bonus, sm);
              if (cIdx4 >= 0) upd_cont_sum(cIdx4, bonus / 2, sm);
              for (int t = 0; t < triedN; t++) {
                int a = tried_c[ply][t], b2 = tried_c2[ply][t], b4 = tried_c4[ply][t];
                int ts = (a >= 0 ? cont_t[a] : 0) + (b2 >= 0 ? cont_t[b2] : 0) + (b4 >= 0 ? cont_t[b4] : 0);
                if (a >= 0) upd_cont_sum(a, -bonus, ts);
                if (b2 >= 0) upd_cont_sum(b2, -bonus, ts);
                if (b4 >= 0) upd_cont_sum(b4, -bonus / 2, ts);
              }
            }
#elif !GEC2
            if (cIdx >= 0) upd_cont(cIdx, bonus);
            for (int t = 0; t < triedN; t++) if (tried_c[ply][t] >= 0) upd_cont(tried_c[ply][t], -bonus);
#endif
          }
#if GEC2
          int cb = G2_BONUS * (depth + (KUCUK3 && !inCheck && staticEval <= bestScore)) - 4; if (cb > G2_BONUS_MAX) cb = G2_BONUS_MAX;
#else
          int cb = depth * depth; if (cb > 400) cb = 400;
#endif
          if (capI >= 0) upd_cap(capI, cb);
          for (int t = 0; t < capN; t++) upd_cap(tried_cap[ply][t], -cb);
          break;
        }
#if ARASONUC && SMP && TT_KUME
        if (smp_threads > 1 && m != ttMove && !skipM && !(ply == 0 && n_multi_excl)) {
          int h; TTE *w = tt_probe(TT_ANAHTAR(pos), &h);
          if (!h || depth >= w->depth || w->pad != tt_gen) {
            w->key = k32; w->move = m; w->pad = tt_gen; w->depth = (int8_t)(depth > 100 ? 100 : depth);
            w->score = (i16)(score > MATE - MAX_PLY ? score + ply : score < -MATE + MAX_PLY ? score - ply : score);
            w->flag = (uint8_t)(LOWER | (TT_PV ? 4 : 0)); w->eval = (i16)(rawEval == -INF ? NO_EVAL : rawEval);
          }
        }
#endif
      }
    }
#if GEC2
    if (quiet && triedN < 64) tried_p[ply][triedN] = pIdx;
#endif
#if CONTSUM || GEC2
    if (quiet && triedN < 64) { tried_c2[ply][triedN] = cIdx2; tried_c4[ply][triedN] = cIdx4; tried_c[ply][triedN] = cIdx; tried_q[ply][triedN++] = hIdx; }
#else
    if (quiet && triedN < 64) { tried_c[ply][triedN] = cIdx; tried_q[ply][triedN++] = hIdx; }
#endif
    else if (capI >= 0 && capN < 32) tried_cap[ply][capN++] = capI;
  }

  if (legal == 0) {
    if (skipM) return alpha;
    if (ply == 0) return 0;
    return inCheck ? -MATE + ply : 0;
  }
#if GEC3_PV
  // PV'de alfayı yükselten ama beta'yı geçmeyen en iyi hamle de öğretir (beta kesmesi yukarıda öğrendi)
  if (bestMove && bestScore < beta && !skipM) {
    int b = G2_BONUS * depth - 4; if (b > G2_BONUS_MAX) b = G2_BONUS_MAX;
    if (enH >= 0) {
      upd_hist(enH, b); upd_piyon(enP, b);
      if (enC >= 0) upd_cont(enC, b);
      if (enC2 >= 0) upd_cont(enC2, b);
      if (enC4 >= 0) upd_cont(enC4, b / 2);
#if GEC3_KOKE
      upd_koke(ply, bestMove, b);
#endif
      for (int t = 0; t < triedN; t++) {
        if (tried_p[ply][t] == enP && tried_q[ply][t] == enH) continue;
        int mal = -(b * G4_CEZA / (64 + 4 * t));
        upd_hist(tried_q[ply][t], mal); upd_piyon(tried_p[ply][t], mal);
        if (tried_c[ply][t] >= 0) upd_cont(tried_c[ply][t], mal);
        if (tried_c2[ply][t] >= 0) upd_cont(tried_c2[ply][t], mal);
      }
    }
    if (enA >= 0) upd_cap(enA, b);
    for (int t = 0; t < capN; t++) if (tried_cap[ply][t] != enA) upd_cap(tried_cap[ply][t], -b);
  }
#endif
#if ONCEKI
  if (ply > 0 && !skipM) {
    if (bestScore <= alphaOrig) {
      if (cutNode || pvNode) { // kesme beklenirken hiçbir cevap yetmedi: önceki hamle iyiymiş, ne kadar şaşırttıysa o kadar ödül
        if (onc_h[ply] >= 0) {
          int k = 88 + (onc_sira[ply] > 13 ? 229 : 17 * onc_sira[ply]) + (onc_tt[ply] ? 110 : 0);
          if (!inCheck && bestScore <= staticEval - 80) k += 144;
          if (eval_stack[ply - 1] > -INF && bestScore <= -eval_stack[ply - 1] - 110) k += 306;
          int t = 14 * depth; if (t > 170) t = 170;
          int b = t * k / 128; if (b > 800) b = 800;
          upd_hist(onc_h[ply], b); upd_piyon(onc_p[ply], b);
          if (onc_c[ply] >= 0) upd_cont(onc_c[ply], t);
        } else if (onc_a[ply] >= 0) { int b = 4 * depth; if (b > 52) b = 52; upd_cap(onc_a[ply], b); }
      }
    } else if (onc_h[ply] >= 0 && onc_sira[ply] == 1) { // rakibin ilk denediği sessiz hamle çürütüldü
      int b = 6 * depth - 3; if (b > 58) b = 58;
      if (onc_c[ply] >= 0) upd_cont(onc_c[ply], -b);
      if (onc_c2[ply] >= 0) upd_cont(onc_c2[ply], -b);
    }
  }
#elif GEC2
  // Hiçbir cevap alfayı geçemedi: rakibin buraya getiren sessiz hamlesi iyiymiş
  if (bestScore <= alphaOrig && ply > 0 && !skipM && onc_h[ply] >= 0) {
    int b = G2_ONCEKI * depth; if (b > 160) b = 160;
    upd_hist(onc_h[ply], b); upd_piyon(onc_p[ply], b);
    if (onc_c[ply] >= 0) upd_cont(onc_c[ply], b);
  }
#endif
#if CORRHIST
  if (!inCheck && !skipM && (bestMove == 0 || (!(M_FLAGS(bestMove) & F_CAP) && !M_PROMO(bestMove))) &&
      !(bestScore >= beta && bestScore <= staticEval) && !(bestScore <= alphaOrig && bestScore >= staticEval) &&
      iabs(bestScore) < MATE - MAX_PLY) {
    int fark = bestScore - staticEval;
    fark = fark > 128 ? 128 : fark < -128 ? -128 : fark;
    corr_update(pos, corr_cont(ply), fark + corr_eski(staticEval - olcEval), depth);
#if CORR2
    { i16 *c4 = corr_cont4(ply); if (c4) corr_step(c4, (fark + corr_eski(staticEval - olcEval)) * 256, depth + 1 < 16 ? depth + 1 : 16); }
#endif
  }
#endif
#if YUMUSAK
  if (ply > 0 && bestScore > beta && iabs(bestScore) < MATE - MAX_PLY && iabs(beta) < MATE - MAX_PLY) bestScore = (bestScore * depth + beta) / (depth + 1);
#endif
#if KUCUK4
  if (bestScore <= alphaOrig && ply > 0 && legal > 2 && iz_st[ply - 1]) ttPv = 1;
#endif
  int stored = bestScore;
  if (stored > MATE - MAX_PLY) stored += ply; else if (stored < -MATE + MAX_PLY) stored -= ply;
#if TT_KUME
  int ayni; e = tt_probe(TT_ANAHTAR(pos), &ayni); // çocuklar kümeyi değiştirmiş olabilir
  if (!skipM && (!ayni || depth + 3 >= e->depth || e->pad != tt_gen || (bestScore > alphaOrig && bestScore < beta))) {
#else
  if (!skipM && (e->depth < 0 || e->key != k32 || depth >= e->depth || e->pad != tt_gen)) {
#endif
#if TT_KORU
    if (bestMove || e->depth < 0 || e->key != k32) e->move = bestMove;
#else
    e->move = bestMove;
#endif
    e->key = k32; e->score = (i16)stored; e->pad = tt_gen;
    e->depth = (int8_t)(depth > 100 ? 100 : depth);
    e->flag = bestScore <= alphaOrig ? UPPER : bestScore >= beta ? LOWER : EXACT;
#if TT_PV
    if (ttPv) e->flag |= 4;
#endif
    e->eval = (i16)(rawEval == -INF ? NO_EVAL : rawEval);
  }
  return bestScore;
}

// Kök arama. Dönüş: en iyi hamle (0 = yasal hamle yok). Bilgi satırları host_info ile bildirilir.
static TLS int s_last_depth, s_best_score;
// Kökte eskitme: önceki aramadan kalan geçmişin ağırlığı azalır
static void cont_eskit(void) {
#if KOK
  for (int i = 0; i < 16 * 64 * 16 * 64; i++) cont_t[i] -= cont_t[i] / 4;
#else
  for (int i = 0; i < 16 * 64 * 16 * 64; i++) cont_t[i] >>= 2;
#endif
}
static int search_root(const Pos *root, double movetime, int maxDepth, double maxNodes, int multipv) {
  stk[0] = *root;
  root_sp = sp;
  if (s_tid == 0 && !(SMP_HATA && smp_threads > 1)) tt_gen++; // SMP_HATA: yardımcılar başlamadan smp_snapshot artırır
  s_nodes = 0; s_stopped = 0; s_completed = 0;
  s_start = host_now();
  s_deadline = s_start + movetime;
  s_node_limit = maxNodes > 0 ? maxNodes : 1e18;
  MEMSET(killers, 0, sizeof killers);
#if KOK
  for (int i = 0; i < HIST_N; i++) history_t[i] -= history_t[i] / 4;
#if GEC3_KOKE
  MEMSET(koke_t, 0, sizeof koke_t);
#endif
#else
  for (int i = 0; i < HIST_N; i++) history_t[i] >>= 2;
#endif
#if !CONT_ORTAK
  cont_eskit(); // ortak tabloyu cv_search bir kez eskitir
#endif
  mv_pc[0] = 0;
  int legalM[256], nl = 0, all[256];
  int n = gen_moves(root, all, 0);
  Pos t;
  for (int i = 0; i < n; i++) if (make_move(root, &t, all[i]) && !in_list(root_excl, n_root_excl, all[i])) legalM[nl++] = all[i];
  s_last_depth = 0; s_best_score = 0;
  if (nl == 0) return 0;
  int lines = multipv < 1 ? 1 : multipv > nl ? nl : multipv;
  int bestmove = legalM[0], prevScore = 0;
#if ROOTNODES
  MEMSET(root_nodes, 0, sizeof root_nodes);
#endif
#if TMNODES
  int stableDepths = 0, lastBest = 0;
#endif
#if TM2
  int pvStab = 0, evStab = 0, tmLastBest = 0, tmAvg = tm_prev_valid ? tm_prev_score : 0, tmHave = 0;
#if SURE_OY && SMP
  oyVerdi = 0;
#endif
#endif
#if KOK2
  int kOrt = 0, kVar = 0, kPuanSabit = 0, kHamSabit = 0, kSonHam = 0; // puan ortalaması; puan ve hamle kaç derinliktir oynamıyor
#endif
  for (int depth = 1 + (s_tid & 1); depth <= maxDepth && depth < MAX_PLY - 8; depth++) {
    n_multi_excl = 0;
#if SINGULAR
    s_rootd = depth;
#endif
#if TM2
    bm_changes = 0;
#endif
    for (int k = 0; k < lines; k++) {
      int alpha = -INF, beta = INF, delta = (KOK ? KOK_PEN : 20) + (s_tid & 7) * PENCERE_SMP, tasma = 0;
      int useWindow = k == 0 && lines == 1 && depth >= 5 && iabs(prevScore) < MATE - 400;
#if KOK2
      if (useWindow) {
        int g = kOrt * kOrt / 20000, d = kPuanSabit < kHamSabit ? kPuanSabit : kHamSabit;
        delta += (g > 30 ? 30 : g) - (d > 5 ? 5 : d);
        alpha = kOrt - delta; beta = kOrt + delta;
      }
#else
      if (useWindow) { alpha = prevScore - delta; if (alpha < -INF) alpha = -INF; beta = prevScore + delta; if (beta > INF) beta = INF; }
#endif
      int score = 0;
#if KOK
      int tasanHam = 0, tasanPuan = 0; // üstten taşan hamle: yeniden arama bitmeden süre dolarsa oynanır
#endif
      for (;;) {
        score = negamax(KOK && depth - tasma > 0 ? depth - tasma : depth, alpha, beta, 0, 0, -1 CUTA(0));
        if (s_stopped) break;
        if (!useWindow || (score > alpha && score < beta)) break;
#if KOK
        tasanHam = score >= beta && pv_len[0] > 0 ? pv_table[0] : 0; tasanPuan = score;
#endif
#if KOK2
        if (score <= alpha) { tasma = 0; beta = (3 * alpha + beta) / 4; if (beta <= alpha) beta = alpha + 1; alpha = score - delta; if (alpha < -INF) alpha = -INF; }
        else { if (tasma < 3) tasma++; if (beta - delta > alpha) alpha = beta - delta; beta = score + delta; if (beta > INF) beta = INF; }
#else
        if (score <= alpha) { tasma = 0; beta = (alpha + beta) >> 1; alpha -= delta; if (alpha < -INF) alpha = -INF; }
        else { if (tasma < 3) tasma++; beta += delta; if (beta > INF) beta = INF; }
#endif
        delta += delta >> 1;
        if (delta > 500) { alpha = -INF; beta = INF; }
      }
#if KOK
      if (s_stopped) {
        if (lines > 1) break;
        if (pv_len[0] == 0) { if (tasanHam) { bestmove = tasanHam; s_best_score = tasanPuan; if (SMP_HATA) move_uci(tasanHam, pv_text); } break; } // devam yolu hamleyle uyuşsun
        score = kok_puan;
#if SMP_HATA
        // Yarım derinlikte alfayı geçen tek hamle mat oluyorsa öbür hamleler henüz denenmemiştir: önceki derinliğin sonucu geçerli
        if (score < -MATE + MAX_PLY && s_completed >= 1) break;
#endif
      }
#else
      if (s_stopped) break;
#endif
      int len = pv_len[0];
      if (len == 0) break;
      int move = pv_table[0];
      multi_excl[n_multi_excl++] = move;
      if (k == 0) { bestmove = move; prevScore = score; s_best_score = score; }
      // PV metni
      int pos_ = 0;
      for (int i = 0; i < len && pos_ < 4000; i++) { char mb[8]; move_uci(pv_table[i], mb); if (i) pv_text[pos_++] = ' '; for (int j = 0; mb[j]; j++) pv_text[pos_++] = mb[j]; }
      pv_text[pos_] = 0;
      double el = host_now() - s_start; if (el < 1) el = 1;
      int isMate = 0, val = score;
      if (score > MATE - MAX_PLY) { isMate = 1; val = (MATE - score + 1) / 2; }
      else if (score < -MATE + MAX_PLY) { isMate = 1; val = -((MATE + score + 1) / 2); }
      if (s_tid == 0) host_info(depth, k + 1, isMate, val, s_nodes, el, pos_);
      if (k == 0 && lines == 1 && score > MATE - MAX_PLY && depth >= 2 * (MATE - score) + 4 && !s_stopped) {
        s_completed = depth; s_last_depth = depth;
        return in_list(legalM, nl, bestmove) ? bestmove : legalM[0];
      }
    }
    if (s_stopped) break;
    s_completed = depth; s_last_depth = depth;
#if KOK2
    if (kVar && iabs(s_best_score - kOrt) < 12) kPuanSabit++; else kPuanSabit = 0;
    if (kVar && bestmove == kSonHam) kHamSabit++; else kHamSabit = 0;
    kOrt = kVar ? (kOrt + s_best_score) / 2 : s_best_score; kSonHam = bestmove; kVar = 1;
#endif
    if (host_now() >= (s_deadline < ext_deadline ? s_deadline : ext_deadline) || s_nodes >= s_node_limit || ext_stop) break;
#if TMNODES
    if (bestmove == lastBest) stableDepths++; else { stableDepths = 0; lastBest = bestmove; }
    if (s_tid == 0 && ext_soft_ms > 0) {
      double soft = ext_soft_ms;
      if (depth >= 8 && s_nodes > 0) {
        double frac = root_nodes[M_FROM(bestmove) * 64 + M_TO(bestmove)] / s_nodes;
        double ns = (1.5 - frac) * 1.35; if (ns < 0.6) ns = 0.6; if (ns > 1.9) ns = 1.9;
        static const double STAB[5] = {1.5, 1.2, 1.05, 0.95, 0.85};
        soft *= ns * STAB[stableDepths < 4 ? stableDepths : 4];
      }
      if (host_now() - s_start >= soft) break;
    }
#elif TM2
    if (s_tid == 0 || SURE_OY) {
      // Çarpanlar Reckless'in yayımlanmış süre yönetimi biçiminde (kendi yazımımız): kararlıysa erken, kararsızsa geç dur
      if (tmHave && iabs(s_best_score - tmAvg) < KARAR_ESIK) evStab++; else evStab = 0;
      tmAvg = tmHave ? (tmAvg + s_best_score) / 2 : s_best_score;
      if (tmHave && bestmove == tmLastBest) pvStab++; else pvStab = 0;
      tmLastBest = bestmove; tmHave = 1;
      if (ext_soft_ms > 0) {
        double frac = s_nodes > 0 ? root_nodes[M_FROM(bestmove) * 64 + M_TO(bestmove)] / s_nodes : 0.5;
        double fN = 3.18 - 2.65 * frac; if (fN < 0.55) fN = 0.55;
        double diff = tm_prev_valid ? (double)(tm_prev_score - s_best_score) : 0;
        double fT = 0.74 + KARAR_EGIM / 1000.0 * diff; if (fT < 0.72) fT = 0.72; if (fT > 1.40) fT = 1.40;
        double fP = 1.29 - 0.044 * pvStab; if (fP < 0.72) fP = 0.72;
        double fE = 1.27 - 0.042 * evStab; if (fE < 0.86) fE = 0.86;
        static const double L1P[9] = {0, 0.223, 0.405, 0.560, 0.693, 0.811, 0.916, 1.012, 1.099}; // log(1 + 0.25·k)
        double fB = 1.15 + L1P[bm_changes < 8 ? bm_changes : 8];
        double mult = fN * fT * fP * fE * fB; if (mult > TM_UST) mult = TM_UST;
#if SURE_OY && SMP
        if (smp_threads > 1) sure_oyu(host_now() - smp_basla >= ext_soft_ms * mult, 1);
        else
#endif
        if (host_now() - s_start >= ext_soft_ms * mult) break;
      }
#if SURE_OY && SMP
      if (__atomic_load_n(&smp_abort, __ATOMIC_ACQUIRE)) break;
#endif
    }
#else
    if (s_tid == 0 && ext_soft_ms > 0 && host_now() - s_start >= ext_soft_ms) break;
#endif
  }
#if TM2
  if (s_tid == 0 && s_completed >= 1) { tm_prev_score = s_best_score; tm_prev_valid = 1; }
#endif
  if (!in_list(legalM, nl, bestmove)) bestmove = legalM[0];
  return bestmove;
}

// ------------------------------------------------------------------ Dış arayüz (WebAssembly dışa aktarımları)
static char io_buf[16384];
static Pos root_pos;
static int initialized = 0;

API char *cv_io(void) { return io_buf; }
API char *cv_pv(void) { return pv_text; }
API int cv_init(void) {
  if (initialized) return 1;
#ifdef PARAMS_RUNTIME
  hp_refresh();
#endif
  init_attacks(); init_zobrist();
#if TEKRAR
  guguk_kur();
#endif
#if NNUE_THR
  th_init();
#endif
  for (int s = 0; s < 64; s++) CASTLE_MASK[s] = 15;
  CASTLE_MASK[4] &= ~3; CASTLE_MASK[0] &= ~2; CASTLE_MASK[7] &= ~1;
  CASTLE_MASK[60] &= ~12; CASTLE_MASK[56] &= ~8; CASTLE_MASK[63] &= ~4;
  kpk_build();
#if LMR2 || BUDA2
  lmr2_kur();
#endif
  search_clear();
  initialized = 1;
  return 1;
}
API void cv_clear(void) { search_clear(); MEMSET(ph_table, 0, sizeof(PawnEntry) << PH_BITS); }

// io_buf: "FEN|hamle1 hamle2 ..." → kök konum + oyun geçmişi (tekrar tespiti için)
API int cv_set_position(void) {
  char *s = io_buf, *bar = s;
  while (*bar && *bar != '|') bar++;
  char save = *bar; *bar = 0;
  Pos p;
  if (!parse_fen(&p, s)) { *bar = save; return 0; }
  *bar = save;
  sp = 0;
  if (save == '|') {
    char *c = bar + 1;
    while (*c) {
      while (*c == ' ') c++;
      if (!*c) break;
      int m = parse_move(&p, c);
      if (!m) return 0;
      Pos q;
      make_move(&p, &q, m);
      if (sp < 2048) keys[sp++] = p.key;
      p = q;
      while (*c && *c != ' ') c++;
    }
  }
  root_pos = p;
  return 1;
}

#if SMP
#if OYLAMA
// Her iş parçacığının tamamladığı son derinliğin sonucu (yardımcılar bitirirken yazar, ana iş parçacığı hepsi durunca okur)
typedef struct { int hamle, puan, derinlik; char pv[4096]; } SmpSonuc;
static SmpSonuc smp_sonuc[SMP_TD_MAX];
static void smp_sonuc_yaz(int hamle) {
  SmpSonuc *r = &smp_sonuc[s_tid];
  r->hamle = hamle; r->puan = s_best_score; r->derinlik = s_completed;
  MEMCPY(r->pv, pv_text, sizeof r->pv);
}
/** Oylama: her iş parçacığı hamlesine (puan − en düşük puan + 10) · derinlik kadar oy verir; en çok oyu alan hamleyi
 *  en derin arayan iş parçacığı kazanır. Mat bulan varsa oy sayılmaz: en kısa mat (ya da en geç mat olma) seçilir. */
static int smp_oyla(void) {
  int enAz = INF, enIyi = 0;
  for (int i = 0; i < smp_threads; i++) if (smp_sonuc[i].derinlik > 0 && smp_sonuc[i].puan < enAz) enAz = smp_sonuc[i].puan;
  if (smp_sonuc[0].derinlik <= 0) return 0;
  long long enOy = -1;
  int mat = iabs(smp_sonuc[0].puan) > MATE - MAX_PLY;
  for (int i = 0; i < smp_threads; i++) {
    const SmpSonuc *r = &smp_sonuc[i], *b = &smp_sonuc[enIyi];
    if (r->derinlik <= 0 || !r->hamle) continue;
    if (r->puan > MATE - MAX_PLY || mat) {
      if (r->puan > b->puan && (r->puan > MATE - MAX_PLY || r->derinlik >= b->derinlik)) { enIyi = i; mat = 1; }
      continue;
    }
    long long oy = 0;
    for (int j = 0; j < smp_threads; j++)
      if (smp_sonuc[j].derinlik > 0 && smp_sonuc[j].hamle == r->hamle) oy += (long long)(smp_sonuc[j].puan - enAz + 10) * smp_sonuc[j].derinlik;
    if (oy > enOy || (oy == enOy && r->derinlik > b->derinlik)) { enOy = oy; enIyi = i; }
  }
  return enIyi;
}
#endif
// Yardımcı iş parçacığının bir araması: ana iş parçacığının kök geçmişini kopyalar, durdurulana dek arar.
static void smp_helper_search(int tid) {
  s_tid = tid;
  td = &td_all[tid];
#if NN_FINNY
  nn_fin = &nn_fin_all[tid];
#endif
  ph_table = ph_all[tid];
  for (int i = 0; i < smp_sp; i++) keys[i] = smp_keys[i];
  sp = smp_sp;
  n_root_excl = smp_n_excl;
  for (int i = 0; i < smp_n_excl; i++) root_excl[i] = smp_excl[i];
  int hamle = search_root(&root_pos, 1e18, smp_maxdepth, 0, 1);
#if SURE_OY
  if (!__atomic_load_n(&smp_abort, __ATOMIC_ACQUIRE)) sure_oyu(1, ext_soft_ms > 0); // kendiliğinden bitti (mat, en büyük derinlik): bekleyecek işi yok
#endif
#if OYLAMA
  smp_sonuc_yaz(hamle);
#else
  (void)hamle;
#endif
}
static void smp_snapshot(int maxDepth) {
#if SURE_OY
  smp_basla = host_now(); __atomic_store_n(&smp_oy, 0, __ATOMIC_SEQ_CST);
#endif
#if SMP_HATA
  tt_gen++;
#endif
  for (int i = 0; i < sp; i++) smp_keys[i] = keys[i];
  smp_sp = sp; smp_maxdepth = maxDepth;
  smp_n_excl = n_root_excl;
  for (int i = 0; i < n_root_excl; i++) smp_excl[i] = root_excl[i];
  __atomic_store_n(&smp_abort, 0, __ATOMIC_SEQ_CST);
}
#ifdef __wasm__
// WebAssembly: yardımcılar ayrı Worker'larda aynı (paylaşımlı) belleği kullanan örneklerdir. smp_gen artınca
// uyanır (Atomics.wait), cv_helper() ile arar; bitince smp_running azalır.
static int smp_gen = 0, smp_running = 0;
static void smp_start(int maxDepth) {
  smp_snapshot(maxDepth);
  __atomic_store_n(&smp_running, smp_threads - 1, __ATOMIC_SEQ_CST);
  __atomic_fetch_add(&smp_gen, 1, __ATOMIC_SEQ_CST);
  __builtin_wasm_memory_atomic_notify(&smp_gen, (unsigned)(smp_threads - 1));
}
static void smp_finish(void) {
  __atomic_store_n(&smp_abort, 1, __ATOMIC_SEQ_CST);
  // Yardımcılar normalde milisaniyeler içinde durur; biri takılırsa ana iş parçacığı sonsuza dek beklemesin
  for (long spin = 0; __atomic_load_n(&smp_running, __ATOMIC_SEQ_CST) > 0 && spin < 400000000L; spin++) { }
  __atomic_store_n(&smp_running, 0, __ATOMIC_SEQ_CST);
  __atomic_store_n(&smp_abort, 0, __ATOMIC_SEQ_CST);
}
API int *cv_smp_gen(void) { return &smp_gen; }
API void cv_helper(int tid) { smp_helper_search(tid); __atomic_fetch_sub(&smp_running, 1, __ATOMIC_SEQ_CST); }
// Her örnek (iş parçacığı) için kendi TLS bloğu ve yığını: tid 0 = ana. Bloklar sabit alanda (malloc yok).
#define SMP_MAX SMP_TD_MAX
#define SMP_TLS (64 << 10)
#define SMP_STACK (1 << 20)
extern void __wasm_init_tls(void *);
static uint8_t smp_tls_area[SMP_MAX][SMP_TLS] __attribute__((aligned(64)));
static uint8_t smp_stacks[SMP_MAX][SMP_STACK] __attribute__((aligned(16)));
API int cv_tls_ok(void) { return __builtin_wasm_tls_size() <= SMP_TLS; }
API int cv_smp_max(void) { return SMP_MAX; }
API uint8_t *cv_stack_top(int tid) { return smp_stacks[tid] + SMP_STACK; }
API void cv_thread_tls(int tid) { __wasm_init_tls(smp_tls_area[tid]); }
#else
#include <pthread.h>
static pthread_t smp_th[16];
static int smp_ids[16];
static void *smp_thread_main(void *a) { smp_helper_search(*(int *)a); return 0; }
static void smp_start(int maxDepth) {
  smp_snapshot(maxDepth);
  for (int i = 1; i < smp_threads; i++) { smp_ids[i] = i; pthread_create(&smp_th[i], 0, smp_thread_main, &smp_ids[i]); }
}
static void smp_finish(void) {
  __atomic_store_n(&smp_abort, 1, __ATOMIC_SEQ_CST);
  for (int i = 1; i < smp_threads; i++) pthread_join(smp_th[i], 0);
  __atomic_store_n(&smp_abort, 0, __ATOMIC_SEQ_CST);
}
#endif
API void cv_set_threads(int n) {
  smp_threads = n < 1 ? 1 : n > SMP_TD_MAX ? SMP_TD_MAX : n;
#if SMP_HATA
  if (smp_threads > smp_enCok) smp_enCok = smp_threads;
#endif
}
#else
API void cv_set_threads(int n) { (void)n; }
#endif

// io_buf: kökte aranmayacak hamleler (UCI, boşlukla). Dönüş: derinlik; en iyi hamle io_buf'a yazılır.
API int cv_search(double movetime, int maxDepth, double maxNodes, int multipv) {
  contempt_side = root_pos.side;
  n_root_excl = 0;
  char *c = io_buf;
  while (*c) {
    while (*c == ' ') c++;
    if (!*c) break;
    int m = parse_move(&root_pos, c);
    if (m && n_root_excl < 256) root_excl[n_root_excl++] = m;
    while (*c && *c != ' ') c++;
  }
  int base_sp = sp;
#if CONT_ORTAK
  cont_eskit(); // yardımcılar başlamadan, bir kez
#endif
#if SMP
  if (smp_threads > 1) smp_start(maxDepth);
#endif
  int best = search_root(&root_pos, movetime, maxDepth, maxNodes, multipv);
#if SMP
  if (smp_threads > 1) smp_finish();
#if OYLAMA
  if (smp_threads > 1 && multipv <= 1 && best) {
    smp_sonuc_yaz(best);
    int k = smp_oyla();
    if (k) { // ana iş parçacığından farklı sonuç: hamle, puan ve devam yolu birlikte değişir, arayüze son bir bilgi satırı gider
      const SmpSonuc *r = &smp_sonuc[k];
      best = r->hamle; s_best_score = r->puan; s_last_depth = r->derinlik;
#if SURE_OY && TM2
      tm_prev_score = s_best_score; // sonraki hamlenin süresi oynanan hamlenin puanına bakar
#endif
      MEMCPY(pv_text, r->pv, sizeof r->pv);
      int v = r->puan, mat = iabs(v) > MATE - MAX_PLY, len = 0;
      while (pv_text[len]) len++;
      if (mat) v = v > 0 ? (MATE - v + 1) / 2 : -((MATE + v + 1) / 2);
      double el = host_now() - s_start;
      host_info(r->derinlik, 1, mat, v, s_nodes, el < 1 ? 1 : el, len);
    }
  }
#endif
#endif
  sp = base_sp;
  if (best) move_uci(best, io_buf); else io_buf[0] = 0;
  return s_last_depth;
}
API double cv_nodes(void) { return s_nodes; }
API int cv_eval(void) { return hce_eval(&root_pos); }
API int cv_eval_net(void) { return nnue_on ? NN_DEGER(&root_pos) : hce_eval(&root_pos); }
API int cv_in_check(void) { return in_check(&root_pos); }
// io_buf'a yasal hamleleri yazar; dönüş sayıları
API int cv_legal(void) {
  int mv[256], n = gen_moves(&root_pos, mv, 0), k = 0, pos_ = 0;
  Pos t;
  for (int i = 0; i < n; i++) if (make_move(&root_pos, &t, mv[i])) {
    char b[8]; move_uci(mv[i], b);
    if (k) io_buf[pos_++] = ' ';
    for (int j = 0; b[j]; j++) io_buf[pos_++] = b[j];
    k++;
  }
  io_buf[pos_] = 0;
  return k;
}
static double perft_rec(Pos *p, int d) {
  int mv[256], n = gen_moves(p, mv, 0);
  double total = 0;
  Pos q;
  for (int i = 0; i < n; i++) { if (!make_move(p, &q, mv[i])) continue; total += d <= 1 ? 1 : perft_rec(&q, d - 1); }
  return total;
}
API double cv_perft(int d) { return perft_rec(&root_pos, d); }
// NNUE: ağ baytları cv_net_buf() adresine yazılır, cv_net_load(uzunluk) çağrılır; 0 = HCE'ye dön
#if NNUE_ACT == 2
static uint8_t net_buf[128 + 2 * (NNUE_IN * NNUE_H + NNUE_H) + KT_BYTES + NN_THR_BYTES]; // çok katmanlı ağ: katmanlar ayrı bir bölüm
#else
static uint8_t net_buf[2 * (NNUE_IN * NNUE_H + NNUE_H + NNUE_OUT * 2 * NNUE_H) + 4 * NNUE_OUT + 128 + NN_THR_BYTES];
#endif
API uint8_t *cv_net_buf(void) { return net_buf; }
// Ağı verilen bellekten yükler (tehdit ağırlıkları yerinde kullanılır: bellek program boyunca durmalı)
static int net_load_from(const uint8_t *buf, int len) {
#if NNUE_THR
  if (th_dim != NNUE_THR) return 0; // derleme başka bir tehdit tanımı için
#endif
  int ok = nnue_load(buf, len);
  if (ok) { nnue_refresh(&root_pos); MEMSET(ec_key, 0, sizeof ec_key); }
  return ok;
}
API int cv_net_load(int len) {
  if (len <= 0) { nnue_on = 0; return 1; }
  return net_load_from(net_buf, len);
}
API int cv_net_size(void) { return (int)sizeof net_buf; }
