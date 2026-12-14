const L = require('./lib.js'); const { P, W, H } = L;
exports.name = '06-kavukluk' + (L.EN ? '-en' : '');
// Kavukluk: duvara asılan sarık rafı. Her ağ bir sarık; sarığın boyu ağın gücü (birikimli Elo).
// ağ 1 → ağ 2: +68, ağ 3: +178, ağ 4: ±0 (ağ 3 ile aynı), 512: +48.
const walnut = '#6b4a32', walnutD = '#4a3222', walnutL = '#8a6446';

/** Sarık (kallavi): taban ortası (x, y), yükseklik h. orn: altın sorguçlu. */
function sarik(x, y, h, orn) {
  const bw = 36 + h * 0.03, tw = bw + 10 + h * 0.03, top = y - h;
  const id = 's' + Math.round(x);
  const body = `M ${x - bw} ${y - 30} C ${x - bw - 3} ${y - h * 0.5} ${x - tw + 2} ${top + 26} ${x - tw} ${top + 12} C ${x - tw + 2} ${top - 10} ${x - 24} ${top - 16} ${x} ${top - 16} C ${x + 24} ${top - 16} ${x + tw - 2} ${top - 10} ${x + tw} ${top + 12} C ${x + tw - 2} ${top + 26} ${x + bw + 3} ${y - h * 0.5} ${x + bw} ${y - 30} Z`;
  const folds = [];
  for (let yy = y - 44; yy > top + 18; yy -= 27) {
    const t = (y - yy) / h, w = bw + (tw - bw) * t;
    folds.push(`<path d="M ${x - w} ${yy} Q ${x} ${yy + 8} ${x + w} ${yy - 3}" stroke="${P.fold}" stroke-width="1.6" fill="none"/>`);
  }
  // Çapraz şerit: sarığın ortasından geçer.
  const m = y - h * 0.52, d = Math.min(46, h * 0.2);
  const band = `<path d="M ${x - 70} ${m + d + 8} L ${x + 70} ${m - d - 8} L ${x + 70} ${m - d + 12} L ${x - 70} ${m + d + 28} Z" fill="${orn ? P.gold : P.goldL}" opacity="${orn ? 1 : 0.9}"/>
    ${orn ? `<path d="M ${x - 70} ${m + d + 18} L ${x + 70} ${m - d + 2}" stroke="${P.coral}" stroke-width="2.6"/><path d="M ${x - 70} ${m + d + 11} L ${x + 70} ${m - d - 5} M ${x - 70} ${m + d + 25} L ${x + 70} ${m - d + 9}" stroke="${P.goldL}" stroke-width="1.2" stroke-dasharray="2 3"/>` : ''}`;
  // Dolama: gövdenin dibine sarılmış kalın, burgulu kumaş.
  const ww = bw + 14, wt = y - 44;
  const wrap = `<path d="M ${x - ww} ${y} C ${x - ww - 8} ${y - 14} ${x - ww - 4} ${wt + 6} ${x - ww + 10} ${wt} C ${x - 16} ${wt - 8} ${x + 16} ${wt - 8} ${x + ww - 10} ${wt} C ${x + ww + 4} ${wt + 6} ${x + ww + 8} ${y - 14} ${x + ww} ${y} C ${x + 34} ${y + 12} ${x - 34} ${y + 12} ${x - ww} ${y} Z" fill="${P.cream}" stroke="${P.ink}" stroke-width="2.2" stroke-linejoin="round"/>
    ${[-0.62, -0.3, 0.02, 0.34, 0.66].map((f) => `<path d="M ${x + f * ww - 12} ${wt + 2} C ${x + f * ww - 2} ${wt + 14} ${x + f * ww + 6} ${y - 14} ${x + f * ww + 14} ${y + 4}" stroke="${P.fold}" stroke-width="1.8" fill="none"/>`).join('')}
    <path d="M ${x - ww + 2} ${wt + 16} C ${x - 20} ${wt + 26} ${x + 20} ${wt + 26} ${x + ww - 2} ${wt + 16}" stroke="${P.fold}" stroke-width="1.3" fill="none" opacity=".8"/>`;
  // Sorguç: mücevherli tepelik ve tüy.
  const sorguc = orn ? `<g transform="translate(${x + 8} ${top + 22}) rotate(14)">
      <path d="M 0 0 C -16 -40 -6 -96 22 -128 C 16 -92 18 -46 8 -2 Z" fill="${P.cream}" stroke="${P.ink}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M 4 -6 C 2 -40 8 -80 20 -118" stroke="${P.fold}" stroke-width="1.4" fill="none"/>
      ${[-30, -52, -74, -96].map((yy, i) => `<path d="M ${6 + i * 1.5} ${yy} l ${-10 + i} -8 M ${8 + i * 2} ${yy + 4} l 10 -10" stroke="${P.fold}" stroke-width="1.2"/>`).join('')}
      <path d="M -13 6 L 0 -14 L 13 6 L 0 22 Z" fill="${P.gold}" stroke="${P.ink}" stroke-width="1.6" stroke-linejoin="round"/>
      <circle cx="0" cy="4" r="6" fill="${P.coral}" stroke="${P.ink}" stroke-width="1.2"/><circle cx="-2" cy="2" r="1.8" fill="${P.cream}" opacity=".8"/>
      ${[[-9, 16], [9, 16], [0, 26]].map(([a, b]) => `<circle cx="${a}" cy="${b}" r="3" fill="${P.goldL}" stroke="${P.ink}" stroke-width="1"/>`).join('')}
    </g>` : '';
  return `<g><clipPath id="${id}"><path d="${body}"/></clipPath>
    <path d="${body}" fill="${P.cream}"/>
    <g clip-path="url(#${id})">${folds.join('')}${band}<path d="M ${x + tw - 12} ${top} C ${x + tw - 8} ${y - h * 0.5} ${x + bw - 4} ${y - 30} ${x + bw - 6} ${y}" stroke="${P.fold}" stroke-width="10" opacity=".5" fill="none"/></g>
    <path d="${body}" fill="none" stroke="${P.ink}" stroke-width="2.2" stroke-linejoin="round"/>
    ${wrap}${sorguc}</g>`;
}

