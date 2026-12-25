// SPSA ile arama sayılarını ayarlama: her adımda bütün sayılar aynı anda rastgele +/− oynatılır, iki motor birkaç oyun
// oynar, sonuç yönünde küçük bir adım atılır. Motor AYAR=1 ile derlenmiş olmalı (sayılar UCI seçeneği olur).
//   node spsa.mjs ayar.json
// ayar.json: { fastchess, motor, evalFile, acilis, tc (ya da dugum: hamle başına sabit düğüm), es, oyun (adım başına, çift), adim (toplam adım), r (0.002), durum (dosya),
//              dur (bu dosya oluşursa durur), sayilar: "hepsi" ya da ["L2_BOL", ...], bas: { ad: başlangıç değeri }, secenek: { ad: değer } }
// Durum her adımda yazılır; aynı komut kaldığı yerden sürer. Sonuç güç kanıtı değildir: yeni sayılar ayrıca SPRT'den geçmeli.
import { readFileSync, writeFileSync, existsSync, appendFileSync, renameSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const A = { tc: '5+0.05', es: 10, oyun: 40, adim: 1000, r: 0.002, durum: 'spsa-durum.json', dur: 'DUR.txt', sayilar: 'hepsi', bas: {}, secenek: {},
  ...JSON.parse(readFileSync(process.argv[2], 'utf8').replace(/^\uFEFF/, '')) };
if (A.oyun % 2) throw new Error('oyun sayısı çift olmalı');
const ALFA = 0.602, GAMA = 0.101, DURUL = 0.1 * A.adim;

/** Motorun UCI listesinden ayarlanabilir sayılar; adım büyüklüğü verilmediyse aralığın 1/20'si */
export function oku(metin) {
  return [...metin.matchAll(/^option name ([A-Z][A-Z0-9]*_\w+) type spin default (-?\d+) min (-?\d+) max (-?\d+)/gm)]
    .map(([, ad, d, az, cok]) => ({ ad, deger: +d, az: +az, cok: +cok }));
}
const yuvarla = (x) => { const t = Math.floor(x); return t + (Math.random() < x - t ? 1 : 0); };
const kirp = (x, p) => Math.min(p.cok, Math.max(p.az, x));

let D;
if (existsSync(A.durum)) D = JSON.parse(readFileSync(A.durum, 'utf8'));
else {
  const u = spawnSync(A.motor, { input: 'uci\nquit\n', encoding: 'utf8' });
  let l = oku(u.stdout || '');
  if (A.sayilar !== 'hepsi') l = l.filter((p) => A.sayilar.includes(p.ad));
  if (!l.length) throw new Error('motorda ayarlanabilir sayı yok (AYAR=1 derlemesi mi?)');
  for (const p of l) { if (p.ad in A.bas) p.deger = A.bas[p.ad]; p.ilk = p.deger; p.adim = A.adimlar?.[p.ad] ?? Math.max(1, (p.cok - p.az) / 20); }
  D = { k: 0, oyun: 0, l };
}
const yaz = () => { writeFileSync(A.durum + '.yeni', JSON.stringify(D, null, 1)); renameSync(A.durum + '.yeni', A.durum); };
yaz();
let hata = 0;
while (D.k < A.adim) {
  if (existsSync(A.dur)) { console.log('DUR dosyası: durdu'); break; }
  const k = D.k + 1, arti = [], eksi = [], yon = [];
  for (const p of D.l) {
    const c = p.adim * (A.adim / k) ** GAMA, y = Math.random() < 0.5 ? 1 : -1;
    yon.push(y * c);
    arti.push(`option.${p.ad}=${kirp(yuvarla(p.deger + y * c), p)}`);
    eksi.push(`option.${p.ad}=${kirp(yuvarla(p.deger - y * c), p)}`);
  }
  const ortak = [...(A.dugum ? ['tc=inf', `nodes=${A.dugum}`] : [`tc=${A.tc}`]), ...(A.evalFile ? [`option.EvalFile=${A.evalFile}`] : []), ...Object.entries(A.secenek).map(([a, v]) => `option.${a}=${v}`)];
  const r = spawnSync(A.fastchess, ['-engine', `cmd=${A.motor}`, 'name=arti', ...ortak, ...arti, '-engine', `cmd=${A.motor}`, 'name=eksi', ...ortak, ...eksi,
    '-each', 'proto=uci', 'option.Threads=1', 'option.Move Overhead=20', '-openings', `file=${A.acilis}`, 'format=epd', 'order=random', '-srand', String(1 + Math.floor(Math.random() * 2 ** 31)),
    '-rounds', String(A.oyun / 2), '-games', '2', '-repeat', '-concurrency', String(A.es),
    '-resign', 'movecount=3', 'score=600', '-draw', 'movenumber=34', 'movecount=8', 'score=20', '-recover', '-ratinginterval', '0'], { encoding: 'utf8', maxBuffer: 1 << 28 });
  const m = [...(r.stdout || '').matchAll(/Games: (\d+), Wins: (\d+), Losses: (\d+), Draws: (\d+)/g)].at(-1);
  if (!m || +m[1] !== A.oyun) {
    appendFileSync(A.durum + '.hata.txt', `${new Date().toISOString()} adım ${k}: çıkış ${r.status} ${r.error ?? ''}\n${(r.stdout || '').slice(-1500)}\n${(r.stderr || '').slice(-1500)}\n`);
    if (++hata >= 5) { console.error('art arda 5 hata, durdu'); process.exit(1); }
    continue;
  }
  hata = 0;
  const fark = +m[2] - +m[3];
  D.l.forEach((p, i) => {
    // son adımda a/c² = r olacak biçimde azalan kazanç
    const c = p.adim * (A.adim / k) ** GAMA, R = A.r * ((A.adim + DURUL) / (k + DURUL)) ** ALFA * (p.adim / c) ** 2;
    p.deger = kirp(p.deger + R * yon[i] * fark, p);
  });
  D.k = k; D.oyun += A.oyun; yaz();
  appendFileSync(A.durum + '.csv', [k, D.oyun, fark, ...D.l.map((p) => p.deger.toFixed(1))].join(',') + '\n');
  if (k % 10 === 0) console.log(`adım ${k}/${A.adim}, ${D.oyun} oyun`);
}
console.log('EXTRA="' + D.l.map((p) => `-D${p.ad}=${Math.round(p.deger)}`).join(' ') + '"');
for (const p of D.l) console.log(p.ad.padEnd(16), String(p.ilk).padStart(6), '→', String(Math.round(p.deger)).padStart(6));
