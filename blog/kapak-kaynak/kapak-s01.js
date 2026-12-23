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

/** Bir basamak: lacivert çini gövde, krem basamak yüzü, altın kenar, yıldız sırası. */
function block(x0, x1, top, i) {
  const w = x1 - x0, h = by - top, id = 'b' + i;
  let stars = '';
  let row = 0;
  for (let yy = top + 96; yy < by - 62; yy += 40, row++) for (let xx = x0 + 34 + (row % 2 ? 20 : 0); xx < x1 - 24; xx += 40) stars += L.star8(xx, yy, row % 2 ? 3.4 : 4.4, P.goldL);
  return `<g><clipPath id="${id}"><rect x="${x0}" y="${top}" width="${w}" height="${h}"/></clipPath>
    <rect x="${x0}" y="${top}" width="${w}" height="${h}" fill="${i % 2 ? P.deep : P.night}"/>
    <g clip-path="url(#${id})" opacity=".55">${stars}</g>
    <rect x="${x0 + 9}" y="${top + 24}" width="${w - 18}" height="${h - 24}" fill="none" stroke="${P.gold}" stroke-width="1.2"/>
    <rect x="${x0 - 4}" y="${top}" width="${w + 8}" height="16" fill="${P.cream}" stroke="${P.ink}" stroke-width="1.8"/>
    <path d="M ${x0 - 4} ${top + 16} L ${x1 + 4} ${top + 16}" stroke="${P.gold}" stroke-width="3"/>
    <rect x="${x0}" y="${top}" width="${w}" height="${h}" fill="none" stroke="${P.ink}" stroke-width="1.8"/></g>`;
}

/** Küçük kum saati (Bölüm V'in kum saatinin minyatürü): taban ortası (x, y). */
function hourglass(x, y, s = 1) {
  const g = `M -20 -64 C -20 -44 -4 -38 -2 -32 C -4 -26 -20 -20 -20 0 L 20 0 C 20 -20 4 -26 2 -32 C 4 -38 20 -44 20 -64 Z`;
  return `<g transform="translate(${x} ${y - 8}) scale(${s})">
    <clipPath id="hg"><path d="${g}"/></clipPath>
    <path d="${g}" fill="${P.cream}" opacity=".9"/>
    <g clip-path="url(#hg)"><path d="M -21 -50 Q 0 -45 21 -50 L 21 -32 L -21 -32 Z" fill="${P.coral}"/><path d="M -22 0 L -22 -8 Q 0 -24 22 -8 L 22 0 Z" fill="${P.coral}"/><rect x="-0.8" y="-32" width="1.6" height="24" fill="${P.coral}"/></g>
    <path d="${g}" fill="none" stroke="${P.ink}" stroke-width="1.8"/>
    <rect x="-28" y="-72" width="56" height="8" rx="2" fill="${P.cobalt}" stroke="${P.ink}" stroke-width="1.2"/>
    <rect x="-28" y="0" width="56" height="8" rx="2" fill="${P.cobalt}" stroke="${P.ink}" stroke-width="1.2"/>
    <rect x="-25" y="-64" width="4" height="64" fill="${P.gold}"/><rect x="21" y="-64" width="4" height="64" fill="${P.gold}"/></g>`;
}

/** Asılı kandil: zincir tepeden iner, cam gövde, altın kapak. */
function kandil(x, y) {
  const chain = [0, 1, 2].map((i) => `<line x1="${x}" y1="43" x2="${x + (i - 1) * 34}" y2="${y - 34}" stroke="${P.gold}" stroke-width="1.4"/>`).join('');
  const glass = `M ${x - 46} ${y - 30} C ${x - 58} ${y + 10} ${x - 34} ${y + 54} ${x} ${y + 62} C ${x + 34} ${y + 54} ${x + 58} ${y + 10} ${x + 46} ${y - 30} Z`;
  return `<g>${chain}<circle cx="${x}" cy="43" r="4" fill="${P.gold}"/>
    <rect x="${x - 40}" y="${y - 42}" width="80" height="12" rx="4" fill="${P.gold}" stroke="${P.ink}" stroke-width="1.4"/>
    <path d="${glass}" fill="${P.turq}" stroke="${P.ink}" stroke-width="1.8"/>
    <path d="M ${x - 44} ${y - 6} Q ${x} ${y + 6} ${x + 44} ${y - 6}" stroke="${P.gold}" stroke-width="3" fill="none"/>
    ${[-28, 0, 28].map((d) => L.star8(x + d, y + 18 + (d ? 0 : 6), 5, P.cream)).join('')}
    <path d="M ${x - 30} ${y - 22} C ${x - 36} ${y + 4} ${x - 26} ${y + 30} ${x - 12} ${y + 44}" stroke="#fff" stroke-width="3" fill="none" opacity=".35" stroke-linecap="round"/>
    <ellipse cx="${x}" cy="${y + 64}" rx="7" ry="4" fill="${P.gold}" stroke="${P.ink}" stroke-width="1"/>
    <path d="M ${x} ${y + 68} L ${x} ${y + 92}" stroke="${P.gold}" stroke-width="1.6"/><circle cx="${x}" cy="${y + 96}" r="5" fill="${P.coral}" stroke="${P.ink}" stroke-width="1"/></g>`;
}

