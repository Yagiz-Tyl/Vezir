const L = require('./lib.js'); const { P, W, H } = L;
exports.name = '03-mezarlik' + (L.EN ? '-en' : '');
/** Mezar taşının ön yüzündeki yazı (taş ve sarık 3B katmanda): x orta, by taban, h taşın boyu; kubbe: taşın önüne taşan kubbeli sarık, çerçevenin üstü açık kalır. */
function grave(x, by, h, l1, l2, score, tone, kubbe) {
  const w = 106, top = by - h + L.one(18), ink = P.ink;
  const sp = Math.max(l1.length, (l2 || '').length) > 9 ? 1.3 : 2.2;
  return `<g><path d="M ${x - (kubbe ? 38 : 0)} ${top + 14} L ${x - w / 2 + 9} ${top + 14} V ${by - 14} H ${x + w / 2 - 9} V ${top + 14} H ${x + (kubbe ? 38 : 0)}" fill="none" stroke="#b9a986" stroke-width="1.4"/>
    ${L.star8o(x, top + 42, 10, P.gold, 1.8)}
    ${L.label(x, top + 82, l1, { size: 13, anchor: 'middle', spacing: sp, color: ink })}
    ${l2 ? L.label(x, top + 100, l2, { size: 13, anchor: 'middle', spacing: sp, color: ink }) : ''}
    <line x1="${x - 20}" y1="${top + 118}" x2="${x + 20}" y2="${top + 118}" stroke="${P.gold}" stroke-width="1.6"/>
    ${L.mono(x, top + 146, score, { size: 13.5, anchor: 'middle', spacing: 0, color: tone })}
  </g>`;
}
exports.svg = () => {
  const px = 120, py = 96, pw = W - 240, ph = 670, gy = py + ph - 70;
  let stars = '';
  const pts = [[220, 170, 4], [330, 240, 2.6], [470, 150, 3], [610, 210, 2.6], [760, 140, 4], [900, 230, 2.6], [1010, 160, 3], [1180, 250, 2.6], [1420, 260, 2.6], [560, 300, 2.4], [1100, 320, 2.4], [260, 330, 2.4]];
  for (const [x, y, r] of pts) stars += L.star8(x, y, r, P.goldL);
  const G = L.EN ? [
    ['Singular', 'extension', '+0.4 ± 7.1', P.ink, 236],
    ['Correction', 'history', '−5.6 ± 9.1', P.ink, 250],
    ['Aggressive', 'null move', 'REJECTED', P.coral, 222],
    ['LMR', '2.25', 'REJECTED', P.coral, 214],
    ['Narrow', 'window', '+1.8 ± 7.3', P.ink, 240],
    ['Mirrored', 'network', '−113 ± 47', P.coral, 300],
    ['Fifty-move', 'scaling', '−4 ± 18', P.ink, 228],
    ['Multi-move', 'ponder', 'NO MATCH', P.ink, 206],
  ] : [
    ['Tekil', 'uzatma', '+0,4 ± 7,1', P.ink, 236],
    ['Düzeltme', 'geçmişi', '−5,6 ± 9,1', P.ink, 250],
    ['Güçlü', 'boş hamle', 'RET', P.coral, 222],
    ['LMR', '2,25', 'RET', P.coral, 214],
    ['Dar', 'pencere', '+1,8 ± 7,3', P.ink, 240],
    ['Aynalı', 'ağ', '−113 ± 47', P.coral, 300],
    ['50 hamle', 'ölçeği', '−4 ± 18', P.ink, 228],
    ['Çoklu', 'ponder', 'MAÇSIZ', P.ink, 206],
  ];
  const graves = G.map(([a, b, sc, tone, h], i) => [200 + i * 142, gy, h, a, b, sc, tone, i === 4 || i === 7]);
  return L.svg(`
    ${L.paper()}
    ${L.grainTop()}
    <clipPath id="pc"><rect x="${px}" y="${py}" width="${pw}" height="${ph}"/></clipPath>
    <g clip-path="url(#pc)">
      <rect x="${px}" y="${py}" width="${pw}" height="${ph}" fill="${P.night}"/>
      ${stars}
      ${L.sahne('03')}
      ${graves.map((g) => grave(...g)).join('')}
    </g>
    <rect x="${px}" y="${py}" width="${pw}" height="${ph}" fill="none" stroke="${P.gold}" stroke-width="2"/>
    <rect x="${px - 10}" y="${py - 10}" width="${pw + 20}" height="${ph + 20}" fill="none" stroke="${P.gold}" stroke-width="0.8"/>
    ${L.label(px, 836, L.tx('Bölüm III', 'Part III'), { size: 18, color: P.coral })}
    ${L.label(W / 2, 836, L.tx('Burada ölçülüp tartılmış fikirler yatar', 'Here lie ideas, weighed and measured'), { size: 16, anchor: 'middle', op: 0.8 })}
    ${L.label(px + pw, 836, L.tx('Ruhlarına Elo', 'Rest in Elo'), { size: 18, anchor: 'end', op: 0.75 })}
    ${L.frame()}
  `);
};
