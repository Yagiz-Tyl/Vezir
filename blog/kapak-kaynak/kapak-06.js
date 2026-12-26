const L = require('./lib.js'); const { P, W, H } = L;
exports.name = '06-kavukluk' + (L.EN ? '-en' : '');
// Kavukluk: duvara asılan sarık rafı. Her ağ bir sarık; sarığın boyu ağın gücü (birikimli Elo).
// ağ 1 → ağ 2: +68, ağ 3: +178, ağ 4: ±0 (ağ 3 ile aynı), 512: +48.
const walnut = '#6b4a32', walnutD = '#4a3222', walnutL = '#8a6446';

/** Sarık (kallavi): taban ortası (x, y), yükseklik h. orn: altın sorguçlu. */
function sarik(x, y, h, orn) {
  const bw = 36 + h * 0.03, tw = bw + 10 + h * 0.03, top = y - h;
  const id = 's' + Math.round(x);
  const body = `M ${x - bw} ${y - 30} C ${x - bw - 3} ${y - h * 0.5} ${x - tw + 2} ${top + 26} ${x - tw} ${top + 12} C ${x - tw + 2} ${top - 14} ${x - 24} ${top - 24} ${x} ${top - 24} C ${x + 24} ${top - 24} ${x + tw - 2} ${top - 14} ${x + tw} ${top + 12} C ${x + tw - 2} ${top + 26} ${x + bw + 3} ${y - h * 0.5} ${x + bw} ${y - 30} Z`;
  const folds = [];
  for (let yy = y - 44; yy > top + 18; yy -= 27) {
    const t = (y - yy) / h, w = bw + (tw - bw) * t;
    folds.push(`<path d="M ${x - w} ${yy} Q ${x} ${yy + 8} ${x + w} ${yy - 3}" stroke="${P.fold}" stroke-width="1.6" fill="none"/>`);
  }
  // Çapraz şerit: sarığın ortasından geçer.
  const m = y - h * 0.52, d = Math.min(46, h * 0.2);
  const band = `<path d="M ${x - 70} ${m + d + 8} L ${x + 70} ${m - d - 8} L ${x + 70} ${m - d + 12} L ${x - 70} ${m + d + 28} Z" fill="${orn ? P.gold : P.goldL}" opacity="${orn ? 1 : 0.9}"/>
    ${orn ? `<path d="M ${x - 70} ${m + d + 18} L ${x + 70} ${m - d + 2}" stroke="${P.coral}" stroke-width="2.6"/><path d="M ${x - 70} ${m + d + 11} L ${x + 70} ${m - d - 5} M ${x - 70} ${m + d + 25} L ${x + 70} ${m - d + 9}" stroke="${P.goldL}" stroke-width="1.2" stroke-dasharray="2 3"/>` : ''}`;
  // Dolama: paşanın sarığındaki gibi yatay, kalın bir kumaş rulosu.
  const sx = bw / 36, X = (v) => +(x + v * sx).toFixed(1), Yw = (v) => +(y + v + 290).toFixed(1);
  const wrap = `<path d="M ${X(-49)} ${Yw(-300)} C ${X(-55)} ${Yw(-313)} ${X(-51)} ${Yw(-328)} ${X(-36)} ${Yw(-332)} C ${X(-12)} ${Yw(-338)} ${X(12)} ${Yw(-338)} ${X(36)} ${Yw(-332)} C ${X(51)} ${Yw(-328)} ${X(55)} ${Yw(-313)} ${X(49)} ${Yw(-300)} C ${X(40)} ${Yw(-289)} ${X(-40)} ${Yw(-289)} ${X(-49)} ${Yw(-300)} Z" fill="${P.cream}" stroke="${P.ink}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M ${X(-48)} ${Yw(-303)} C ${X(-22)} ${Yw(-294)} ${X(18)} ${Yw(-294)} ${X(48)} ${Yw(-304)}" stroke="${P.fold}" stroke-width="1.8" fill="none"/>
    <path d="M ${X(-51)} ${Yw(-314)} C ${X(-16)} ${Yw(-303)} ${X(24)} ${Yw(-306)} ${X(51)} ${Yw(-316)}" stroke="${P.fold}" stroke-width="1.6" fill="none"/>
    <path d="M ${X(-43)} ${Yw(-325)} C ${X(-12)} ${Yw(-317)} ${X(14)} ${Yw(-316)} ${X(43)} ${Yw(-326)}" stroke="${P.fold}" stroke-width="1.3" fill="none"/>`;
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
  const sx0 = 520, sx1 = 1450;         // raf kenarları
  const shelfY = 600;                  // rafın üst yüzü
  const slot = (sx1 - sx0) / 5, pegs = [0, 1, 2, 3, 4].map((i) => sx0 + slot * (i + 0.5));
  const base = 92, k = 0.455;
  const cum = [0, 68, 246, 246, 294];
  const hs = cum.map((c) => base + c * k);
  const names = L.EN ? ['Net 1', 'Net 2', 'Net 3', 'Net 4', '512'] : ['1. ağ', '2. ağ', '3. ağ', '4. ağ', '512'];
  const notes = ['', '+68', '+178', '±0', '+48'];
  // Arka pano: ceviz, her sarığa bir sivri kemerli lacivert niş.
  const bTop = 258;
  const board = `<path d="M ${sx0} ${shelfY} L ${sx0} ${bTop + 30} Q ${sx0} ${bTop} ${sx0 + 30} ${bTop} L ${sx1 - 30} ${bTop} Q ${sx1} ${bTop} ${sx1} ${bTop + 30} L ${sx1} ${shelfY} Z" fill="${walnut}" stroke="${P.ink}" stroke-width="1.8"/>
    <path d="M ${sx0 + 10} ${shelfY} L ${sx0 + 10} ${bTop + 34} Q ${sx0 + 10} ${bTop + 10} ${sx0 + 34} ${bTop + 10} L ${sx1 - 34} ${bTop + 10} Q ${sx1 - 10} ${bTop + 10} ${sx1 - 10} ${bTop + 34} L ${sx1 - 10} ${shelfY}" fill="none" stroke="${P.gold}" stroke-width="1.3"/>`;
  const niches = pegs.map((x, i) => {
    const w = slot - 34, arch = L.archPath(x, shelfY, w, shelfY - bTop - 34, shelfY - bTop - 110);
    return `<path d="${arch}" fill="${P.night}" stroke="${P.gold}" stroke-width="1.6"/>${L.star8(x + (i % 2 ? 42 : -42), bTop + 104 + (i % 3) * 10, 3, P.goldL)}`;
  }).join('');
  const plank = `<path d="M ${sx0 - 6} ${shelfY} L ${sx1 + 6} ${shelfY} L ${sx1 + 20} ${shelfY + 12} L ${sx0 - 20} ${shelfY + 12} Z" fill="${walnutL}" stroke="${P.ink}" stroke-width="1.8" stroke-linejoin="round"/>
    <rect x="${sx0 - 20}" y="${shelfY + 12}" width="${sx1 - sx0 + 40}" height="48" fill="${walnut}" stroke="${P.ink}" stroke-width="1.8"/>
    <path d="M ${sx0 - 12} ${shelfY + 20} L ${sx1 + 12} ${shelfY + 20} M ${sx0 - 12} ${shelfY + 52} L ${sx1 + 12} ${shelfY + 52}" stroke="${P.gold}" stroke-width="1.3"/>`;
  const bracket = (x, flip) => `<path d="M ${x} ${shelfY + 60} L ${x} ${shelfY + 150} C ${x + flip * 10} ${shelfY + 140} ${x + flip * 22} ${shelfY + 118} ${x + flip * 30} ${shelfY + 104} C ${x + flip * 50} ${shelfY + 94} ${x + flip * 60} ${shelfY + 74} ${x + flip * 62} ${shelfY + 60} Z" fill="${walnut}" stroke="${P.ink}" stroke-width="1.8" stroke-linejoin="round"/>
    <circle cx="${x + flip * 24}" cy="${shelfY + 88}" r="6" fill="${P.gold}" stroke="${P.ink}" stroke-width="1.2"/>`;
  const plates = pegs.map((x, i) => L.label(x, shelfY + 44, names[i], { size: 19, anchor: 'middle', spacing: 2.5, color: P.goldL })).join('');
  const deltas = pegs.map((x, i) => (notes[i] ? L.mono(x, shelfY - hs[i] - 40, notes[i], { size: 18, anchor: 'middle', spacing: 0, color: i === 4 ? P.coral : P.goldL }) : '')).join('');
  const turbans = pegs.slice(0, 4).map((x, i) => sarik(x, shelfY - 4, hs[i], false)).join('');
  // Beşinci yer boş: sarığın kesikli hayali; asıl sarık paşanın başında.
  const ghost = (() => { const x = pegs[4], h = hs[4], bw = 36 + h * 0.03, tw = bw + 10 + h * 0.03, y = shelfY - 4, top = y - h;
    return `<path d="M ${x - bw - 14} ${y} C ${x - bw - 20} ${y - 20} ${x - tw} ${top + 30} ${x - tw} ${top + 12} C ${x - tw + 2} ${top - 14} ${x - 24} ${top - 24} ${x} ${top - 24} C ${x + 24} ${top - 24} ${x + tw - 2} ${top - 14} ${x + tw} ${top + 12} C ${x + tw} ${top + 30} ${x + bw + 20} ${y - 20} ${x + bw + 14} ${y} Z" fill="none" stroke="${P.goldL}" stroke-width="2" stroke-dasharray="7 6" opacity=".8"/>`; })();
  return L.svg(`
    ${L.paper()}
    <line x1="120" y1="${by}" x2="${W - 120}" y2="${by}" stroke="${P.ink}" stroke-width="2"/>
    <line x1="120" y1="${by + 8}" x2="${W - 120}" y2="${by + 8}" stroke="${P.gold}" stroke-width="1"/>
    ${board}${niches}
    ${plank}
    ${bracket(sx0 + 20, 1)}${bracket(sx1 - 20, -1)}
    ${turbans}${ghost}
    ${plates}${deltas}
    ${L.vezir(300, by, 1.08, { mood: 'proud', look: 1, kaftan: P.turq, kavuk: 1.32, sorguc: true })}
    ${L.label(120, 836, L.tx('Bölüm VI', 'Part VI'), { size: 18, color: P.coral })}
    ${L.label(W / 2, 836, L.tx('Sarığın boyu, ağın gücü', 'The taller the turban, the stronger the net'), { size: 16, anchor: 'middle', op: 0.8 })}
    ${L.label(W - 120, 836, L.tx('Vezir · divan defteri', 'Vezir · the divan notebook'), { size: 18, anchor: 'end', op: 0.75 })}
    ${L.frame()}
    ${L.grainTop()}
  `);
};
