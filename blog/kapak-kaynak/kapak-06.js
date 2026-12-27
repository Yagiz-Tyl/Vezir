const L = require('./lib.js'); const { P, W, H } = L;
exports.name = '06-kavukluk' + (L.EN ? '-en' : '');
// Kavukluk: duvara asılan sarık rafı. Her ağ bir sarık; sarığın boyu ağın gücü (birikimli Elo).
// ağ 1 → ağ 2: +68, ağ 3: +178, ağ 4: ±0 (ağ 3 ile aynı), 512: +48.
exports.svg = () => {
  const by = 790;                      // zemin çizgisi
  const sx0 = 520, sx1 = 1450;         // raf kenarları
  const shelfY = 600;                  // rafın üst yüzü
  const slot = (sx1 - sx0) / 5, pegs = [0, 1, 2, 3, 4].map((i) => sx0 + slot * (i + 0.5));
  // Sarık boyları (px), 3b/sahneler.py s_06 ile aynı: ağ 3 ve 4 eş, 512'ninki paşanın başında.
  const hs = [92, 123, 204, 204, 226];
  const names = L.EN ? ['Net 1', 'Net 2', 'Net 3', 'Net 4', '512'] : ['1. ağ', '2. ağ', '3. ağ', '4. ağ', '512'];
  const notes = ['', '+68', '+178', '±0', '+48'];
  const plates = pegs.map((x, i) => L.label(x, shelfY + 42, names[i], { size: 19, anchor: 'middle', spacing: 2.5, color: P.goldL })).join('');
  const deltas = pegs.map((x, i) => (notes[i] ? L.mono(x, shelfY - hs[i] - 26, notes[i], { size: 18, anchor: 'middle', spacing: 0, color: i === 4 ? P.coral : P.goldL }) : '')).join('');
  // Beşinci yer boş: sarığın kesikli hayali; asıl sarık paşanın başında.
  const ghost = (() => { const x = pegs[4], h = hs[4] - 24, bw = 36 + h * 0.03, tw = bw + 10 + h * 0.03, y = shelfY - 4, top = y - h;
    return `<path d="M ${x - bw - 14} ${y} C ${x - bw - 20} ${y - 20} ${x - tw} ${top + 30} ${x - tw} ${top + 12} C ${x - tw + 2} ${top - 14} ${x - 24} ${top - 24} ${x} ${top - 24} C ${x + 24} ${top - 24} ${x + tw - 2} ${top - 14} ${x + tw} ${top + 12} C ${x + tw} ${top + 30} ${x + bw + 20} ${y - 20} ${x + bw + 14} ${y} Z" fill="none" stroke="${P.goldL}" stroke-width="2" stroke-dasharray="7 6" opacity=".8"/>`; })();
  return L.svg(`
    ${L.paper()}
    <line x1="120" y1="${by}" x2="${W - 120}" y2="${by}" stroke="${P.ink}" stroke-width="2"/>
    <line x1="120" y1="${by + 8}" x2="${W - 120}" y2="${by + 8}" stroke="${P.gold}" stroke-width="1"/>
    ${L.grainTop()}
    ${L.sahne('06')}
    ${ghost}
    ${plates}${deltas}
    ${L.label(120, 836, L.tx('Bölüm VI', 'Part VI'), { size: 18, color: P.coral })}
    ${L.label(W / 2, 836, L.tx('Sarığın boyu, ağın gücü', 'The taller the turban, the stronger the net'), { size: 16, anchor: 'middle', op: 0.8 })}
    ${L.label(W - 120, 836, L.tx('Vezir · divan defteri', 'Vezir · the divan notebook'), { size: 18, anchor: 'end', op: 0.75 })}
    ${L.frame()}
  `);
};
