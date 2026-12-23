// Erken beraberlik: güçlü rakibe (+100) karşı 15–30. hamlede, son iki değerlendirme eşitken bot hamleyle birlikte
// beraberlik teklif eder ve rakibin teklifini kabul eder. (Eşik testte BOT_EARLY_DRAW_CP ile gevşetildi:
// burada denetlenen, eşiğin kendisi değil bağlantılar; eşikler tests/bot.test.ts'te.)
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { rmSync } from 'node:fs';

const here = path.dirname(fileURLToPath(import.meta.url));
const TOKEN = 'test-jetonu-gercek-degil';
// Kilitli piyonlar, şahlar uzak: siyah h8↔g8 gidip gelir (her zaman yasal); 8 taş → tabloya sorulmaz
const FEN = '7k/8/3p4/2pPp3/2P1P3/8/8/K7 w - - 0 20';
const send = (res, o) => res.write(JSON.stringify(o) + '\n');
const seen = { moves: [], offers: [], drawYes: 0 };
let ev = null, game = null, played = [];
const clocks = { wtime: 60000, btime: 60000, winc: 1000, binc: 1000 };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  req.on('data', () => {});
  req.on('end', () => {
    const p = url.pathname;
    if (req.headers.authorization !== `Bearer ${TOKEN}`) { res.writeHead(401).end(); return; }
    if (p === '/api/account') return res.end(JSON.stringify({ id: 'cvbot', username: 'CvBot', title: 'BOT' }));
    if (p.startsWith('/api/games/user/')) return res.end('');
    if (p === '/api/stream/event') { res.writeHead(200); ev = res; send(res, { type: 'gameStart', game: { gameId: 'g1' } }); return; }
    let m;
    if ((m = p.match(/^\/api\/bot\/game\/stream\/(g\d)$/))) {
      res.writeHead(200); game = res;
      send(res, { type: 'gameFull', id: 'g1', white: { id: 'cvbot', name: 'CvBot', rating: 2500 }, black: { id: 'x', name: 'X', rating: 2700, title: 'BOT' }, initialFen: FEN, state: { moves: '', ...clocks, status: 'started' } });
      return;
    }
    if ((m = p.match(/^\/api\/bot\/game\/(g\d)\/move\/(\w+)$/))) {
      seen.moves.push(m[2]); seen.offers.push(url.searchParams.get('offeringDraw') === 'true');
      res.end('{"ok":true}');
      played.push(m[2], played.length % 4 === 0 ? 'h8g8' : 'g8h8');
      // İkinci hamleden sonra rakip de beraberlik teklif eder
      setTimeout(() => send(game, { type: 'gameState', moves: played.join(' '), ...clocks, status: 'started', ...(seen.moves.length >= 2 ? { bdraw: true } : {}) }), 50);
      return;
    }
    if ((m = p.match(/^\/api\/bot\/game\/(g\d)\/draw\/yes$/))) {
      seen.drawYes++; res.end('{"ok":true}');
      setTimeout(() => { send(game, { type: 'gameState', moves: played.join(' '), ...clocks, status: 'draw' }); game.end(); }, 50);
      return;
    }
    res.end('{}');
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const LOGTXT = path.join(here, '.test-draw.txt');
const child = spawn(process.execPath, [path.join(here, 'lichess-bot.mjs')], {
  env: { ...process.env, LICHESS_TOKEN: TOKEN, LICHESS_URL: base, BOT_TB_URL: base, BOT_EXPLORER: '0', BOT_EARLY_DRAW_CP: '10000',
    BOT_LOG_TXT: LOGTXT, BOT_LOG: path.join(here, '.test-draw.jsonl'), BOT_PGN: path.join(here, '.test-draw.pgn') },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let out = '';
child.stdout.on('data', (d) => (out += d)); child.stderr.on('data', (d) => (out += d));
const t0 = Date.now();
while (!seen.drawYes && seen.moves.length < 4 && Date.now() - t0 < 40000) await new Promise((r) => setTimeout(r, 50));
await new Promise((r) => setTimeout(r, 300));
child.kill(); server.close(); ev?.destroy();
let ok = 0, n = 0;
const check = (c, msg) => { n++; if (c) { ok++; console.log('✔ ' + msg); } else console.log('✘ ' + msg); };
check(seen.offers[0] === false, 'ilk hamlede teklif yok (tek değerlendirme yetmez)');
check(seen.offers[1] === true, 'ikinci hamleyle beraberlik teklif edildi');
check(seen.drawYes === 1 && seen.moves.length === 2, `rakibin teklifi kabul edildi, başka hamle yapılmadı (hamle ${seen.moves.length})`);
check(/beraberlik teklifi kabul edildi/.test(out), 'günlükte kabul satırı var');
if (ok !== n) console.log(out.split('\n').filter((l) => l.includes('g1')).slice(-8).join('\n'));
for (const f of ['.test-draw.txt', '.test-draw.jsonl', '.test-draw.pgn']) try { rmSync(path.join(here, f)); } catch {}
console.log(`${ok}/${n} kontrol geçti`);
process.exit(ok === n ? 0 : 1);
