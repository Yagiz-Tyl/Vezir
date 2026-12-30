// Açılış süzgeci (BOT_KITAP_SUZGEC): usta istatistiği kötü bir hamle önerirse motor onu eler; iyi hamle olduğu gibi oynanır;
// süzgeç kapalıyken (varsayılan) kitap hamlesine karışılmaz. Ağ gerekmez.
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { rmSync, writeFileSync } from 'node:fs';

const here = path.dirname(fileURLToPath(import.meta.url));
const TOKEN = 'test-jetonu-gercek-degil';
const send = (res, o) => res.write(JSON.stringify(o) + '\n');

/**
 * Bir oyun açılır, usta istatistiği yalnız `kitap` hamlesini bilir; botun ilk hamlesi ve günlüğü döner.
 * `dosya`: BOT_KITAP içeriği; `dosya2`: BOT_KITAP2 içeriği; `rakip`: rakibin puanı; `oran`: BOT_KITAP2_ORAN; `cevap`: ilk hamleden sonra rakibin hamlesi (o zaman botun ikinci hamlesi de beklenir).
 */
async function dene(kitap, suzgec, { dosya = null, cevap = null, dosya2 = null, rakip = null, oran = '' } = {}) {
  let ilk = null, ikinci = null, usta = 0, oyun = null;
  const kitapYolu = path.join(here, '.test-kitap.json');
  const kitapYolu2 = path.join(here, '.test-kitap2.json');
  if (dosya !== null) writeFileSync(kitapYolu, dosya);
  if (dosya2 !== null) writeFileSync(kitapYolu2, dosya2);
  const state = (moves) => ({ moves, wtime: 60000, btime: 60000, winc: 1000, binc: 1000, status: 'started' });
  const server = http.createServer((req, res) => {
    const p = new URL(req.url, 'http://x').pathname;
    req.on('data', () => {});
    req.on('end', () => {
      if (p === '/masters') usta++;
      if (p === '/masters') return res.end(JSON.stringify({ moves: [{ uci: kitap, white: 5000, draws: 5000, black: 5000 }] }));
      if (p === '/api/account') return res.end(JSON.stringify({ id: 'cvbot', username: 'CvBot', title: 'BOT' }));
      if (p.startsWith('/api/games/user/')) return res.end('');
      if (p === '/api/stream/event') { res.writeHead(200); send(res, { type: 'gameStart', game: { gameId: 'g1' } }); return; }
      if (p === '/api/bot/game/stream/g1') {
        res.writeHead(200);
        oyun = res;
        send(res, { type: 'gameFull', id: 'g1', white: { id: 'cvbot', name: 'CvBot', rating: 2880 }, black: { id: 'x', name: 'X', ...(rakip ? { rating: rakip } : {}) }, initialFen: 'startpos', state: state('') });
        return;
      }
      const m = p.match(/^\/api\/bot\/game\/g1\/move\/(\w+)$/);
      if (m && !ilk) {
        ilk = m[1];
        if (cevap) send(oyun, { type: 'gameState', ...state(`${ilk} ${cevap}`) });
      } else if (m) ikinci ??= m[1];
      res.end('{"ok":true}');
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const f = ['txt', 'jsonl', 'pgn'].map((x) => path.join(here, `.test-kitap.${x}`));
  const child = spawn(process.execPath, [path.join(here, 'lichess-bot.mjs')], {
    env: { ...process.env, LICHESS_TOKEN: TOKEN, LICHESS_URL: base, BOT_TB_URL: base, BOT_EXPLORER_URL: base, BOT_KITAP_SUZGEC: suzgec, BOT_KITAP: dosya === null ? '' : kitapYolu, BOT_KITAP_PAY: '', BOT_KITAP2: dosya2 === null ? '' : kitapYolu2, BOT_KITAP2_ALT: '', BOT_KITAP2_ORAN: oran,
      BOT_LOG_TXT: f[0], BOT_LOG: f[1], BOT_PGN: f[2] },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let out = '';
  child.stdout.on('data', (d) => (out += d)); child.stderr.on('data', (d) => (out += d));
  const t0 = Date.now();
  while (!(cevap ? ikinci : ilk) && Date.now() - t0 < 30000) await new Promise((r) => setTimeout(r, 50));
  await new Promise((r) => setTimeout(r, 200));
  child.kill(); server.closeAllConnections(); server.close();
  for (const x of [...f, kitapYolu, kitapYolu2]) try { rmSync(x); } catch {}
  return { ilk, ikinci, usta, out };
}

let ok = 0, n = 0;
const check = (c, msg) => { n++; if (c) { ok++; console.log('✔ ' + msg); } else console.log('✘ ' + msg); };
const kapali = await dene('g2g4', '0');
check(kapali.ilk === 'g2g4', `süzgeç kapalı: kitap hamlesi oynandı (${kapali.ilk})`);
const kotu = await dene('g2g4', '20');
check(kotu.ilk && kotu.ilk !== 'g2g4', `süzgeç açık: g2g4 elendi, motor oynadı (${kotu.ilk})`);
check(/kitap hamlesi g2g4 elendi/.test(kotu.out), 'günlükte elenen hamle yazıyor');
const iyi = await dene('e2e4', '20');
check(iyi.ilk === 'e2e4' && !/elendi/.test(iyi.out), `süzgeç açık: iyi kitap hamlesi oynandı (${iyi.ilk})`);

// Kitap dosyası (BOT_KITAP)
const BASLANGIC = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -';
const dosya = JSON.stringify({ surum: 1, konumlar: { [BASLANGIC]: [['a2a3', 20], ['h2h4', -50]] } });
// kapalıyken: usta hamlesi oynanır, ikinci hamlede de sorulur
const eski = await dene('e2e4', '0', { cevap: 'e7e5' });
check(eski.ilk === 'e2e4' && eski.usta >= 2, `BOT_KITAP kapalı: usta oyunları kullanıldı (${eski.ilk}, ${eski.usta} sorgu)`);
const acik = await dene('e2e4', '20', { dosya, cevap: 'e7e5' });
check(acik.ilk === 'a2a3' && /a2a3 \(kitap,/.test(acik.out) && !/elendi/.test(acik.out), `kitap dosyası: hamle süzgeçsiz oynandı, günlükte 'kitap' (${acik.ilk})`);
check(acik.ikinci && acik.usta === 0 && /\(d\d+ /.test(acik.out), `kitap bitince usta sorgusu yok, motor düşündü (${acik.ikinci}, ${acik.usta} sorgu)`);
for (const [ad, icerik] of [['JSON değil', '{bozuk'], ['yanlış sürüm', '{"surum":2,"konumlar":{}}']]) {
  const bozuk = await dene('e2e4', '0', { dosya: icerik });
  check(bozuk.ilk === 'e2e4' && bozuk.usta >= 1 && (bozuk.out.match(/kitap dosyası kullanılamıyor/g) ?? []).length === 1, `bozuk dosya (${ad}): bir satır günlük, eski yol (${bozuk.ilk})`);
}
// İkinci kitap (BOT_KITAP2): yalnız 2900 altı rakibe; konum onda yoksa ilk kitap; satır yoksa eski davranış
const dosya2 = JSON.stringify({ surum: 1, konumlar: { [BASLANGIC]: [['b2b3', 20]] } });
const k2 = async (ad, secenek, hamle, yazi) => { const r = await dene('e2e4', '20', { dosya, ...secenek }); check(r.ilk === hamle && r.out.includes(`${hamle} (${yazi},`), `${ad} (${r.ilk})`); };
await k2('ikinci kitap: 2700 puanlı rakibe', { dosya2, rakip: 2700 }, 'b2b3', 'kitap 2');
await k2('ikinci kitap: 2950 puanlı rakibe eski kitap', { dosya2, rakip: 2950 }, 'a2a3', 'kitap');
await k2('ikinci kitap: puanı bilinmeyen rakibe eski kitap', { dosya2 }, 'a2a3', 'kitap');
await k2('ikinci kitap: oran 0 iken eski kitap', { dosya2, rakip: 2700, oran: '0' }, 'a2a3', 'kitap');
await k2('ikinci kitapta konum yoksa eski kitap', { dosya2: '{"surum":1,"konumlar":{}}', rakip: 2700 }, 'a2a3', 'kitap');
await k2('ikinci kitap bozuksa eski kitap', { dosya2: '{bozuk', rakip: 2700 }, 'a2a3', 'kitap');
await k2('ikinci kitap satırı yokken eski kitap', { rakip: 2700 }, 'a2a3', 'kitap');
console.log(`${ok}/${n} kontrol geçti`);
process.exit(ok === n ? 0 : 1);
