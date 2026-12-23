// Blog üreticisi: blog/<dil>/*.md → docs/ (GitHub Pages) + blog/lichess/<dil>/*.md (Lichess'e yapıştırmalık).
// Kullanım: node blog/site.js   (kapakları önce: node blog/kapak-kaynak/render.js 01 02 ...)
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const K = require('./kapak-kaynak/lib.js');

const ROOT = path.join(__dirname, '..');
const DOCS = path.join(ROOT, 'docs');
const REPO = 'https://github.com/Yagiz-Tyl/vezir';
const BOT = 'https://lichess.org/@/VezirBOT';

const T = {
  tr: {
    lang: 'tr', site: 'Vezir’in Divanı', home: '/', postDir: 'yazilar', other: 'en', otherLabel: 'English', otherHome: 'en/',
    nav: { posts: 'Yazılar', bot: 'Bota meydan oku', code: 'Kod' }, levha: 'Bölüm',
    heroTitle: ['Vezir’in', 'Divanı'],
    heroText: 'Kendi yazdığım satranç motoru Vezir’in defteri. Neyi denedim, ne tuttu, ne mezarlığa gitti: hepsi maçla ölçülmüş hâliyle burada.',
    heroCta: 'İlk yazıdan başla',
    listTitle: 'Bölümler', listNote: 'Yazılar bir seri, baştan sona okunmak için yazıldı. Bu blog altı bölümde tamamlandı; hikâye yeni blogda, <a href="sefer/index.html">Vezir’in Seferi</a>’nde sürüyor.', ogBase: 'https://yagiz-tyl.github.io/vezir/',
    read: (n) => `${n} dakikalık okuma`, inThis: 'Bu bölümde', left: (n) => (n > 0 ? `yaklaşık ${n} dakika kaldı` : 'son satırlar'), pasha: 'Paşa der ki', measured: 'Ölçüm', footHi: 'Kaynak koda buyurun', footAria: 'Vezir’in kaynak kodu GitHub’da', back: 'Bütün bölümler', next: 'Sonraki bölüm', prev: 'Önceki bölüm', notes: 'Notlar', noteBack: 'Metne dön',
    openGame: 'Oyunu Lichess’te aç', gameH: 'Bu oyun Lichess’te', gameP: 'Hamle hamle izlemek için tahtaya dokunun.', footer: 'Vezir, sıfırdan yazılmış bir satranç motoru. Tarayıcıda WebAssembly, bilgisayarda C olarak çalışır.',
    footerCode: 'Kaynak kod GitHub’da', months: ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'],
  },
  en: {
    lang: 'en', site: 'The Vizier’s Divan', home: '/en/', postDir: 'en/posts', other: 'tr', otherLabel: 'Türkçe', otherHome: '',
    nav: { posts: 'Posts', bot: 'Challenge the bot', code: 'Code' }, levha: 'Part',
    heroTitle: ['The Vizier’s', 'Divan'],
    heroText: 'The notebook of Vezir, the chess engine I am writing from scratch. What I tried, what worked, what went to the graveyard: all of it measured in games.',
    heroCta: 'Start with the first post',
    listTitle: 'The parts', listNote: 'The posts are a series, written to be read in order. This blog is complete in six parts; the story continues in the new blog, <a href="../sefer/en/index.html">The Vizier’s Campaign</a>.', ogBase: 'https://yagiz-tyl.github.io/vezir/',
    read: (n) => `${n} min read`, inThis: 'In this part', left: (n) => (n > 0 ? `about ${n} min left` : 'the last lines'), pasha: 'The pasha says', measured: 'Measured', footHi: 'This way to the code', footAria: 'Vezir’s source code on GitHub', back: 'All parts', next: 'Next part', prev: 'Previous part', notes: 'Notes', noteBack: 'Back to the text',
    openGame: 'Open the game on Lichess', gameH: 'This game is on Lichess', gameP: 'Tap the board to replay it move by move.', footer: 'Vezir is a chess engine written from scratch. It runs as WebAssembly in the browser and as C on the desktop.',
    footerCode: 'Source code on GitHub', months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  },
};
// İkinci blog: Vezir'in Seferi (VezirBOT hesabıyla başlayan yeni hikâye). Kaynak blog/sefer/<dil>/, çıktı docs/sefer/.
const T_SEFER = {
  tr: { ...T.tr, site: 'Vezir’in Seferi', heroTitle: ['Vezir’in', 'Seferi'], ogBase: 'https://yagiz-tyl.github.io/vezir/sefer/',
    heroText: 'Vezir’in yeni hesabı VezirBOT ile başlayan hikâye: sıfırdan 2800’e ve ötesine. Her adım yine maçla ölçülmüş hâliyle burada.',
    listNote: 'Yazılar bir seri, sırayla okunmak için yazıldı. Vezir’in ilk altı bölümü <a href="../index.html">Vezir’in Divanı</a>’nda.' },
  en: { ...T.en, site: 'The Vizier’s Campaign', heroTitle: ['The Vizier’s', 'Campaign'], ogBase: 'https://yagiz-tyl.github.io/vezir/sefer/',
    heroText: 'The story that begins with Vezir’s new account, VezirBOT: from zero to 2800 and beyond. Every step measured in games, as before.',
    listNote: 'The posts are a series, written to be read in order. Vezir’s first six parts are in <a href="../../en/index.html">The Vizier’s Divan</a>.' },
};
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

