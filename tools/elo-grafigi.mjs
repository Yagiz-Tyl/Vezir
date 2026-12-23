// README'deki "Ölçülen güç adımları" tablosundan Elo grafiğini üretir (açık ve koyu tema SVG'leri).
//   node tools/elo-grafigi.mjs
// Tabloya satır ekleyince çalıştır; README.md → elo-tr-*.svg, README.en.md → elo-en-*.svg (.github/gorsel/).
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const TEMA = {
  acik: { yuzey: '#ffffff', yazi: '#1f2328', soluk: '#59636e', cizgi: '#d8dee4', cubuk: '#1d4fa3', hata: '#1f2328' },
  koyu: { yuzey: '#0d1117', yazi: '#f0f6fc', soluk: '#9198a1', cizgi: '#30363d', cubuk: '#5b8def', hata: '#f0f6fc' },
};
const DIL = {
  tr: { dosya: 'README.md', baslik: 'Ölçülen güç adımları (Elo farkı, eskiden yeniye)', not: 'Her çubuk ayrı bir maçın sonucudur; koşullar farklı olduğundan toplanmaz. Çizgiler hata payıdır.' },
  en: { dosya: 'README.en.md', baslik: 'Measured strength gains (Elo, oldest first)', not: 'Each bar is the result of a separate match; conditions differ, so they do not add up. Lines show the error margin.' },
};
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

for (const [dil, d] of Object.entries(DIL)) {
  const rows = satirlar(readFileSync(root + d.dosya, 'utf8'));
  if (!rows.length) throw new Error(`${d.dosya}: güç tablosu bulunamadı`);
  for (const [ad, t] of Object.entries(TEMA)) writeFileSync(`${root}.github/gorsel/elo-${dil}-${ad}.svg`, ciz(rows, d, t));
  console.log(`${d.dosya}: ${rows.length} adım`);
}
