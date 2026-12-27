<p align="center">
  <a href="https://lichess.org/@/VezirBOT"><img src=".github/gorsel/vezir-banner.svg" alt="Vezir: sıfırdan yazılmış satranç motoru" width="100%"></a>
</p>

<p align="center"><a href="README.md">English</a> · <b>Türkçe</b></p>

Vezir, sıfırdan yazılmış bir satranç motorudur: bir konuma bakar ve en iyi hamleyi bulmaya çalışır. C diliyle yazıldı; konumları eğittiğimiz bir sinir ağıyla değerlendirir. Lichess'te **[VezirBOT](https://lichess.org/@/VezirBOT)** adıyla oynar.

<p>
  <a href="https://lichess.org/@/VezirBOT"><img alt="Lichess bullet puanı" src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Flichess.org%2Fapi%2Fuser%2FVezirBOT&query=%24.perfs.bullet.rating&label=bullet&color=1d4fa3&logo=lichess&logoColor=white&style=flat-square"></a>
  <a href="https://lichess.org/@/VezirBOT"><img alt="Lichess blitz puanı" src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Flichess.org%2Fapi%2Fuser%2FVezirBOT&query=%24.perfs.blitz.rating&label=blitz&color=1d4fa3&logo=lichess&logoColor=white&style=flat-square"></a>
  <a href="https://lichess.org/@/VezirBOT"><img alt="Lichess rapid puanı" src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Flichess.org%2Fapi%2Fuser%2FVezirBOT&query=%24.perfs.rapid.rating&label=rapid&color=1d4fa3&logo=lichess&logoColor=white&style=flat-square"></a>
</p>

## Vezir'le oyna

[Lichess'te VezirBOT'a meydan oku](https://lichess.org/?user=VezirBOT#friend). Bot bilgisayarımız açıkken çevrimiçidir. Takım ve turnuva davetleri için [VezirDEV](https://lichess.org/@/VezirDEV) hesabına yaz.

## Nasıl güçlendi

Her değişiklik eski sürüme karşı yüzlerce, gerekirse binlerce oyun oynatılarak ölçülür. Bütün adımlar ve tutmayan fikirler: [ölçümler](notlar/olcumler.md).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/gorsel/elo-tr-koyu.svg">
  <img src=".github/gorsel/elo-tr-acik.svg" alt="En büyük güç adımlarının grafiği; sayılar ölçümler sayfasında" width="100%">
</picture>

## Neyin nerede olduğu

| Klasör | İçinde ne var |
|---|---|
| [`cengine/`](cengine) | **Motorun kendisi** (C) ve sinir ağı |
| [`bot/`](bot) | Motoru Lichess'te oynatan bot |
| [`src/`](src) | Satranç kuralları, açılış kitabı ve ilk JavaScript motoru |
| [`tools/`](tools) | Motor maçları, ağ eğitimi ve analiz araçları |
| [`tests/`](tests) | Otomatik testler |
| [`notlar/`](notlar) | Ölçüm sonuçları |
| [`blog/`](blog), [`docs/`](docs) | Geliştirme blogu: yazıların kaynağı ve üretilen site |

## Lisans

**Tüm hakları saklıdır.** Kod okunabilsin diye yayınlandı; açık kaynak değildir. Yazılı izin olmadan kopyalanamaz, değiştirilemez, dağıtılamaz ve kullanılamaz: [LICENSE](LICENSE).

**Veri atfı.** `cengine/nets/` içindeki ağ (ve önceki sürümlerde adında `leela` ya da `bt4` geçen ağlar) Leela Chess Zero projesinin eğitim verisinden üretildi: Stockfish ile yeniden puanlanmış [test80-2024](https://huggingface.co/datasets/linrock/test80-2024) ve BT4 ağıyla yeniden puanlanmış bölümü [test80-bt4-relabel](https://huggingface.co/datasets/xushawn/test80-bt4-relabel). Veri [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) ve [DbCL 1.0](https://opendatacommons.org/licenses/dbcl/1-0/) ile yayımlanmıştır; yukarıdaki lisans bu veriyi kapsamaz.

İletişim: yagizztuylu@gmail.com
