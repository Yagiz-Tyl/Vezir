<p align="center">
  <a href="https://lichess.org/@/VezirBOT"><img src=".github/gorsel/vezir-banner.svg" alt="Vezir: sıfırdan yazılmış satranç motoru" width="100%"></a>
</p>

<p align="center">
  <a href="https://lichess.org/@/VezirBOT"><img alt="Lichess bullet puanı" src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Flichess.org%2Fapi%2Fuser%2FVezirBOT&query=%24.perfs.bullet.rating&label=bullet&color=1d4fa3&logo=lichess&logoColor=white&style=flat-square"></a>
  <a href="https://lichess.org/@/VezirBOT"><img alt="Lichess blitz puanı" src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Flichess.org%2Fapi%2Fuser%2FVezirBOT&query=%24.perfs.blitz.rating&label=blitz&color=1d4fa3&logo=lichess&logoColor=white&style=flat-square"></a>
  <a href="https://lichess.org/@/VezirBOT"><img alt="Lichess rapid puanı" src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Flichess.org%2Fapi%2Fuser%2FVezirBOT&query=%24.perfs.rapid.rating&label=rapid&color=1d4fa3&logo=lichess&logoColor=white&style=flat-square"></a>
  <img alt="Dil: C" src="https://img.shields.io/badge/motor-C-c39338?style=flat-square">
  <a href="LICENSE"><img alt="Lisans: tüm hakları saklıdır" src="https://img.shields.io/badge/lisans-t%C3%BCm%20haklar%C4%B1%20sakl%C4%B1d%C4%B1r-6e7781?style=flat-square"></a>
</p>

<p align="center"><b>Türkçe</b> · <a href="README.en.md">English</a></p>

Vezir, C ile sıfırdan yazılmış ve konumları kendi eğittiğimiz bir sinir ağıyla (NNUE) değerlendiren bir satranç motorudur. Aynı kod hem yerel program hem WebAssembly olarak derlenir. Lichess'te **[VezirBOT](https://lichess.org/@/VezirBOT)** adıyla oynar ve davetleri kabul eder; takım ve turnuva davetleri için **[VezirDEV](https://lichess.org/@/VezirDEV)** hesabına yazılabilir.

## Öne çıkanlar

- **Arama:** bitboard hamle üretimi, PVS, null move, LMR/LMP, SEE budaması, tekil uzatma ve düzeltme tabloları. Hamle üretimi perft ile birebir doğrulanır.
- **Sinir ağı:** 10 şah kovası, 53.564 tehdit girdisi, 1024 gizli nöron ve 8 çıkış kovası; tamsayı ve SIMD ile hesaplanır.
- **Çok çekirdek:** Lazy SMP ile 12 iş parçacığına kadar; son hamleyi bütün iş parçacıkları oylar.
- **UCI:** Windows, macOS ve Linux'ta çalışır; Cute Chess, BanksiaGUI ve fastchess gibi arayüzlere bağlanır.
- **Lichess botu:** rakibin süresinde düşünür, süresini planlar, oyun sonu tablolarını ve usta oyunlarını kullanır.
- **Ölçülmeyen girmez:** her motor değişikliği yüzlerce, gerekirse binlerce oyunluk SPRT maçıyla sınanır.

## Güç gelişimi

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/gorsel/elo-tr-koyu.svg">
  <img src=".github/gorsel/elo-tr-acik.svg" alt="Ölçülen güç adımları grafiği; sayılar aşağıdaki tabloda" width="100%">
</picture>

<details>
<summary><b>Tablo: her adım nasıl ölçüldü</b></summary>

