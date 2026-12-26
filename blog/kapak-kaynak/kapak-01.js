const L = require('./lib.js'); const { P, W, H } = L;
exports.name = '01-dogus' + (L.EN ? '-en' : '');
exports.svg = () => {
  const by = 790;
  // Sol: başlangıç konumunun doluluk bitboard'u (0xFFFF00000000FFFF).
  let grid = ''; const gx = 160, gy = 300, cs = 30;
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const on = r < 2 || r > 5;
    grid += `<rect x="${gx + c * cs}" y="${gy + r * cs}" width="${cs}" height="${cs}" fill="${(r + c) % 2 ? P.paper2 : P.paper}" stroke="${P.ink}" stroke-width="0.6" stroke-opacity="0.35"/>`;
    grid += on ? `<circle cx="${gx + c * cs + cs / 2}" cy="${gy + r * cs + cs / 2}" r="6.5" fill="${r < 2 ? P.ink : P.coral}"/>` : `<circle cx="${gx + c * cs + cs / 2}" cy="${gy + r * cs + cs / 2}" r="1.6" fill="${P.ink}" opacity="0.35"/>`;
  }
  return L.svg(`
    ${L.paper()}
    <line x1="120" y1="${by}" x2="${W - 120}" y2="${by}" stroke="${P.ink}" stroke-width="2"/>
    <line x1="120" y1="${by + 8}" x2="${W - 120}" y2="${by + 8}" stroke="${P.gold}" stroke-width="1"/>
    ${L.grainTop()}
    ${L.sahne('01')}
    ${grid}
    ${L.label(gx, gy - 28, L.tx('Başlangıç · 64 bit', 'Start · 64 bits'), { size: 16, op: 0.8 })}
    ${L.mono(gx, gy + 8 * cs + 40, '0xFFFF00000000FFFF', { size: 17, color: P.cobalt })}
    ${L.label(W - 160, 330, L.tx('perft · derinlik 5', 'perft · depth 5'), { size: 16, anchor: 'end', op: 0.8 })}
    ${L.display(W - 160, 418, L.tx('4 865 609', '4,865,609'), { size: 62, anchor: 'end', color: P.ink })}
    <line x1="${W - 420}" y1="452" x2="${W - 160}" y2="452" stroke="${P.coral}" stroke-width="3"/>
    ${L.label(W - 160, 500, L.tx('ne bir eksik · ne bir fazla', 'not one more · not one less'), { size: 15, anchor: 'end', op: 0.7 })}
    ${L.label(120, 836, L.tx('Bölüm I', 'Part I'), { size: 18, color: P.coral })}
    ${L.label(W - 120, 836, L.tx('Vezir · divan defteri', 'Vezir · the divan notebook'), { size: 18, anchor: 'end', op: 0.75 })}
    ${L.frame()}
  `);
};
