"""CIKTI'daki sahneleri 3b/*.webp'ye, sitedeki küçük Paşaları blog/pasa/'ya yazar."""
import os, sys
from PIL import Image
BURA = os.path.dirname(os.path.abspath(__file__)); C, I = os.environ['CIKTI'], os.environ['PASA_IFADE']
S = os.path.join(BURA, '..', '..', 'pasa'); os.makedirs(S, exist_ok=True)
for ad in ('01', '02', '03', '04', '05', '06', 's01'):
    f = os.path.join(C, ad + '.png')
    if os.path.exists(f): Image.open(f).save(os.path.join(BURA, ad + '.webp'), quality=90, alpha_quality=95, method=6)
def yaz(im, ad, w, q=84):
    im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS); im.save(os.path.join(S, ad), quality=q, method=6) if ad.endswith('webp') else im.save(os.path.join(S, ad), optimize=True)
# yüzler: "Paşa der ki" notlarının yuvarlak portresi (40 px, 3x ekran için 132)
for ad, (x, y, w) in dict(memnun=(56, 160, 200), dusunuyor=(64, 158, 200), sasirmis=(53, 160, 200), kutluyor=(82, 158, 200)).items():
    yaz(Image.open(os.path.join(I, f'pasa-{ad}.png')).crop((x, y, x + w, y + w)), f'yuz-{ad}.webp', 132)
f = os.path.join(C, 'kemer.png')
if os.path.exists(f): im = Image.open(f); yaz(im.crop(im.getbbox()), 'kemer.webp', 1000, 86)
f = os.path.join(C, 'boy.png')
if os.path.exists(f):
    im = Image.open(f); im = im.crop(im.getbbox()); yaz(im, 'boy.webp', 200)
    k = round(im.width * 0.72); x = (im.width - k) // 2; y = round(im.height * 0.13)
    z = Image.new('RGBA', (k, k), (16, 34, 77, 255)); z.alpha_composite(im.crop((x, y, x + k, y + k))); yaz(z, 'favicon.png', 96)
