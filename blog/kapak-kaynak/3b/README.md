# 3B kapak katmanı

Kapaklardaki Paşa ve eşyalar Blender'da (Python `bpy` paketi, Cycles) çizilir; kâğıt, yazı ve çerçeve `../kapak-NN.js`'te kalır. Böylece TR ve EN kapak aynı görüntüyü kullanır.

```
pip install bpy numpy scipy pillow          # Python 3.13
export PASA_MODEL=<asıl GLB klasörü>  PASA_IFADE=<ifade PNG klasörü>  CIKTI=/tmp/k3b
python hazirla.py <asıl ifade klasörü>      # bir kez: modelleri seyreltir, ifade görsellerinin kenarını temizler
python sahneler.py 01 02 03 04 05 06 s01 kemer boy
python paketle.py                           # CIKTI/*.png → 3b/*.webp + blog/pasa/ (sitedeki küçük Paşalar)
```

Hızlı deneme: `OLCEK=0.5 ORNEK=16`. 3B modeller büyük olduğu ve yayılmaması gerektiği için repoda durmaz (proje dosyaları: `meshy-vezir-pasa/`).

Hangi model: yayındaki kapaklar `meshy-vezir-pasa/ham/` ile çizildi (sarık beyaz, dört ifade görseliyle aynı ton). `modeller-tam/` içindeki düzeltilmiş model de çalışır ama sarığı krem; krem kâğıtta siliniyor ve ifadelerle tutmuyor. Paşa'yı arkadan ya da yandan gösteren bir sahne gerekirse onu kullan.
