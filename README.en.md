<p align="center">
  <a href="https://lichess.org/@/VezirBOT"><img src=".github/gorsel/vezir-banner.svg" alt="Vezir: a chess engine written from scratch" width="100%"></a>
</p>

<p align="center">
  <a href="https://lichess.org/@/VezirBOT"><img alt="Lichess bullet rating" src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Flichess.org%2Fapi%2Fuser%2FVezirBOT&query=%24.perfs.bullet.rating&label=bullet&color=1d4fa3&logo=lichess&logoColor=white&style=flat-square"></a>
  <a href="https://lichess.org/@/VezirBOT"><img alt="Lichess blitz rating" src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Flichess.org%2Fapi%2Fuser%2FVezirBOT&query=%24.perfs.blitz.rating&label=blitz&color=1d4fa3&logo=lichess&logoColor=white&style=flat-square"></a>
  <a href="https://lichess.org/@/VezirBOT"><img alt="Lichess rapid rating" src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Flichess.org%2Fapi%2Fuser%2FVezirBOT&query=%24.perfs.rapid.rating&label=rapid&color=1d4fa3&logo=lichess&logoColor=white&style=flat-square"></a>
  <img alt="Language: C" src="https://img.shields.io/badge/engine-C-c39338?style=flat-square">
  <a href="LICENSE"><img alt="License: all rights reserved" src="https://img.shields.io/badge/license-all%20rights%20reserved-6e7781?style=flat-square"></a>
</p>

<p align="center"><a href="README.md">Türkçe</a> · <b>English</b></p>

Vezir ("vizier", the Turkish name for the chess queen) is a chess engine written from scratch in C that evaluates positions with a neural network we train ourselves (NNUE). The same code compiles to a native program and to WebAssembly. It plays on Lichess as **[VezirBOT](https://lichess.org/@/VezirBOT)** and accepts challenges; for team and tournament invites, message **[VezirDEV](https://lichess.org/@/VezirDEV)**.

## Highlights

- **Search:** bitboard move generation, PVS, null move, LMR/LMP, SEE pruning, singular extensions and correction history. Move generation matches perft exactly.
- **Neural network:** 10 king buckets, 53,564 threat inputs, 1024 hidden neurons and 8 output buckets, computed with integer SIMD.
- **Multi-core:** Lazy SMP with up to 12 threads; all threads vote on the final move.
- **UCI:** runs on Windows, macOS and Linux with Cute Chess, BanksiaGUI, fastchess and similar tools.
- **Lichess bot:** thinks on the opponent's time, plans its clock, uses endgame tablebases and master games.
- **Nothing goes in unmeasured:** every engine change is tested with SPRT matches of hundreds, if needed thousands, of games.

## Strength over time

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/gorsel/elo-en-koyu.svg">
  <img src=".github/gorsel/elo-en-acik.svg" alt="Chart of measured strength gains; the numbers are in the table below" width="100%">
</picture>

<details>
<summary><b>Table: how each step was measured</b></summary>

| Step | Elo gain | Measurement |
|---|---|---|
| JavaScript to C/WebAssembly | **+253 ± 47** | 201 games, 100 ms per move |
| First neural network | **+115 ± 55** | vs hand-written evaluation, 100 games |
| 2 threads (Lazy SMP) | **+83** | vs one thread, 166 games |
| Second network (8 M positions) | **+68 ± 29** | SPRT, 317 games |
| New time management | **+159 ± 49** | SPRT, 140 games, 1+0.1 |
| Third network (143.6 M positions) | **+178 ± 53** | SPRT |
| 512-neuron network (177.7 M) | **+47.8 ± 24.3** | SPRT, 373 games |
| 11 threads instead of 4 | **+46.6 ± 23.7** | SPRT, 255 games |
| 512 network on Leela data | **+64.0 ± 18.8** | SPRT, 686 games, 5+0.05; 1.55 billion positions, GPU |
| 1024 neurons, 8 output buckets | **+85.2 ± 21.1** | SPRT, 524 games, 5+0.05 |
| Four months of Leela data | **+19.4 ± 10.3** | SPRT, 1688 games, 5+0.05 |
| King buckets | **+31.8 ± 13.7** | SPRT, 996 games, 5+0.05 |
| Threat inputs | **+47.4 ± 16.4** | SPRT, 686 games, 5+0.05 |
| Speed package | **+40.5 ± 14.0** | SPRT, 758 games, 8+0.08; huge pages, prefetching, PGO build |
| Singular extensions | **+68.5 ± 16.7** | SPRT, 442 games, 10+0.1 |
| Correction history | **+15.8 ± 9.2** | SPRT, 1652 games, 8+0.08 |
| Thread voting | **+22.4 ± 11.4** | SPRT, 1086 games, 4 threads, 4+0.04 |
| Data relabeled with BT4 | **+11.2 ± 7.5** | SPRT, 2744 games, 8+0.08 |

Unless noted, the opponent is the previous version of Vezir. SPRT matches that stop early tend to overestimate the gain a little. Ideas that did not work are written down too, in [notlar](notlar/README.md) (Turkish).

</details>

## How it works

```mermaid
flowchart LR
  LC[(Open Leela data)] --> BL[GPU training<br/>bullet] --> AG[NNUE network]
  SP[(Self-play games)] --> TR[Our own trainer<br/>train.c] --> AG
  AG --> E[C engine<br/>search + evaluation]
  E --> UCI[UCI program<br/>Windows · macOS · Linux]
  E --> W[WebAssembly]
  UCI --> BOT[Lichess bot]
  W --> BOT
  E --> GT{SPRT test} -- if it passes --> E
```

The first networks were trained on hundreds of millions of positions from the engine's own games, with our own trainer written in C. The current one (`cv-nnue-1024kt-bt4`) was trained on open Leela Chess Zero data, on a GPU with [bullet](https://github.com/jw1912/bullet).

## Folders

| Folder | Contents |
|---|---|
| [`cengine/`](cengine) | C engine, UCI interface, data generation, network trainer and networks (`nets/`) |
| [`bot/`](bot) | Lichess bot, its tests against a fake Lichess server, Windows launchers |
| [`src/`](src) | Chess rules, the first JavaScript engine and the opening book (TypeScript) |
| [`tools/`](tools) | Overnight SPRT testing, engine matches, GPU training, loss analysis |
| [`tests/`](tests) | Unit tests |
| [`notlar/`](notlar/README.md) | Measurements, match reports and research notes (Turkish) |

## Data attribution

The networks in `cengine/nets/` with `leela` or `bt4` in their name were produced from Leela Chess Zero training data (the [test80-2024](https://huggingface.co/datasets/linrock/test80-2024) set, rescored with Stockfish), made available under the [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) and the [DbCL 1.0](https://opendatacommons.org/licenses/dbcl/1-0/). The final epochs of `cv-nnue-1024kt-bt4` used a part of the same data relabeled with the BT4 network ([test80-bt4-relabel](https://huggingface.co/datasets/xushawn/test80-bt4-relabel), ODbL). The license below does not cover this data.

## License

**All rights reserved.** The code is published so that it can be read; it is not open source. It may not be copied, modified, distributed or used without written permission. See [LICENSE](LICENSE).