exports.svg = () => {
  const blocks = steps.map((s, i) => block(s.x0, s.x1, s.top, i)).join('') + block(landing.x0, landing.x1, landing.top, 5);
  const names = steps.map((s) => L.label((s.x0 + s.x1) / 2, by - 26, s.name, { size: 18, anchor: 'middle', spacing: 2.5, color: P.goldL })).join('')
    + L.label((landing.x0 + landing.x1) / 2, by - 26, 'VezirBOT', { size: 18, anchor: 'middle', spacing: 2.5, color: P.goldL });
  const deltas = steps.slice(1).map((s) => L.mono((s.x0 + s.x1) / 2, s.top + 58, '+' + s.d, { size: 20, anchor: 'middle', spacing: 0, color: P.cream })).join('');
  // Kapı: yeni divanın sivri kemerli kapısı, içinde 2800.
  const dx = 1350, dTop = landing.top, dw = 176;
  const arch = L.archPath(dx, dTop, dw, 296, 190), archO = L.archPath(dx, dTop, dw + 26, 314, 190);
  let dstars = '';
  for (const r of [0, 4, 5]) for (let c = 0; c < 4; c++) dstars += L.star8(dx - 60 + c * 40 + (r % 2 ? 20 : 0), dTop - 270 + r * 40, r % 3 ? 2.4 : 3.2, P.goldL);
  const door = `<path d="${archO}" fill="${P.cobalt}" stroke="${P.ink}" stroke-width="1.8"/>
    <path d="${archO}" fill="none" stroke="${P.goldL}" stroke-width="4" stroke-dasharray="2 5" transform="translate(0 0)"/>
    <path d="${arch}" fill="${P.night}" stroke="${P.gold}" stroke-width="2"/>
    <clipPath id="door"><path d="${arch}"/></clipPath><g clip-path="url(#door)" opacity=".8">${dstars}</g>
    <text x="${dx}" y="${dTop - 172}" font-family="Gloock" font-size="52" text-anchor="middle" fill="${P.goldL}">2800</text>
    <line x1="${dx - 48}" y1="${dTop - 154}" x2="${dx + 48}" y2="${dTop - 154}" stroke="${P.coral}" stroke-width="2.4"/>`;
  // Kapıda asılı levha: günlük sınır doldu.
  const sx = dx, sy = dTop - 96;
  const sign = `<path d="M ${sx - 30} ${sy} L ${sx} ${sy - 30} L ${sx + 30} ${sy}" stroke="${P.gold}" stroke-width="1.6" fill="none"/>
    <circle cx="${sx}" cy="${sy - 30}" r="3.4" fill="${P.gold}" stroke="${P.ink}" stroke-width="1"/>
    <g transform="rotate(-4 ${sx} ${sy + 24})"><rect x="${sx - 62}" y="${sy}" width="124" height="50" rx="4" fill="${P.cream}" stroke="${P.ink}" stroke-width="1.6"/>
    <rect x="${sx - 56}" y="${sy + 6}" width="112" height="38" rx="2" fill="none" stroke="${P.coral}" stroke-width="1"/>
    ${L.EN ? L.label(sx, sy + 23, 'Come back', { size: 12, anchor: 'middle', spacing: 1.6, color: P.coral }) + L.label(sx, sy + 38, 'tomorrow', { size: 12, anchor: 'middle', spacing: 1.6, color: P.coral }) : L.label(sx, sy + 32, 'Yarın gel', { size: 15, anchor: 'middle', spacing: 2.2, color: P.coral })}</g>`;
  // Paşa ikinci basamakta, gözü kapıda; sarık daha da uzamış.
  const v = steps[2];
  const pasha = L.vezir((v.x0 + v.x1) / 2 + 2, v.top, 0.8, { mood: 'proud', look: 1, kaftan: P.coral, kavuk: 1.3, sorguc: true });
  return L.svg(`
    ${L.paper()}
    <line x1="120" y1="${by}" x2="${W - 120}" y2="${by}" stroke="${P.ink}" stroke-width="2"/>
    <line x1="120" y1="${by + 8}" x2="${W - 120}" y2="${by + 8}" stroke="${P.gold}" stroke-width="1"/>
    ${kandil(300, 290)}
    ${blocks}
    ${door}${sign}
    ${names}${deltas}
    ${hourglass((steps[3].x0 + steps[3].x1) / 2 + 30, steps[3].top, 0.95)}
    ${pasha}
    ${L.label(120, 836, L.tx('Bölüm I', 'Part I'), { size: 18, color: P.coral })}
    ${L.label(W / 2, 836, L.tx('Her basamak bir ölçüm', 'Every step is a measurement'), { size: 16, anchor: 'middle', op: 0.8 })}
    ${L.label(W - 120, 836, L.tx('Vezir’in Seferi', 'The Vizier’s Campaign'), { size: 18, anchor: 'end', op: 0.75 })}
    ${L.frame()}
    ${L.grainTop()}
  `);
};