| Adım | Elo farkı | Ölçüm |
|---|---|---|
| JavaScript'ten C/WebAssembly'ye | **+253 ± 47** | 201 oyun, hamle başına 100 ms |
| İlk sinir ağı | **+115 ± 55** | el yapımı değerlendirmeye karşı, 100 oyun |
| 2 iş parçacığı (Lazy SMP) | **+83** | tek iş parçacığına karşı, 166 oyun |
| İkinci ağ (8 M konum) | **+68 ± 29** | SPRT, 317 oyun |
| Yeni süre yönetimi | **+159 ± 49** | SPRT, 140 oyun, 1+0,1 |
| Üçüncü ağ (143,6 M konum) | **+178 ± 53** | SPRT |
| 512 nöronlu ağ (177,7 M konum) | **+47,8 ± 24,3** | SPRT, 373 oyun |
| 4 yerine 11 iş parçacığı | **+46,6 ± 23,7** | SPRT, 255 oyun |
| 512 ağ, Leela verisiyle | **+64,0 ± 18,8** | SPRT, 686 oyun, 5+0,05; 1,55 milyar konum, GPU |
| 1024 nöron, 8 çıkış kovası | **+85,2 ± 21,1** | SPRT, 524 oyun, 5+0,05 |
| Dört aylık Leela verisi | **+19,4 ± 10,3** | SPRT, 1688 oyun, 5+0,05 |
| Şah kovaları | **+31,8 ± 13,7** | SPRT, 996 oyun, 5+0,05 |
| Tehdit girdileri | **+47,4 ± 16,4** | SPRT, 686 oyun, 5+0,05 |
| Hız paketi | **+40,5 ± 14,0** | SPRT, 758 oyun, 8+0,08; büyük bellek sayfaları, önceden okuma, profille derleme |
| Tekil uzatma | **+68,5 ± 16,7** | SPRT, 442 oyun, 10+0,1 |
| Düzeltme tabloları | **+15,8 ± 9,2** | SPRT, 1652 oyun, 8+0,08 |
| İş parçacığı oylaması | **+22,4 ± 11,4** | SPRT, 1086 oyun, 4 iş parçacığı, 4+0,04 |
| BT4 ile puanlanmış veri | **+11,2 ± 7,5** | SPRT, 2744 oyun, 8+0,08 |

Aksi yazmıyorsa rakip, Vezir'in bir önceki sürümüdür. Erken biten SPRT'lerde tahmin biraz yüksek çıkabilir. Tutmayan fikirler de [notlar](notlar/README.md) klasöründe durur.

</details>

## Nasıl çalışır

```mermaid
flowchart LR
  LC[(Leela açık verisi)] --> BL[GPU eğitimi<br/>bullet] --> AG[NNUE ağı]
  SP[(Kendi oyunları)] --> TR[Kendi eğiticimiz<br/>train.c] --> AG
  AG --> E[C motoru<br/>arama + değerlendirme]
  E --> UCI[UCI programı<br/>Windows · macOS · Linux]
  E --> W[WebAssembly]
  UCI --> BOT[Lichess botu]
  W --> BOT
  E --> GT{SPRT testi} -- geçerse --> E
```

İlk ağlar motorun kendi oyunlarından üretilen yüz milyonlarca konumla, C ile yazılmış kendi eğiticimizle eğitildi. Güncel ağ (`cv-nnue-1024kt-bt4`) Leela Chess Zero'nun açık verisinden, ekran kartında [bullet](https://github.com/jw1912/bullet) ile eğitildi.

## Klasörler

| Klasör | İçerik |
|---|---|
| [`cengine/`](cengine) | C motoru, UCI arayüzü, veri üretimi, ağ eğiticisi ve ağlar (`nets/`) |
| [`bot/`](bot) | Lichess botu, sahte Lichess sunucusuyla testleri, Windows başlatıcıları |
| [`src/`](src) | Satranç kuralları, ilk JavaScript motoru ve açılış kitabı (TypeScript) |
| [`tools/`](tools) | SPRT gece testi, motor maçları, GPU eğitimi, kayıp analizi |
| [`tests/`](tests) | Birim testleri |
| [`notlar/`](notlar/README.md) | Ölçüm sonuçları, maç raporları, araştırma notları |

<details>
<summary><b>Geliştirme komutları</b></summary>

```bash
npm install
npm test                   # birim testleri
npm run bot:test           # bot, sahte Lichess sunucusuna karşı
cengine/build.sh           # WebAssembly motoru
cengine/build-uci.sh       # yerel UCI motoru
node tools/elo-grafigi.mjs # yukarıdaki grafiği tablodan yeniden üretir
```

</details>

## Veri atfı

`cengine/nets/` içindeki adında `leela` ya da `bt4` geçen ağlar, Leela Chess Zero projesinin eğitim verisinden (Stockfish ile yeniden puanlanmış [test80-2024](https://huggingface.co/datasets/linrock/test80-2024) seti) üretilmiştir. Bu veri [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) ve [DbCL 1.0](https://opendatacommons.org/licenses/dbcl/1-0/) ile yayımlanmıştır. `cv-nnue-1024kt-bt4`'ün son turları aynı verinin BT4 ağıyla yeniden puanlanmış bölümünü ([test80-bt4-relabel](https://huggingface.co/datasets/xushawn/test80-bt4-relabel), ODbL) kullanır. Aşağıdaki lisans bu veriyi kapsamaz.

## Lisans

**Tüm hakları saklıdır.** Kod okunabilsin diye yayınlanmıştır; açık kaynak değildir. Yazılı izin olmadan kopyalanamaz, değiştirilemez, dağıtılamaz ve kullanılamaz. Ayrıntı: [LICENSE](LICENSE).