// ------------------------------------------------------------------ Markdown (küçük alt küme)
const ORN = '<div class="orn" role="separator"><span></span></div>';
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function inline(s) {
  const codes = [];
  s = s.replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return `\u0000${codes.length - 1}\u0000`; });
  s = esc(s).replace(/(\S)'(\S)/g, '$1’$2');
  s = s.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" loading="lazy">');
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, t, u) => `<a href="${u}"${/^https?:/.test(u) ? ' rel="noopener"' : ''}>${t}</a>`);
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  s = s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${esc(codes[+i])}</code>`);
  return s;
}
// Paşa'nın küçük portresi (derkenar ve yürüyen vezir için).
const head = () => `<svg class="pasha-face" viewBox="-100 -424 200 200" aria-hidden="true">${K.vezir(0, 0, 1, { mood: 'calm' })}</svg>`;
const mini = () => `<svg class="pasha-mini" viewBox="-110 -470 220 480" aria-hidden="true">${K.vezir(0, 0, 1, { mood: 'calm' })}</svg>`;
function markdown(src, t) {
  const lines = src.replace(/\r/g, '').split('\n');
  const out = []; let i = 0; let notes = false; const noteText = {};
  const para = [];
  const flush = () => { if (para.length) { out.push(`<p>${inline(para.join(' '))}</p>`); para.length = 0; } };
  while (i < lines.length) {
    const l = lines[i];
    if (/^```/.test(l)) {
      flush(); const buf = []; i++;
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
      i++; out.push(`<pre><code>${esc(buf.join('\n'))}</code></pre>`); continue;
    }
    if (!l.trim()) { flush(); i++; continue; }
    let m;
    if ((m = l.match(/^(#{1,3}) (.*)$/))) {
      flush(); const n = m[1].length; if (n === 1) { i++; continue; } // başlık şablonda
      if (n === 2 && m[2].trim() === t.notes) { notes = true; if (out[out.length - 1] === ORN) out[out.length - 1] = ORN.replace('class="orn"', 'class="orn notes-orn"'); out.push(`<h2 class="notes-h" id="notlar">${inline(m[2])}</h2>`); i++; continue; }
      const id = m[2].toLowerCase().replace(/[^a-z0-9çğıöşü]+/g, '-').replace(/^-|-$/g, '');
      out.push(`<h${n} id="${id}">${inline(m[2])}</h${n}>`); i++; continue;
    }
    if ((m = l.trim().match(/^https:\/\/lichess\.org\/([A-Za-z0-9]{8})$/))) {
      flush();
      out.push(gameCard(t, m[1]));
      i++; continue;
    }
    if (/^---+$/.test(l.trim())) { flush(); out.push(ORN); i++; continue; }
    if (/^>>> /.test(l)) {
      // Ölçüm kartı: ">>> +178 | ± 53 | açıklama | karar" → kenarda sayı + sabit ölçekli hata çubuğu (−150…+300 Elo).
      flush(); const [v, e, d, verdict] = l.slice(4).split('|').map((x) => x.trim());
      const num = (x) => parseFloat(x.replace('−', '-').replace('±', '').replace(',', '.').replace(/\s/g, '')) || 0;
      const val = num(v), err = num(e || '0'), X = (x) => Math.max(2, Math.min(218, ((x + 150) / 450) * 220)).toFixed(1);
      const bad = val < 0 || /ret|reject/i.test(verdict || '');
      const bar = `<svg class="olc-bar" viewBox="0 0 220 24" aria-hidden="true"><line x1="0" y1="12" x2="220" y2="12" class="ax"/>${[-100, 0, 100, 200, 300].map((t) => `<line x1="${X(t)}" y1="${t ? 9 : 4}" x2="${X(t)}" y2="${t ? 15 : 20}" class="${t ? 'tk' : 'zero'}"/>`).join('')}<rect x="${X(val - err)}" y="9" width="${(X(val + err) - X(val - err)).toFixed(1)}" height="6" rx="3" class="${bad ? 'r neg' : 'r'}"/><circle cx="${X(val)}" cy="12" r="4.5" class="${bad ? 'd neg' : 'd'}"/></svg>`;
      out.push({ dk: `<aside class="olc"><p class="olc-h">${t.measured}</p><p class="olc-n${bad ? ' neg' : ''}">${esc(v).replace(/^([+−-]|±)/, '<i class="sg">$1</i>')}${e ? `<span> ${esc(e)}</span>` : ''} <small>Elo</small></p>${bar}<p class="olc-d">${inline(d || '')}${verdict ? ` <b>${esc(verdict)}</b>` : ''}</p></aside>` });
      i++; continue;
    }
    if (/^>> /.test(l)) {
      flush(); const buf = [];
      while (i < lines.length && /^>> ?/.test(lines[i])) buf.push(lines[i++].replace(/^>> ?/, ''));
      out.push({ dk: `<aside class="dk">${head()}<p><span class="dk-h">${t.pasha}:</span> ${inline(buf.join(' '))}</p></aside>` }); continue;
    }
    if (/^> /.test(l)) {
      flush(); const buf = [];
      while (i < lines.length && /^> ?/.test(lines[i])) buf.push(lines[i++].replace(/^> ?/, ''));
      out.push(`<blockquote><p>${inline(buf.join(' '))}</p></blockquote>`); continue;
    }
    if (/^\|/.test(l)) {
      flush(); const rows = [];
      while (i < lines.length && /^\|/.test(lines[i])) rows.push(lines[i++]);
      const cells = (r) => r.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const head = cells(rows[0]); const body = rows.slice(2).map(cells);
      out.push(`<div class="table"><table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }
    if (/^(- |\d+\. )/.test(l)) {
      flush(); const ordered = /^\d+\. /.test(l); const items = [];
      while (i < lines.length && /^(- |\d+\. )/.test(lines[i])) {
        let it = lines[i++].replace(/^(- |\d+\. )/, '');
        while (i < lines.length && /^ {2,}\S/.test(lines[i])) it += ' ' + lines[i++].trim();
        const k = items.length + 1;
        if (notes && ordered) noteText[k] = inline(it);
        items.push(notes && ordered ? `<li id="fn-${k}">${inline(it)} <a class="fn-back" href="#ref-${k}" aria-label="${t.noteBack}">↩︎</a></li>` : `<li>${inline(it)}</li>`);
      }
      out.push(`<${ordered ? 'ol' : 'ul'}${notes && ordered ? ' class="notes"' : ''}>${items.join('')}</${ordered ? 'ol' : 'ul'}>`); continue;
    }
    para.push(l.trim()); i++;
  }
  flush();
  // Roman dipnotları: metindeki ¹ ² ³ … not listesine bağlanır; geniş ekranda aynı not kenarda da durur (sn-k).
  const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹'; const seen = new Set();
  const html = [];
  let lastBlock = -1;
  for (const b of out) {
    // Paşa'nın notu, hakkında konuştuğu (bir önceki) bloğun hizasında başlasın.
    if (typeof b === 'object') { html.splice(lastBlock < 0 ? html.length : lastBlock, 0, b.dk); if (lastBlock >= 0) lastBlock++; continue; }
    if (/class="(notes-h|notes)"/.test(b)) { html.push(b); continue; }
    const side = [];
    const body = b.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (m) => {
      const k = [...m].map((c) => SUP.indexOf(c)).join('');
      const first = !seen.has(k); seen.add(k);
      if (first && noteText[k]) side.push(`<aside class="sn" id="sn-${k}"><span class="sn-n">${k}</span> ${noteText[k]}</aside>`);
      return `<sup class="fn"><a href="#fn-${k}"${first ? ` id="ref-${k}"` : ''}>${k}</a></sup>`;
    });
    // Kenar notları, işaret ettikleri bloğun hizasında başlasın diye bloktan önce gelir.
    html.push(...side); lastBlock = html.length; html.push(body);
  }
  return html.join('\n');
}

// ------------------------------------------------------------------ Yazılar
function load(root, lang) {
  const dir = path.join(root, lang);
  return fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort().map((f) => {
    const raw = fs.readFileSync(path.join(dir, f), 'utf8');
    const m = raw.match(/^---\n([\s\S]*?)\n---\n/);
    const meta = {}; m[1].split('\n').forEach((l) => { const k = l.indexOf(':'); meta[l.slice(0, k).trim()] = l.slice(k + 1).trim(); });
    const body = raw.slice(m[0].length);
    const words = body.split(/\s+/).length;
    for (const k of ['baslik', 'ozet']) meta[k] = esc(meta[k]).replace(/(\S)'(\S)/g, '$1’$2');
    return { ...meta, seri: +meta.seri, body, file: f, minutes: Math.max(3, Math.round(words / 210)) };
  });
}
const fmtDate = (d, t) => { const [y, mo, da] = d.split('-').map(Number); return t.lang === 'tr' ? `${da} ${t.months[mo - 1]} ${y}` : `${t.months[mo - 1]} ${da}, ${y}`; };

// ------------------------------------------------------------------ Şablonlar
// Lichess oyunu: önce elle çizilmiş bir tahta kartı; sayfa kendi başına açıldıysa (GitHub Pages) yerine canlı tahta gelir.
function gameBoard() {
  let sq = '';
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if ((r + c) % 2) sq += `<rect x="${c * 30}" y="${r * 30}" width="30" height="30"/>`;
  return `<svg class="gc-board" viewBox="-6 -6 252 252" aria-hidden="true"><rect x="-6" y="-6" width="252" height="252" fill="#10224d"/><rect x="0" y="0" width="240" height="240" fill="#efe5cf"/><g fill="#d6c49c">${sq}</g>
    <g transform="translate(105 0)"><rect width="30" height="240" fill="#dcb468" opacity=".28"/></g>
    <g transform="translate(120 222) scale(.36)">${K.vezir(0, 0, 1, { mood: 'calm' })}</g></svg>`;
}
function gameCard(t, id) {
  const url = `https://lichess.org/${id}`;
  return `<figure class="game" data-game="${id}"><a class="gc" href="${url}" rel="noopener" target="_blank">${gameBoard()}<span class="gc-t"><span class="gc-h">${t.gameH}</span><span class="gc-p">${t.gameP}</span><span class="gc-b">${t.openGame}</span></span></a><figcaption><a href="${url}" rel="noopener">${t.openGame}</a></figcaption></figure>`;
}

function heroArt() {
  const w = 560, h = 720, cx = w / 2, by = h - 10;
  const arch = K.archPath(cx, by, 460, 660, 400);
  const outer = K.archPath(cx, by, 496, 690, 400);
  const mid = K.archPath(cx, by, 478, 675, 400);
  let stars = '';
  for (let r = 0; r < 14; r++) for (let c = 0; c < 9; c++) {
    const x = cx - 220 + c * 55 + (r % 2 ? 27 : 0), y = 90 + r * 44;
    if (x < cx - 222 || x > cx + 222) continue;
    stars += `<g class="st" style="animation-delay:${((r * 7 + c * 3) % 11) * 0.11}s">${K.star8(x, y, r % 3 === 0 ? 3.8 : 2.6, '#dcb468')}</g>`;
  }
  return `<svg class="hero-art" viewBox="0 0 ${w} ${h}" role="img" aria-label="Vezir Paşa, kemerin altında">
    <path d="${outer}" fill="none" stroke="#c39338" stroke-width="1.6"/>
    <path d="${mid}" fill="none" stroke="#dcb468" stroke-width="5" stroke-dasharray="2 5" opacity=".8"/>
    <path d="${arch}" fill="#0b1a3d"/>
    <clipPath id="ha"><path d="${arch}"/></clipPath>
    <g clip-path="url(#ha)">${stars}<circle cx="${cx + 130}" cy="170" r="40" fill="#dcb468"/><circle cx="${cx + 148}" cy="159" r="36" fill="#0b1a3d"/></g>
    ${K.vezir(cx, by, 1.12, { mood: 'calm' })}
  </svg>`;
}
const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-150 -480 300 300"><rect x="-150" y="-480" width="300" height="300" rx="56" fill="#10224d"/>${K.vezir(0, 0, 1, { mood: 'calm' })}</svg>`;

function layout({ t, title, desc, body, rel, cls, image }) {
  const alt = t.lang === 'tr' ? 'en/' : '';
  return `<!doctype html>
<html lang="${t.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
${image ? `<meta property="og:image" content="${t.ogBase}assets/kapaklar/${image}"><meta name="twitter:card" content="summary_large_image">` : ''}
<link rel="icon" href="${rel}assets/favicon.svg" type="image/svg+xml">
<link rel="preload" href="${rel}assets/fonts/Gloock-Regular.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${rel}assets/fonts/CrimsonPro-Regular.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${rel}assets/site.css">
</head>
<body class="${cls}">
<a class="skip" href="#icerik">${t.lang === 'tr' ? 'İçeriğe geç' : 'Skip to content'}</a>
<header class="bar">
  <a class="mark" href="${rel}${t.lang === 'tr' ? '' : 'en/'}index.html">${t.site}</a>
  <nav>
    <a href="${rel}${t.lang === 'tr' ? '' : 'en/'}index.html#bolumler">${t.nav.posts}</a>
    <a href="${BOT}" rel="noopener">${t.nav.bot}</a>
    <a href="${REPO}" rel="noopener">${t.nav.code}</a>
    <a href="${rel}${t.lang === 'tr' ? 'en/' : ''}index.html" lang="${t.other}" hreflang="${t.other}">${t.otherLabel}</a>
  </nav>
</header>
${body}
<footer class="foot">
  <div class="foot-in">
    <a class="foot-vezir" href="${REPO}" rel="noopener" aria-label="${t.footAria}"><svg viewBox="-110 -470 220 480" aria-hidden="true">${K.vezir(0, 0, 1, { mood: 'calm' })}</svg><span class="bubble" aria-hidden="true">${t.footHi}</span></a>
    <p>${t.footer}<br><a href="${REPO}" rel="noopener">${t.footerCode}</a></p>
  </div>
</footer>
</body>
</html>
`;
}
const postHref = (t, p, rel) => `${rel}${t.postDir}/${p.slug}.html`;

function home(t, posts) {
  const rel = t.lang === 'tr' ? '' : '../';
  const items = posts.map((p, i) => `
    <article class="plate ${i % 2 ? 'flip' : ''}">
      <a class="plate-img" href="${postHref(t, p, rel)}" tabindex="-1" aria-hidden="true"><img src="${rel}assets/kapaklar/${p.kapak}" alt="" width="1600" height="900" loading="${i ? 'lazy' : 'eager'}"></a>
      <div class="plate-text">
        <p class="num">${t.levha} ${ROMAN[p.seri]}</p>
        <h3><a href="${postHref(t, p, rel)}">${p.baslik}</a></h3>
        <p class="sum">${p.ozet}</p>
        <p class="meta">${fmtDate(p.tarih, t)}, ${t.read(p.minutes)}</p>
      </div>
    </article>`).join('');
  const body = `
<main id="icerik">
  <section class="hero">
    <div class="hero-text">
      <h1><span>${t.heroTitle[0]}</span> <span>${t.heroTitle[1]}</span></h1>
      <p>${t.heroText}</p>
      <a class="cta" href="${postHref(t, posts[0], rel)}">${t.heroCta}</a>
    </div>
    ${heroArt()}
  </section>
  <section class="plates" id="bolumler">
    <div class="plates-head"><h2>${t.listTitle}</h2><p>${t.listNote}</p></div>
    ${items}
  </section>
</main>`;
  return layout({ t, title: t.site, desc: t.heroText, body, rel, cls: 'home', image: posts[0].kapak });
}

function post(t, p, posts) {
  const rel = t.lang === 'tr' ? '../' : '../../';
  const i = posts.indexOf(p), prev = posts[i - 1], next = posts[i + 1];
  const html = markdown(p.body, t);
  const heads = [...html.matchAll(/<h2 id="([^"]+)">(.*?)<\/h2>/g)];
  const rail = `<aside class="rail" aria-label="${t.inThis}"><div class="rail-in">
      <p class="rail-num">${t.levha} ${ROMAN[p.seri]}</p>
      <p class="rail-h">${p.baslik}</p>
      <div class="toc-wrap"><ol class="toc">${heads.map(([, id, h]) => `<li><a href="#${id}">${h.replace(/<[^>]+>/g, '')}</a></li>`).join('')}</ol>
      <div class="walker">${mini()}</div></div>
      <p class="rail-left" data-min="${p.minutes}">${t.left(p.minutes)}</p>
    </div></aside>`;
  const body = `
<main id="icerik">
  <header class="post-head">
    <p class="num">${t.levha} ${ROMAN[p.seri]}</p>
    <h1>${p.baslik}</h1>
    <p class="sum">${p.ozet}</p>
    <p class="meta">${fmtDate(p.tarih, t)}, ${t.read(p.minutes)}</p>
  </header>
  <figure class="cover"><img src="${rel}assets/kapaklar/${p.kapak}" alt="" width="1600" height="900"></figure>
  <div class="progress" aria-hidden="true"><span></span></div>
  <div class="post-body">
  ${rail}
  <article class="prose">
${html}
  </article>
  </div>
  <nav class="pager">
    ${prev ? `<a class="prev" href="${postHref(t, prev, rel)}"><span>${t.prev}</span>${prev.baslik}</a>` : '<span></span>'}
    ${next ? `<a class="next" href="${postHref(t, next, rel)}"><span>${t.next}</span>${next.baslik}</a>` : `<a class="next" href="${rel}${t.lang === 'tr' ? '' : 'en/'}index.html#bolumler"><span>${t.back}</span>${t.listTitle}</a>`}
  </nav>
</main>
<script>${READER(t)}</script>`;
  return layout({ t, title: `${p.baslik} | ${t.site}`, desc: p.ozet, body, rel, cls: 'post', image: p.kapak });
}

// Okuma yardımcısı: ilerleme çubuğu, yürüyen vezir, bölüm haritasında o anki başlık, kenar notuna atlama.
const READER = (t) => `(() => {
  const prose = document.querySelector('.prose'), bar = document.querySelector('.progress span');
  const toc = [...document.querySelectorAll('.toc a')], wrap = document.querySelector('.toc-wrap'), walker = document.querySelector('.walker');
  const left = document.querySelector('.rail-left'), total = +left.dataset.min;
  const heads = toc.map((a) => document.getElementById(a.getAttribute('href').slice(1)));
  const L = ${t.left.toString()};
  let tick = false;
  const draw = () => {
    tick = false;
    const r = prose.getBoundingClientRect(), vh = innerHeight;
    const p = Math.min(1, Math.max(0, (vh * 0.35 - r.top) / (r.height - vh * 0.35)));
    bar.style.transform = 'scaleX(' + p + ')';
    walker.style.transform = 'translateY(' + (p * (wrap.clientHeight - walker.clientHeight)) + 'px)';
    left.textContent = L(Math.ceil(total * (1 - p) - 0.25));
    let cur = -1; heads.forEach((h, i) => { if (h && h.getBoundingClientRect().top < vh * 0.4) cur = i; });
    toc.forEach((a, i) => { a.classList.toggle('on', i === cur); a.classList.toggle('done', i < cur); });
  };
  addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(draw); } }, { passive: true });
  addEventListener('resize', draw); draw();
  if (window.self === window.top) document.querySelectorAll('figure.game').forEach((f) => {
    const id = f.dataset.game, fr = document.createElement('iframe');
    fr.src = 'https://lichess.org/embed/game/' + id + '?theme=brown&bg=light'; fr.title = 'Lichess ' + id; fr.loading = 'lazy';
    f.querySelector('.gc').replaceWith(fr);
  });
  document.querySelectorAll('sup.fn a').forEach((a) => a.addEventListener('click', (e) => {
    const sn = document.getElementById('sn-' + a.textContent);
    if (!sn || !sn.offsetParent || getComputedStyle(sn).float === 'none') return;
    e.preventDefault(); sn.classList.remove('flash'); void sn.offsetWidth; sn.classList.add('flash');
  }));
})();`;

// Lichess'e yapıştırmalık: başlık, giriş ve kapak ayrı alanlara; gövde düz markdown.
function lichessPack(t, p) {
  const tr = t.lang === 'tr';
  return `${tr ? 'BAŞLIK' : 'TITLE'}: ${p.baslik}
${tr ? 'GİRİŞ' : 'INTRO'}: ${p.ozet}
${tr ? 'KAPAK' : 'COVER'}: blog/kapaklar/${p.kapak}
${tr ? 'ETİKETLER' : 'TOPICS'}: Chess engine, Chess bot, Software Development
------------------------------------------------------------------ ${tr ? 'aşağıdan itibaren gövdeye yapıştır' : 'paste everything below into the body'}

${p.body.trim().replace(/^# .*\n+/, '').replace(/^>>> .*\n\n?/gm, '').replace(/^>> (.*)$/gm, `> *${t.pasha}:* $1`)}
`;
}

// ------------------------------------------------------------------ Üret
function writeFile(f, s) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); }
/** Bir blogu üret: root/<dil>/*.md → docs (site) + lich/<dil>/ (Lichess metinleri). Kapaklar: covers(f) true olanlar. */
function build(root, docs, TT, lich, covers) {
  fs.mkdirSync(path.join(docs, 'assets', 'kapaklar'), { recursive: true });
  for (const f of fs.readdirSync(path.join(__dirname, 'kapaklar')).filter((f) => f.endsWith('.jpg') && covers(f))) {
    execFileSync('convert', [path.join(__dirname, 'kapaklar', f), '-strip', '-quality', '84', '-sampling-factor', '4:2:0', path.join(docs, 'assets', 'kapaklar', f)]);
  }
  writeFile(path.join(docs, 'assets', 'favicon.svg'), favicon);
  for (const lang of ['tr', 'en']) {
    const t = TT[lang];
    if (!fs.existsSync(path.join(root, lang))) continue;
    const posts = load(root, lang);
    if (!posts.length) continue;
    writeFile(path.join(docs, lang === 'tr' ? '' : 'en', 'index.html'), home(t, posts));
    for (const p of posts) {
      writeFile(path.join(docs, t.postDir, `${p.slug}.html`), post(t, p, posts));
      writeFile(path.join(lich, lang, p.file), lichessPack(t, p));
    }
    console.log(path.relative(ROOT, docs) || 'docs', lang, posts.length, 'yazı');
  }
}
writeFile(path.join(DOCS, '.nojekyll'), '');
build(__dirname, DOCS, T, path.join(__dirname, 'lichess'), (f) => !f.startsWith('s'));
// Yeni blog kendi assets kopyasıyla docs/sefer/ altında (aynı şablonlar, aynı göreli yollar).
const SEFER = path.join(DOCS, 'sefer');
fs.cpSync(path.join(DOCS, 'assets', 'fonts'), path.join(SEFER, 'assets', 'fonts'), { recursive: true });
fs.copyFileSync(path.join(DOCS, 'assets', 'site.css'), path.join(SEFER, 'assets', 'site.css'));
build(path.join(__dirname, 'sefer'), SEFER, T_SEFER, path.join(__dirname, 'lichess-sefer'), (f) => f.startsWith('s'));
