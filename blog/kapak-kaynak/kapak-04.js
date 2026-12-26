const L = require('./lib.js'); const { P, W, H } = L;
exports.name = '04-dondu' + (L.EN ? '-en' : '');
exports.svg = () => {
  const wx = 170, wy = 120, ww = 760, wh = 600;
  const lines = [
    ['23:41:02', L.tx('hamle', 'move') + ' 29', 'd18', L.tx('+0,44', '+0.44'), L.tx('1 180', '1,180') + ' ms'],
    ['23:41:07', L.tx('hamle', 'move') + ' 30', 'd19', L.tx('+0,40', '+0.40'), '  960 ms'],
    ['23:41:12', L.tx('hamle', 'move') + ' 31', 'd18', L.tx('+0,47', '+0.47'), L.tx('1 020', '1,020') + ' ms'],
    ['23:41:19', L.tx('hamle', 'move') + ' 32', 'd17', L.tx('+0,51', '+0.51'), '  905 ms'],
  ];
  let log = '';
  lines.forEach((l, i) => { const y = wy + 120 + i * 44; log += L.mono(wx + 40, y, `[${l[0]}]  ${l[1]}  ·  ${l[2]}  ${l[3]}  ·  ${l[4]}`, { size: 21, color: P.cream, spacing: 0.4, op: 0.88 }); });
  const cutY = wy + 120 + 4 * 44;
  log += L.mono(wx + 40, cutY, '[23:41:2', { size: 21, color: P.cream, spacing: 0.4, op: 0.88 });
  // QuickEdit seçimi: ters renkli blok.
  const sel = `<rect x="${wx + 34}" y="${cutY - 22}" width="122" height="30" fill="${P.cream}"/>` + L.mono(wx + 40, cutY, '[23:41:2', { size: 21, color: P.night, spacing: 0.4 });
  const by = 760;
  return L.svg(`
    ${L.paper()}
    <line x1="120" y1="${by}" x2="${W - 120}" y2="${by}" stroke="${P.ink}" stroke-width="2"/>
    <line x1="120" y1="${by + 8}" x2="${W - 120}" y2="${by + 8}" stroke="${P.gold}" stroke-width="1"/>
    ${L.grainTop()}
    ${L.sahne('04')}
    <path d="M 1168 762 L 1166 560 L 1172 318 L 1200 290 L 1262 272 L 1318 284 L 1390 262 L 1430 306 L 1434 550 L 1430 762 Z" fill="#7cc8f0" opacity="0.24"/>
    ${L.mono(wx + 24, wy + 35, L.tx('Seç', 'Select'), { size: 19, color: P.coral, spacing: 0.6 })}<line x1="${wx + 22}" y1="${wy + 42}" x2="${wx + 24 + L.tx(3, 6) * 12.3}" y2="${wy + 42}" stroke="${P.coral}" stroke-width="2"/>${L.mono(wx + 24 + L.tx(5, 8) * 12.3, wy + 35, L.tx('Vezir · Lichess botu', 'Vezir · Lichess bot'), { size: 19, color: P.ink, spacing: 0.6 })}
    ${[0, 1, 2].map((i) => `<rect x="${wx + ww - 150 + i * 46}" y="${wy + 15}" width="26" height="24" fill="none" stroke="${P.ink}" stroke-width="1.6"/>`).join('')}
    <line x1="${wx + ww - 144}" y1="${wy + 33}" x2="${wx + ww - 130}" y2="${wy + 33}" stroke="${P.ink}" stroke-width="2"/>
    <rect x="${wx + ww - 98}" y="${wy + 21}" width="14" height="12" fill="none" stroke="${P.ink}" stroke-width="1.6"/>
    <path d="M ${wx + ww - 52} ${wy + 20} l 14 14 M ${wx + ww - 38} ${wy + 20} l -14 14" stroke="${P.coral}" stroke-width="2"/>
    ${log}${sel}
    ${L.label(wx + 40, wy + wh - 40, L.tx('Hızlı Düzenleme · açık', 'QuickEdit · on'), { size: 15, color: P.goldL, op: 0.9 })}

    ${L.label(1300, by - 510, L.tx('Süre', 'Clock'), { size: 15, anchor: 'middle', op: 0.8 })}
    ${L.mono(1300, by - 540, '0:00', { size: 40, anchor: 'middle', color: P.coral })}

    ${L.label(120, 836, L.tx('Bölüm IV', 'Part IV'), { size: 18, color: P.coral })}
    ${L.label(W - 120, 836, L.tx('Vezir · divan defteri', 'Vezir · the divan notebook'), { size: 18, anchor: 'end', op: 0.75 })}
    ${L.frame()}
  `);
};