exports.svg = () => {
  const by = 790;                      // zemin çizgisi
  const sx0 = 520, sx1 = 1440;         // raf kenarları
  const shelfY = 610;                  // rafın üst yüzü
  const pegs = [616, 786, 956, 1126, 1316];
  const base = 118, k = 0.66;
  const cum = [0, 68, 246, 246, 294];
  const names = L.EN ? ['Net 1', 'Net 2', 'Net 3', 'Net 4', '512'] : ['1. ağ', '2. ağ', '3. ağ', '4. ağ', '512'];
  const notes = L.EN ? ['', '+68', '+178', '±0', '+48'] : ['', '+68', '+178', '±0', '+48'];
  const knobY = shelfY - 26;
  // Arka pano: lacivert, yıldızlı; üstü dilimli (kemerli) kenar.
  const px0 = sx0 + 24, px1 = sx1 - 24, pTop = 112;
  let scallop = `M ${px0} ${shelfY} L ${px0} ${pTop + 40}`;
  const n = 9, sw = (px1 - px0) / n;
  for (let i = 0; i < n; i++) scallop += ` Q ${px0 + sw * (i + 0.5)} ${pTop - 6} ${px0 + sw * (i + 1)} ${pTop + 40}`;
  scallop += ` L ${px1} ${shelfY} Z`;
  let stars = '';
  const pts = [[640, 190, 3], [730, 260, 2.4], [880, 170, 3.4], [1040, 230, 2.4], [1120, 150, 3], [1260, 200, 2.6], [1380, 170, 3.2], [700, 400, 2.2], [1400, 330, 2.4], [920, 330, 2.2]];
  for (const [x, y, r] of pts) stars += L.star8(x, y, r, P.goldL);
  const knob = (x) => `<rect x="${x - 7}" y="${knobY}" width="14" height="${shelfY - knobY}" fill="${walnut}" stroke="${P.ink}" stroke-width="1.4"/>
    <ellipse cx="${x}" cy="${knobY + 2}" rx="17" ry="7" fill="${walnutL}" stroke="${P.ink}" stroke-width="1.4"/>`;
  const plank = `<path d="M ${sx0} ${shelfY} L ${sx1} ${shelfY} L ${sx1 + 14} ${shelfY + 12} L ${sx0 - 14} ${shelfY + 12} Z" fill="${walnutL}" stroke="${P.ink}" stroke-width="1.8" stroke-linejoin="round"/>
    <rect x="${sx0 - 14}" y="${shelfY + 12}" width="${sx1 - sx0 + 28}" height="44" fill="${walnut}" stroke="${P.ink}" stroke-width="1.8"/>
    <path d="M ${sx0 - 6} ${shelfY + 20} L ${sx1 + 6} ${shelfY + 20} M ${sx0 - 6} ${shelfY + 48} L ${sx1 + 6} ${shelfY + 48}" stroke="${P.gold}" stroke-width="1.3"/>`;
  const bracket = (x, flip) => `<path d="M ${x} ${shelfY + 56} L ${x} ${shelfY + 150} C ${x + flip * 10} ${shelfY + 140} ${x + flip * 22} ${shelfY + 118} ${x + flip * 30} ${shelfY + 100} C ${x + flip * 50} ${shelfY + 90} ${x + flip * 60} ${shelfY + 70} ${x + flip * 62} ${shelfY + 56} Z" fill="${walnut}" stroke="${P.ink}" stroke-width="1.8" stroke-linejoin="round"/>
    <circle cx="${x + flip * 24}" cy="${shelfY + 84}" r="6" fill="${P.gold}" stroke="${P.ink}" stroke-width="1.2"/>`;
  const plates = pegs.map((x, i) => `${L.label(x, shelfY + 41, names[i], { size: 15, anchor: 'middle', spacing: 2.5, color: P.goldL })}`).join('');
  const deltas = pegs.map((x, i) => (notes[i] ? L.mono(x, shelfY + 84, notes[i], { size: 15, anchor: 'middle', spacing: 0, color: i === 4 ? P.coral : P.ink, op: 0.85 }) : '')).join('');
  const turbans = pegs.map((x, i) => sarik(x, knobY + 4, base + cum[i] * k, i === 4)).join('');
  return L.svg(`
    ${L.paper()}
    <line x1="120" y1="${by}" x2="${W - 120}" y2="${by}" stroke="${P.ink}" stroke-width="2"/>
    <line x1="120" y1="${by + 8}" x2="${W - 120}" y2="${by + 8}" stroke="${P.gold}" stroke-width="1"/>
    <path d="${scallop}" fill="${P.night}"/>
    ${stars}
    <path d="${scallop}" fill="none" stroke="${P.gold}" stroke-width="2"/>
    ${pegs.map(knob).join('')}
    ${plank}
    ${bracket(sx0 + 30, 1)}${bracket(sx1 - 20, -1)}
    ${turbans}
    ${plates}${deltas}
    ${L.vezir(318, by, 0.98, { mood: 'proud', look: 1, kaftan: P.turq })}
    ${L.label((sx0 + sx1) / 2, by - 22, L.tx('sarığın boyu, ağın gücü', 'the taller the turban, the stronger the net'), { size: 15, anchor: 'middle', op: 0.75 })}
    ${L.label(120, 836, L.tx('Bölüm VI', 'Part VI'), { size: 18, color: P.coral })}
    ${L.label(W - 120, 836, L.tx('Vezir · divan defteri', 'Vezir · the divan notebook'), { size: 18, anchor: 'end', op: 0.75 })}
    ${L.frame()}
    ${L.grainTop()}
  `);
};
