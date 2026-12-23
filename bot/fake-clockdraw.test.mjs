// Saat beraberliği: artışsız oyunda tablo "beraberlik" derken saatte gerideysek bot hamlesiyle beraberlik teklif eder
// ve rakibin teklifini kabul eder. (2026-12-19 FpqTJpXQ, 1+0: aynı renk filli F+2P – F+P, tablo beraberlik, biz 7 sn
// rakip 15 sn; rakibin 10 teklifi yok sayılıp 38 hamle sonra süreden kaybedilmişti.)
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { rmSync } from 'node:fs';

const here = path.dirname(fileURLToPath(import.meta.url));
const TOKEN = 'test-jetonu-gercek-degil';
const FEN = '8/8/3b2p1/7p/7P/5k1K/1B6/8 b - - 10 67'; // siyah (bot) oynar; 7 taş
const send = (res, o) => res.write(JSON.stringify(o) + '\n');
const seen = { moves: [], offers: [], drawYes: 0, tbHits: 0 };
let ev = null, game = null;
const clocks = { wtime: 15000, btime: 7000, winc: 0, binc: 0 };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  req.on('data', () => {});
  req.on('end', () => {
    const p = url.pathname;
    if (p === '/standard') {
      seen.tbHits++;
      return res.end(JSON.stringify({ category: 'draw', moves: [
        { uci: 'd6e5', category: 'draw', dtz: 0, dtm: null },
        { uci: 'f3e4', category: 'draw', dtz: 0, dtm: null },
        { uci: 'd6c7', category: 'draw', dtz: 0, dtm: null },
      ] }));
    }
    if (req.headers.authorization !== `Bearer ${TOKEN}`) { res.writeHead(401).end(); return; }
    if (p === '/api/account') return res.end(JSON.stringify({ id: 'cvbot', username: 'CvBot', title: 'BOT' }));
    if (p.startsWith('/api/games/user/')) return res.end('');
    if (p === '/api/stream/event') { res.writeHead(200); ev = res; send(res, { type: 'gameStart', game: { gameId: 'g1' } }); return; }
    let m;
    if ((m = p.match(/^\/api\/bot\/game\/stream\/(g\d)$/))) {
      res.writeHead(200); game = res;
      send(res, { type: 'gameFull', id: 'g1', white: { id: 'x', name: 'X', rating: 2870, title: 'BOT' }, black: { id: 'cvbot', name: 'CvBot', rating: 2850 }, initialFen: FEN, state: { moves: '', ...clocks, status: 'started' } });
      return;
    }
    if ((m = p.match(/^\/api\/bot\/game\/(g\d)\/move\/(\w+)$/))) {
      seen.moves.push(m[2]); seen.offers.push(url.searchParams.get('offeringDraw') === 'true');
      res.end('{"ok":true}');
      // Rakip (beyaz) fili oynar ve kendisi de beraberlik teklif eder
      setTimeout(() => send(game, { type: 'gameState', moves: `${m[2]} b2c1`, ...clocks, btime: 6800, status: 'started', wdraw: true }), 50);
      return;
    }
    if ((m = p.match(/^\/api\/bot\/game\/(g\d)\/draw\/yes$/))) {
      seen.drawYes++; res.end('{"ok":true}');
      setTimeout(() => { send(game, { type: 'gameState', moves: `${seen.moves[0]} b2c1`, ...clocks, status: 'draw' }); game.end(); }, 50);
      return;
    }
    res.end('{}');
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const LOGTXT = path.join(here, '.test-clockdraw.txt');
const child = spawn(process.execPath, [path.join(here, 'lichess-bot.mjs')], {
  env: { ...process.env, LICHESS_TOKEN: TOKEN, LICHESS_URL: base, BOT_TB_URL: base, BOT_EXPLORER: '0',
    BOT_LOG_TXT: LOGTXT, BOT_LOG: path.join(here, '.test-clockdraw.jsonl'), BOT_PGN: path.join(here, '.test-clockdraw.pgn') },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let out = '';
child.stdout.on('data', (d) => (out += d)); child.stderr.on('data', (d) => (out += d));
const t0 = Date.now();
while (!seen.drawYes && seen.moves.length < 3 && Date.now() - t0 < 30000) await new Promise((r) => setTimeout(r, 50));
await new Promise((r) => setTimeout(r, 300));
child.kill(); server.close(); ev?.destroy();
let ok = 0, n = 0;
const check = (c, msg) => { n++; if (c) { ok++; console.log('✔ ' + msg); } else console.log('✘ ' + msg); };
check(seen.tbHits >= 1, 'tabloya soruldu');
check(seen.offers[0] === true, 'ilk hamleyle beraberlik teklif edildi (tablo beraberlik, saatte gerideyiz)');
check(seen.drawYes === 1 && seen.moves.length === 1, `rakibin teklifi kabul edildi, başka hamle yapılmadı (hamle ${seen.moves.length})`);
check(/beraberlik teklifi kabul edildi.*tablo: beraberlik/.test(out), 'günlükte kabul satırı ve sebebi var');
if (ok !== n) console.log(out.split('\n').filter((l) => l.includes('g1')).slice(-8).join('\n'));
for (const f of ['.test-clockdraw.txt', '.test-clockdraw.jsonl', '.test-clockdraw.pgn']) try { rmSync(path.join(here, f)); } catch {}
console.log(`${ok}/${n} kontrol geçti`);
process.exit(ok === n ? 0 : 1);
