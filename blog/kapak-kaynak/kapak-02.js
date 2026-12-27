const L = require('./lib.js'); const { P, W, H } = L;
exports.name = '02-terazi' + (L.EN ? '-en' : '');
exports.svg = () => {
  const by = 790;
  // Kefelerin ortası (3b/sahneler.py s_02 ile aynı).
  const lX = 502, lY = 530, rX = 1098, rY = 458;
  // Sol sütun: iki sigmoid. Yanlış ölçek (yumuşak) mercan, doğru ölçek (dik) turkuaz.
  const gx = 140, gy = 290, gw = 260, gh = 200;
  const curve = (k) => { let d = ''; for (let i = 0; i <= 80; i++) { const t = i / 80, xv = (t - 0.5) * 8, yv = 1 / (1 + Math.exp(-k * xv)); d += `${i ? 'L' : 'M'} ${(gx + t * gw).toFixed(1)} ${(gy + gh - yv * gh).toFixed(1)} `; } return d; };
  return L.svg(`
    ${L.paper()}
    <line x1="120" y1="${by}" x2="${W - 120}" y2="${by}" stroke="${P.ink}" stroke-width="2"/>
    <line x1="120" y1="${by + 8}" x2="${W - 120}" y2="${by + 8}" stroke="${P.gold}" stroke-width="1"/>
    ${L.grainTop()}
    ${L.sahne('02')}
    ${L.mono(lX + 52, lY - 4, L.tx('2,6', '2.6'), { size: 13, anchor: 'middle', spacing: 0 })}
    ${L.label(lX, lY + 76, L.tx('Sinir ağı', 'Neural net'), { size: 15, anchor: 'middle', op: 0.8 })}
    ${L.label(rX, rY + 76, L.tx('El yapımı', 'Handcrafted'), { size: 15, anchor: 'middle', op: 0.8 })}

    ${L.label(gx, gy - 30, L.tx('Eğitim hedefi', 'Training target'), { size: 16, op: 0.8 })}
    <rect x="${gx}" y="${gy}" width="${gw}" height="${gh}" fill="none" stroke="${P.ink}" stroke-width="0.8" stroke-opacity="0.4"/>
    <line x1="${gx}" y1="${gy + gh / 2}" x2="${gx + gw}" y2="${gy + gh / 2}" stroke="${P.ink}" stroke-width="0.6" stroke-opacity="0.3" stroke-dasharray="3 4"/>
    <line x1="${gx + gw / 2}" y1="${gy}" x2="${gx + gw / 2}" y2="${gy + gh}" stroke="${P.ink}" stroke-width="0.6" stroke-opacity="0.3" stroke-dasharray="3 4"/>
    <path d="${curve(0.55)}" fill="none" stroke="${P.coral}" stroke-width="3"/>
    <path d="${curve(1.43)}" fill="none" stroke="${P.cobalt}" stroke-width="3"/>
    ${L.mono(gx, gy + gh + 36, L.tx('yanlış ölçek', 'wrong scale'), { size: 15, color: P.coral })}
    ${L.mono(gx, gy + gh + 62, L.tx('doğru ölçek: 2,6', 'right scale: 2.6'), { size: 15, color: P.cobalt })}

    ${L.label(W - 160, 140, L.tx('Eksik katsayı', 'The missing factor'), { size: 16, anchor: 'end', op: 0.8 })}
    ${L.display(W - 160, 262, L.tx('2,6', '2.6'), { size: 132, anchor: 'end' })}
    <line x1="${W - 380}" y1="296" x2="${W - 160}" y2="296" stroke="${P.coral}" stroke-width="3"/>
    ${L.mono(W - 160, 336, '−142  →  +115', { size: 18, anchor: 'end', color: P.ink })}

    ${L.label(120, 836, L.tx('Bölüm II', 'Part II'), { size: 18, color: P.coral })}
    ${L.label(W - 120, 836, L.tx('Vezir · divan defteri', 'Vezir · the divan notebook'), { size: 18, anchor: 'end', op: 0.75 })}
    ${L.frame()}
  `);
};
