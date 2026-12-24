// Açılış süzgeci (BOT_KITAP_SUZGEC): usta istatistiği kötü bir hamle önerirse motor onu eler; iyi hamle olduğu gibi oynanır;
// süzgeç kapalıyken (varsayılan) kitap hamlesine karışılmaz. Ağ gerekmez.
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { rmSync } from 'node:fs';

const here = path.dirname(fileURLToPath(import.meta.url));
const TOKEN = 'test-jetonu-gercek-degil';
const send = (res, o) => res.write(JSON.stringify(o) + '\n');

/** Bir oyun açılır, kitap yalnız `kitap` hamlesini bilir; botun ilk hamlesi ve günlüğü döner. */
async function dene(kitap, suzgec) {
  let ilk = null;
  const server = http.createServer((req, res) => {
    const p = new URL(req.url, 'http://x').pathname;
    req.on('data', () => {});
    req.on('end', () => {
      if (p === '/masters') return res.end(JSON.stringify({ moves: [{ uci: kitap, white: 5000, draws: 5000, black: 5000 }] }));
      if (p === '/api/account') return res.end(JSON.stringify({ id: 'cvbot', username: 'CvBot', title: 'BOT' }));
      if (p.startsWith('/api/games/user/')) return res.end('');
      if (p === '/api/stream/event') { res.writeHead(200); send(res, { type: 'gameStart', game: { gameId: 'g1' } }); return; }
      if (p === '/api/bot/game/stream/g1') {
        res.writeHead(200);
        send(res, { type: 'gameFull', id: 'g1', white: { id: 'cvbot', name: 'CvBot' }, black: { id: 'x', name: 'X' }, initialFen: 'startpos', state: { moves: '', wtime: 60000, btime: 60000, winc: 1000, binc: 1000, status: 'started' } });
        return;
      }
      const m = p.match(/^\/api\/bot\/game\/g1\/move\/(\w+)$/);
      if (m) ilk ??= m[1];
      res.end('{"ok":true}');
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const f = ['txt', 'jsonl', 'pgn'].map((x) => path.join(here, `.test-kitap.${x}`));
  const child = spawn(process.execPath, [path.join(here, 'lichess-bot.mjs')], {
    env: { ...process.env, LICHESS_TOKEN: TOKEN, LICHESS_URL: base, BOT_TB_URL: base, BOT_EXPLORER_URL: base, BOT_KITAP_SUZGEC: suzgec,
      BOT_LOG_TXT: f[0], BOT_LOG: f[1], BOT_PGN: f[2] },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let out = '';
  child.stdout.on('data', (d) => (out += d)); child.stderr.on('data', (d) => (out += d));
  const t0 = Date.now();
  while (!ilk && Date.now() - t0 < 30000) await new Promise((r) => setTimeout(r, 50));
  await new Promise((r) => setTimeout(r, 200));
  child.kill(); server.closeAllConnections(); server.close();
  for (const x of f) try { rmSync(x); } catch {}
  return { ilk, out };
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
console.log(`${ok}/${n} kontrol geçti`);
process.exit(ok === n ? 0 : 1);
