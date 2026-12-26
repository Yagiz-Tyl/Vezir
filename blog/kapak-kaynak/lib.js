// Divan Geometrisi: kapaklar için ortak çizim parçaları (SVG metni üretir).
const P = {
  paper: '#efe5cf', paper2: '#e6d9bd', ink: '#1d1b29', cobalt: '#1f4aa0', deep: '#13295e', night: '#0f1d40',
  turq: '#2f9c95', coral: '#c4442f', gold: '#c39338', goldL: '#dcb468', cream: '#f8f1e1', skin: '#e6c19a', fold: '#d8cbb0',
};
const W = 1600, H = 900;
const EN = process.env.KAPAK_DIL === 'en';
/** Kapak metni: Türkçe ya da İngilizce. */
const tx = (tr, en) => (EN ? en : tr);

function defs(extra = '') {
  return `<defs>
  <filter id="grain" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" seed="7" result="n"/>
    <feColorMatrix type="matrix" values="0 0 0 0 0.25  0 0 0 0 0.2  0 0 0 0 0.12  0 0 0 0.55 0" />
  </filter>
  <filter id="mottle" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="2" seed="3"/>
    <feColorMatrix type="matrix" values="0 0 0 0 0.45  0 0 0 0 0.35  0 0 0 0 0.2  0 0 0 0.16 0" />
  </filter>
  ${extra}
</defs>`;
}

/** Kâğıt yüzeyi: düz renk + iri lekelenme + ince tane. */
function paper(color = P.paper) {
  return `<rect width="${W}" height="${H}" fill="${color}"/>
  <rect width="${W}" height="${H}" filter="url(#mottle)"/>`;
}
function grainTop(op = 0.32) {
  return `<rect width="${W}" height="${H}" filter="url(#grain)" opacity="${op}" style="mix-blend-mode:multiply"/>`;
}

/** Sekiz köşeli yıldız (iki kare). */
function star8(cx, cy, r, fill, rot = 0) {
  const s = r * 0.7071 * 2; // karenin kenarı, köşesi r'de
  const h = s / 2;
  return `<g transform="translate(${cx} ${cy}) rotate(${rot})">
    <rect x="${-h}" y="${-h}" width="${s}" height="${s}" fill="${fill}"/>
    <rect x="${-h}" y="${-h}" width="${s}" height="${s}" fill="${fill}" transform="rotate(45)"/></g>`;
}
/** Sekiz köşeli yıldız (çizgi). */
function star8o(cx, cy, r, stroke, sw = 1.5) {
  const s = r * 1.4142, h = s / 2;
  return `<g transform="translate(${cx} ${cy})" fill="none" stroke="${stroke}" stroke-width="${sw}">
    <rect x="${-h}" y="${-h}" width="${s}" height="${s}"/><rect x="${-h}" y="${-h}" width="${s}" height="${s}" transform="rotate(45)"/></g>`;
}

/** Tezhip çerçevesi: çift altın çizgi + köşe yıldızları. */
function frame(inset = 34, color = P.gold) {
  const a = inset, b = inset + 9;
  const c = (x, y) => star8(x, y, 9, color, 0) + `<circle cx="${x}" cy="${y}" r="2.6" fill="${P.paper}"/>`;
  return `<g>
    <rect x="${a}" y="${a}" width="${W - 2 * a}" height="${H - 2 * a}" fill="none" stroke="${color}" stroke-width="2"/>
    <rect x="${b}" y="${b}" width="${W - 2 * b}" height="${H - 2 * b}" fill="none" stroke="${color}" stroke-width="0.8"/>
    ${c(a + 4.5, a + 4.5)}${c(W - a - 4.5, a + 4.5)}${c(a + 4.5, H - a - 4.5)}${c(W - a - 4.5, H - a - 4.5)}
  </g>`;
}

/** Sivri (Osmanlı) kemer yolu: taban genişliği w, omuz yüksekliği sh, toplam yükseklik h; (cx, taban y). */
function archPath(cx, by, w, h, sh) {
  const l = cx - w / 2, r = cx + w / 2, top = by - h, shoulder = by - sh;
  return `M ${l} ${by} L ${l} ${shoulder} C ${l} ${shoulder - (sh - (by - h)) * 0} ${l + w * 0.02} ${top + (shoulder - top) * 0.35} ${cx} ${top}
          C ${r - w * 0.02} ${top + (shoulder - top) * 0.35} ${r} ${shoulder} ${r} ${shoulder} L ${r} ${by} Z`;
}

function label(x, y, text0, { size = 17, color = P.ink, anchor = 'start', spacing = 4.5, op = 1 } = {}) {
  const text = text0.toLocaleUpperCase(EN ? 'en' : 'tr');
  return `<text x="${x}" y="${y}" font-family="Arsenal SC" font-size="${size}" letter-spacing="${spacing}" fill="${color}" text-anchor="${anchor}" opacity="${op}">${text}</text>`;
}
function mono(x, y, text, { size = 16, color = P.ink, anchor = 'start', spacing = 1.5, op = 1 } = {}) {
  return `<text x="${x}" y="${y}" font-family="DM Mono" font-size="${size}" letter-spacing="${spacing}" fill="${color}" text-anchor="${anchor}" opacity="${op}">${text}</text>`;
}
function display(x, y, text, { size = 80, color = P.ink, anchor = 'start', spacing = 0, op = 1, italic = false } = {}) {
  return `<text x="${x}" y="${y}" font-family="${italic ? 'Crimson Pro' : 'Gloock'}" ${italic ? 'font-style="italic"' : ''} font-size="${size}" letter-spacing="${spacing}" fill="${color}" text-anchor="${anchor}" opacity="${op}">${text}</text>`;
}

/** Kapağın 3B katmanı (3b/<ad>.webp, saydam, 1600×900): Paşa ve eşyalar. Kâğıdın üstüne, yazıların altına konur. */
function sahne(ad) {
  const f = require('path').join(__dirname, '3b', `${ad}.webp`);
  return `<image x="0" y="0" width="${W}" height="${H}" href="data:image/webp;base64,${require('fs').readFileSync(f).toString('base64')}"/>`;
}
/** 3B sahnede öne (px cinsinden) çıkan bir yüzey, 8° yukarıdan bakışla bu kadar aşağı kayar. */
const one = (px) => px * Math.sin(8 * Math.PI / 180);

function svg(body, extraDefs = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${defs(extraDefs)}${body}</svg>`;
}

if (typeof module !== 'undefined') module.exports = { EN, tx, P, W, H, defs, paper, grainTop, star8, star8o, frame, archPath, label, mono, display, sahne, one, svg };
