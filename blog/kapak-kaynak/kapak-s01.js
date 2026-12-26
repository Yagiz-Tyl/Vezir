const L = require('./lib.js'); const { P, W, H } = L;
exports.name = 's01-merdiven' + (L.EN ? '-en' : '');
// Merdiven: her basamak SPRT ile ölçülmüş bir kazanç; basamağın boyu Elo ile orantılı.
// 512 (Vezir'in Divanı, Bölüm VI'nın sonu) → Leela verisi +64 → 1024 ağ +85 → yerel exe +35 → arama ayarları (+7,6 +11,5 +11,9 ≈ +31).
// Tepede VezirBOT'un yeni divanının kapısı: 2800. Kapıda günlük sınırın levhası: "yarın gel".
const by = 790, k = 1.1, base = 96;
const steps = [
  { x0: 150, x1: 420, d: 0, name: '512' },
  { x0: 420, x1: 610, d: 64, name: L.tx('Yeni veri', 'New data') },
  { x0: 610, x1: 800, d: 85, name: '1024' },
  { x0: 800, x1: 990, d: 35, name: 'Exe' },
  { x0: 990, x1: 1180, d: 31, name: L.tx('Ayarlar', 'Tuning') },
];
let acc = base;
for (const s of steps) { acc += s.d * k; s.h = acc; s.top = by - acc; }
const landing = { x0: 1180, x1: 1480, top: steps[4].top };

exports.svg = () => {
  const f = L.one(95); // basamakların ön yüzü
  const names = steps.map((s) => L.label((s.x0 + s.x1) / 2, by - 26 + f, s.name, { size: 18, anchor: 'middle', spacing: 2.5, color: P.goldL })).join('')
    + L.label((landing.x0 + landing.x1) / 2, by - 26 + f, 'VezirBOT', { size: 18, anchor: 'middle', spacing: 2.5, color: P.goldL });
  const deltas = steps.slice(1).map((s) => L.mono((s.x0 + s.x1) / 2, s.top + 56 + f, '+' + s.d, { size: 20, anchor: 'middle', spacing: 0, color: P.cream })).join('');
  // Kapı: yeni divanın sivri kemerli kapısı, içinde 2800; altında günlük sınırın levhası.
  const dx = 1350, dTop = landing.top, sy = dTop - 73;
  const door = `<text x="${dx}" y="${dTop - 172}" font-family="Gloock" font-size="52" text-anchor="middle" fill="${P.goldL}">2800</text>
    <line x1="${dx - 48}" y1="${dTop - 154}" x2="${dx + 48}" y2="${dTop - 154}" stroke="${P.coral}" stroke-width="2.4"/>`;
  const sign = `<g transform="rotate(4 ${dx} ${sy})"><rect x="${dx - 58}" y="${sy - 20}" width="116" height="40" rx="2" fill="none" stroke="${P.coral}" stroke-width="1"/>
    ${L.EN ? L.label(dx, sy - 3, 'Come back', { size: 12, anchor: 'middle', spacing: 1.6, color: P.coral }) + L.label(dx, sy + 13, 'tomorrow', { size: 12, anchor: 'middle', spacing: 1.6, color: P.coral }) : L.label(dx, sy + 5, 'Yarın gel', { size: 15, anchor: 'middle', spacing: 2.2, color: P.coral })}</g>`;
  return L.svg(`
    ${L.paper()}
    ${L.grainTop()}
    ${L.sahne('s01')}
    ${door}${sign}
    ${names}${deltas}
    ${L.label(120, 836, L.tx('Bölüm I', 'Part I'), { size: 18, color: P.coral })}
    ${L.label(W / 2, 836, L.tx('Her basamak bir ölçüm', 'Every step is a measurement'), { size: 16, anchor: 'middle', op: 0.8 })}
    ${L.label(W - 120, 836, L.tx('Vezir’in Seferi', 'The Vizier’s Campaign'), { size: 18, anchor: 'end', op: 0.75 })}
    ${L.frame()}
  `);
};
