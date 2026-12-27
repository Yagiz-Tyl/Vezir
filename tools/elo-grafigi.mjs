// notlar/olcumler.md tablosundan README grafiğini üretir: en az 50 Elo getiren adımlar (açık ve koyu tema SVG'leri).
//   node tools/elo-grafigi.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const TEMA = {
  acik: { yuzey: '#ffffff', yazi: '#1f2328', soluk: '#59636e', cizgi: '#d8dee4', cubuk: '#1d4fa3', hata: '#1f2328' },
  koyu: { yuzey: '#0d1117', yazi: '#f0f6fc', soluk: '#9198a1', cizgi: '#30363d', cubuk: '#5b8def', hata: '#f0f6fc' },
};
const EN_AZ = 50;
const DIL = {
  tr: { baslik: 'En büyük güç adımları (Elo farkı, eskiden yeniye)', not: 'Her çubuk ayrı bir maçın sonucudur; koşullar farklı olduğundan toplanmaz. Çizgiler hata payıdır.', ad: (a) => a },
  en: { baslik: 'Biggest strength gains (Elo, oldest first)', not: 'Each bar is a separate match; conditions differ, so they do not add up. Lines show the error margin.', ad: ingilizce },
};
// Tablodaki adların İngilizcesi; grafiğe yeni bir adım girerse buraya da eklenir.
const EN = {
  "JavaScript'ten C'ye geçiş": 'JavaScript to C',
  'İlk sinir ağı': 'First neural network',
  'İki iş parçacığı': 'Two threads',
  'İkinci ağ (8 milyon konum)': 'Second network (8M positions)',
  'Yeni süre yönetimi': 'New time management',
  'Üçüncü ağ (144 milyon konum)': 'Third network (144M positions)',
  'Leela verisiyle eğitim': 'Training on Leela data',
  '1024 nöronlu ağ': '1024-neuron network',
  'Tekil uzatma': 'Singular extensions',
  'Yeni arama paketi': 'New search package',
  'Hamle sıralaması ve ilk otomatik ayar': 'Move ordering, first auto-tuning',
};
function ingilizce(ad) {
  if (!EN[ad]) throw new Error(`İngilizce adı yok: ${ad}`);
  return EN[ad];
}
const kac = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function satirlar(metin) {
  const out = [];
  for (const l of metin.split('\n')) {
    const h = l.split('|').map((x) => x.trim());
    if (h.length < 5) continue;
    const m = h[2].match(/^\*\*\+([\d.,]+)(?: ± ([\d.,]+))?\*\*$/);
    if (m) out.push({ ad: h[1], elo: +m[1].replace(',', '.'), pay: m[2] ? +m[2].replace(',', '.') : null, yazi: '+' + m[1] + (m[2] ? ' ± ' + m[2] : '') });
  }
  return out;
}

function ciz(rows, d, t) {
  const W = 900, SOL = 300, SAG = 110, UST = 58, SATIR = 26, EN = W - SOL - SAG;
  const alt = UST + rows.length * SATIR, H = alt + 58;
  const tavan = Math.ceil(Math.max(...rows.map((r) => r.elo + (r.pay ?? 0))) / 50) * 50;
  const x = (v) => SOL + (v / tavan) * EN;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${kac(d.baslik)}" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans',Helvetica,Arial,sans-serif">`;
  s += `<rect width="${W}" height="${H}" fill="${t.yuzey}"/><text x="12" y="26" font-size="16" font-weight="600" fill="${t.yazi}">${kac(d.baslik)}</text>`;
  for (let v = 0; v <= tavan; v += 50) {
    s += `<path d="M${x(v)} ${UST - 6}V${alt}" stroke="${t.cizgi}" stroke-width="1"/>`;
    s += `<text x="${x(v)}" y="${alt + 18}" font-size="12" text-anchor="middle" fill="${t.soluk}">${v}</text>`;
  }
  rows.forEach((r, i) => {
    const y = UST + i * SATIR, orta = y + SATIR / 2 - 1, g = x(r.elo) - SOL;
    s += `<text x="${SOL - 10}" y="${orta + 4.5}" font-size="13" text-anchor="end" fill="${t.yazi}">${kac(r.ad)}</text>`;
    s += `<path d="M${SOL} ${orta - 7}h${g - 4}a4 4 0 0 1 4 4v6a4 4 0 0 1 -4 4h${4 - g}z" fill="${t.cubuk}"/>`;
    if (r.pay) s += `<path d="M${x(r.elo - r.pay)} ${orta}H${x(r.elo + r.pay)}M${x(r.elo - r.pay)} ${orta - 4}v8M${x(r.elo + r.pay)} ${orta - 4}v8" stroke="${t.yuzey}" stroke-width="4"/><path d="M${x(r.elo - r.pay)} ${orta}H${x(r.elo + r.pay)}M${x(r.elo - r.pay)} ${orta - 4}v8M${x(r.elo + r.pay)} ${orta - 4}v8" stroke="${t.hata}" stroke-width="1.5"/>`;
    s += `<text x="${x(r.elo + (r.pay ?? 0)) + 8}" y="${orta + 4.5}" font-size="13" fill="${t.yazi}">${r.yazi}</text>`;
  });
  s += `<text x="12" y="${H - 12}" font-size="12" fill="${t.soluk}">${kac(d.not)}</text></svg>\n`;
  return s;
}

const rows = satirlar(readFileSync(root + 'notlar/olcumler.md', 'utf8')).filter((r) => r.elo >= EN_AZ);
if (!rows.length) throw new Error('notlar/olcumler.md: tablo bulunamadı');
for (const [dil, d] of Object.entries(DIL)) {
  const r = rows.map((x) => ({ ...x, ad: d.ad(x.ad), yazi: dil === 'en' ? x.yazi.replaceAll(',', '.') : x.yazi }));
  for (const [ad, t] of Object.entries(TEMA)) writeFileSync(`${root}.github/gorsel/elo-${dil}-${ad}.svg`, ciz(r, d, t));
}
console.log(`${rows.length} adım`);
