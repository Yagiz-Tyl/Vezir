<p align="center">
  <a href="https://lichess.org/@/VezirBOT"><img src=".github/gorsel/vezir-banner.svg" alt="Vezir: a chess engine written from scratch" width="100%"></a>
</p>

<p align="center"><b>English</b> · <a href="README.tr.md">Türkçe</a></p>

Vezir ("vizier", the Turkish name for the chess queen) is a chess engine written from scratch: it looks at a position and tries to find the best move. It is written in C and judges positions with a neural network we train. It plays on Lichess as **[VezirBOT](https://lichess.org/@/VezirBOT)**.

<p>
  <a href="https://lichess.org/@/VezirBOT"><img alt="Lichess bullet rating" src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Flichess.org%2Fapi%2Fuser%2FVezirBOT&query=%24.perfs.bullet.rating&label=bullet&color=1d4fa3&logo=lichess&logoColor=white&style=flat-square"></a>
  <a href="https://lichess.org/@/VezirBOT"><img alt="Lichess blitz rating" src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Flichess.org%2Fapi%2Fuser%2FVezirBOT&query=%24.perfs.blitz.rating&label=blitz&color=1d4fa3&logo=lichess&logoColor=white&style=flat-square"></a>
  <a href="https://lichess.org/@/VezirBOT"><img alt="Lichess rapid rating" src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Flichess.org%2Fapi%2Fuser%2FVezirBOT&query=%24.perfs.rapid.rating&label=rapid&color=1d4fa3&logo=lichess&logoColor=white&style=flat-square"></a>
</p>

## Play against it

[Challenge VezirBOT on Lichess](https://lichess.org/?user=VezirBOT#friend). It is online while our computer is on. For team and tournament invites, message [VezirDEV](https://lichess.org/@/VezirDEV).

## How it got stronger

Every change is measured by playing hundreds, if needed thousands, of games against the previous version. The full list is in [the measurements page](notlar/olcumler.md) (in Turkish).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/gorsel/elo-en-koyu.svg">
  <img src=".github/gorsel/elo-en-acik.svg" alt="Chart of the biggest strength gains; the numbers are on the measurements page" width="100%">
</picture>

## What is where

| Folder | Contents |
|---|---|
| [`cengine/`](cengine) | **The engine itself** (C) and its neural network |
| [`bot/`](bot) | The bot that plays the engine on Lichess |
| [`src/`](src) | Chess rules, opening book and the first JavaScript engine |
| [`tools/`](tools) | Engine matches, network training and analysis tools |
| [`tests/`](tests) | Automated tests |
| [`notlar/`](notlar) | Measurement results |
| [`blog/`](blog), [`docs/`](docs) | The development blog: sources and the generated site |

## License

**All rights reserved.** The code is published so it can be read; it is not open source. It may not be copied, modified, distributed or used without written permission: [LICENSE](LICENSE).

**Data attribution.** The network in `cengine/nets/` (and earlier networks with `leela` or `bt4` in their names) was produced from Leela Chess Zero training data: [test80-2024](https://huggingface.co/datasets/linrock/test80-2024), rescored with Stockfish, and the part of it relabeled with the BT4 network, [test80-bt4-relabel](https://huggingface.co/datasets/xushawn/test80-bt4-relabel). The data is available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) and [DbCL 1.0](https://opendatacommons.org/licenses/dbcl/1-0/); the license above does not cover it.

Contact: yagizztuylu@gmail.com
