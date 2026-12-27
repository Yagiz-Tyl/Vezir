# Lichess botu

Motoru Lichess'te [VezirBOT](https://lichess.org/@/VezirBOT) olarak oynatır: davetleri kabul eder, süresini planlar, rakibin süresinde düşünür, açılışta usta oyunlarına, oyun sonunda Lichess tablolarına bakar.

- `lichess-bot.ts`: botun kendisi. `online-data.ts`: açılış ve oyun sonu sorguları.
- `fake-*.test.mjs`: botu sahte bir Lichess sunucusuna karşı dener.
- `windows/`: Windows başlatıcıları ve kullanım kılavuzu (`BENIOKU.txt`). `Botu-Baslat.command`: Mac başlatıcısı.

```bash
npm install
cengine/build.sh cengine/nets/<ağ>.nnue   # önce motor
npm run bot:build                         # bot/lichess-bot.mjs
npm run bot:test                          # sahte sunucuyla denemeler
```
