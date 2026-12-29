// Tablo "kazanç" derken bot en kısa dtz'li hamleyi körü körüne oynamaz: motor, kazancı bozanları dışlayarak arar;
// konum tekrarlanınca tablonun sayacı sıfırlayan hamlesi oynanır. (2026-12-29 4l9npg1w: piyon bedava verildi, sonra üçlü
// tekrar.) Tablo cevapları Lichess'in o konumlar için verdiği gerçek değerler.
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { readFileSync, rmSync } from 'node:fs';

const here = path.dirname(fileURLToPath(import.meta.url));
const TOKEN = 'test-jetonu-gercek-degil';
const L = (dtz, dtm, zeroing, ...uci) => uci.map((u) => ({ uci: u, category: dtz ? 'loss' : 'draw', dtz, dtm, zeroing }));
const OYUN = {
  // 74. hamleden önce (7 taş, dtm yok): a2 kazancı bozmuyor ama piyonu verip işi zorlaştırıyor
  g1: { fen: '8/1p6/1kb2R2/8/8/p1K2n2/8/8 b - - 1 74', moves: '', tablo: [
    ...L(-2, null, true, 'a3a2'), ...L(-2, null, false, 'f3h2', 'f3h4', 'f3e5', 'f3g5', 'b6a5', 'b6a6', 'b6a7'),
    ...L(-4, null, false, 'f3g1', 'b6b5', 'b6c5', 'b6c7'), ...L(-6, null, false, 'f3e1'), ...L(0, null, false, 'f3d2', 'f3d4')] },
  // 119. hamledeki konum ikinci kez oluştu
  g2: { fen: '5R2/8/8/1p6/4b3/1kn1K3/8/8 b - - 33 119', moves: 'e4c2 e3d2 c2e4 d2e3', tablo: [...L(-2, -80, false, 'e4d5', 'e4b1'), ...L(-10, -80, true, 'b5b4')] },
};
const send = (res, o) => res.write(JSON.stringify(o) + '\n');
const seen = { g1: [], g2: [], tbHits: 0 };
let ev = null;
const games = {};
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  req.on('data', () => {});
  req.on('end', () => {
    const p = url.pathname;
    if (p === '/standard') {
      seen.tbHits++;
      const o = Object.values(OYUN).find((g) => g.fen.split(' ')[0] === url.searchParams.get('fen').split(' ')[0]);
      return res.end(JSON.stringify({ category: 'win', moves: o?.tablo ?? [] }));
    }
    if (req.headers.authorization !== `Bearer ${TOKEN}`) { res.writeHead(401).end(); return; }
    if (p === '/api/account') return res.end(JSON.stringify({ id: 'cvbot', username: 'CvBot', title: 'BOT' }));
    if (p.startsWith('/api/games/user/')) return res.end('');
    if (p === '/api/stream/event') { res.writeHead(200); ev = res; send(res, { type: 'gameStart', game: { gameId: 'g1' } }); return; }
    let m;
    if ((m = p.match(/^\/api\/bot\/game\/stream\/(g\d)$/))) {
      res.writeHead(200); games[m[1]] = res;
      send(res, { type: 'gameFull', id: m[1], white: { id: 'x', name: 'X' }, black: { id: 'cvbot', name: 'CvBot' }, initialFen: OYUN[m[1]].fen, state: { moves: OYUN[m[1]].moves, wtime: 60000, btime: 60000, winc: 2000, binc: 2000, status: 'started' } });
      return;
    }
    if ((m = p.match(/^\/api\/bot\/game\/(g\d)\/move\/(\w+)$/))) {
      const g = m[1]; seen[g].push(m[2]); res.end('{"ok":true}');
      setTimeout(() => {
        send(games[g], { type: 'gameState', moves: `${OYUN[g].moves} ${m[2]}`.trim(), wtime: 60000, btime: 60000, winc: 2000, binc: 2000, status: 'resign', winner: 'black' }); games[g].end();
        if (g === 'g1') setTimeout(() => send(ev, { type: 'gameStart', game: { gameId: 'g2' } }), 200);
      }, 100);
      return;
    }
    res.end('{}');
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const LOGTXT = path.join(here, '.test-tbw.txt');
const child = spawn(process.execPath, [path.join(here, 'lichess-bot.mjs')], {
  env: { ...process.env, LICHESS_TOKEN: TOKEN, LICHESS_URL: base, BOT_TB_URL: base, BOT_EXPLORER: '0',
    BOT_LOG_TXT: LOGTXT, BOT_LOG: path.join(here, '.test-tbw.jsonl'), BOT_PGN: path.join(here, '.test-tbw.pgn') },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let out = '';
child.stdout.on('data', (d) => (out += d)); child.stderr.on('data', (d) => (out += d));
const t0 = Date.now();
while (!seen.g2.length && Date.now() - t0 < 30000) await new Promise((r) => setTimeout(r, 50));
await new Promise((r) => setTimeout(r, 300));
child.kill(); server.close(); ev?.destroy();
const satir = (g) => (out.split('\n').find((l) => l.includes(`${g}: ${seen[g][0]} (`)) ?? '').slice(20, 130);
let ok = 0, n = 0;
const check = (c, msg) => { n++; if (c) { ok++; console.log('✔ ' + msg); } else console.log('✘ ' + msg); };
check(seen.tbHits >= 1, 'tabloya soruldu');
check(seen.g1.length === 1 && !['a3a2', 'f3d2', 'f3d4'].includes(seen.g1[0]), `piyon verilmedi, kazanç bozulmadı (${seen.g1[0]})`);
check(/d\d+ (-?\d+|M).*tablo: kazanç/.test(satir('g1')), `hamleyi motor seçti: ${satir('g1')}`);
check(seen.g2[0] === 'b5b4', `konum tekrarlanınca piyon sürüldü: ${satir('g2')}`);
for (const f of ['.test-tbw.txt', '.test-tbw.jsonl', '.test-tbw.pgn']) try { rmSync(path.join(here, f)); } catch {}
console.log(`${ok}/${n} kontrol geçti`);
process.exit(ok === n ? 0 : 1);
