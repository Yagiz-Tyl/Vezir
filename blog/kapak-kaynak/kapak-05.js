const L = require('./lib.js'); const { P, W, H } = L;
exports.name = '05-kum-saati' + (L.EN ? '-en' : '');
exports.svg = () => {
  // Kum saatinin camı: alt b, üst t, yarıçap r (3b/sahneler.py kum_saati ile aynı profil).
  const cx = 860, t = 205, b = 728, r = 128;
  const half = (y) => { const u = Math.abs((b - y) / (b - t) - 0.5) * 2; return r * (0.06 + 0.94 * (u * u * (3 - 2 * u)) ** 0.8); };
  const mark = (y, txt, dash) => { const w = half(y); return `<path d="M ${cx - w} ${y} A ${w} ${L.one(w)} 0 0 0 ${cx + w} ${y}" fill="none" stroke="${P.ink}" stroke-width="2.2" ${dash ? 'stroke-dasharray="7 6"' : ''}/>
    <line x1="${cx + 176}" y1="${y}" x2="${cx + 226}" y2="${y}" stroke="${P.ink}" stroke-width="1" stroke-dasharray="2 4"/>
    ${L.mono(cx + 236, y + 6, txt, { size: 18, color: P.ink })}`; };
  const by = 790;
  return L.svg(`
    ${L.paper()}
    <line x1="120" y1="${by}" x2="${W - 120}" y2="${by}" stroke="${P.ink}" stroke-width="2"/>
    <line x1="120" y1="${by + 8}" x2="${W - 120}" y2="${by + 8}" stroke="${P.gold}" stroke-width="1"/>
    ${L.grainTop()}
    ${L.sahne('05')}
    ${mark(b - 180, L.tx('sert sınır', 'hard limit'), false)}${mark(b - 110, L.tx('yumuşak sınır', 'soft limit'), true)}
    ${L.label(W - 160, 220, L.tx('Süre yönetimi · 140 oyun', 'Time management · 140 games'), { size: 16, anchor: 'end', op: 0.8 })}
    <text x="${W - 160}" y="340" font-family="Gloock" font-size="120" text-anchor="end" fill="${P.ink}"><tspan font-family="Crimson Pro" font-weight="700" font-size="104" dy="-4">+</tspan><tspan dy="4">159</tspan></text>
    <line x1="${W - 390}" y1="376" x2="${W - 160}" y2="376" stroke="${P.coral}" stroke-width="3"/>
    ${L.label(W - 160, 420, L.tx('yeni bilgi yok · yalnız sabır', 'no new knowledge · just patience'), { size: 15, anchor: 'end', op: 0.7 })}

    ${L.label(120, 836, L.tx('Bölüm V', 'Part V'), { size: 18, color: P.coral })}
    ${L.label(W - 120, 836, L.tx('Vezir · divan defteri', 'Vezir · the divan notebook'), { size: 18, anchor: 'end', op: 0.75 })}
    ${L.frame()}
  `);
};
