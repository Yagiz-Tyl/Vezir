# Motor

C ile yazılmış satranç motoru. Aynı kaynak hem yerel program (UCI) hem WebAssembly olarak derlenir.

- **Arama:** bitboard hamle üretimi, PVS, boş hamle, LMR/LMP, SEE budaması, tekil uzatma, düzeltme tabloları.
- **Sinir ağı (NNUE):** (768 × 10 şah kovası + 53.564 tehdit girdisi → 1024) × 2 → 16 → 32 → 1, 8 çıkış kovası; tamsayı ve SIMD ile hesaplanır.
- **Çok çekirdek:** 12 iş parçacığına kadar; son hamleyi bütün iş parçacıkları oylar.

## Derleme

```bash
cengine/build-uci.sh                         # yerel motor: dist/vezir-uci (varsa mingw ile Windows .exe)
cengine/uci-dene.sh cengine/dist/vezir-uci   # deneme: sabit konumlarda toplam düğüm sayısı
cengine/build.sh cengine/nets/<ağ>.nnue      # WebAssembly motoru (bot ve testler kullanır)
```

`vezir-uci`, Cute Chess ve BanksiaGUI gibi UCI arayüzlerine eklenir.

## Dosyalar

| Dosya | İş |
|---|---|
| `engine.c`, `search.h` | Hamle üretimi ve arama |
| `nnue.h`, `katman.h`, `tehdit.h` | Sinir ağı |
| `hce.h`, `kpk.h`, `params*.h` | Ağsız, el yapımı değerlendirme |
| `ayar.h` | Otomatik ayarlanan arama sayıları |
| `uci.c` | UCI arayüzü |
| `wasm-engine.mjs`, `make-module.mjs` | WebAssembly sürümünün JavaScript tarafı |
| `datagen.*`, `train.c`, `texel.c` | Eğitim verisi üretimi ve ilk ağların eğiticisi |
| `nets/` | Güncel ağ (eskileri git geçmişinde) |
| `*-test.c`, `smpmatch.c`, `cli.c` | Denetim ve ölçüm programları |
