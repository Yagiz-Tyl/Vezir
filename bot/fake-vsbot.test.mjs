// Günlük bot-bot oyun sınırı, ağ gerekmez. Son 24 saatte sınır kadar bota karşı oyun varsa (sayaç dosyasından):
// botlardan gelen davet "later" ile reddedilir, insanınki kabul edilir, kendi davetimiz gönderilmez.
// Sınır dolmamışsa bota karşı başlayan oyun sayaca yazılır.
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { rmSync, readFileSync, writeFileSync } from 'node:fs';

const here = path.dirname(fileURLToPath(import.meta.url));
const TOKEN = 'test-jetonu-gercek-degil';
const VSBOT = path.join(here, '.test-vsbot.json');
const send = (res, o) => res?.write(JSON.stringify(o) + '\n');
const seen = { declines: [], accepts: [], invites: 0 };
let eventRes = null;
const server = http.createServer((req, res) => {
  if (req.headers.authorization !== `Bearer ${TOKEN}`) { res.writeHead(401).end(); return; }
  const url = new URL(req.url, 'http://x');
  let body = '';
  req.on('data', (d) => (body += d));
  req.on('end', () => {
    const p = url.pathname;
    if (p === '/api/account') { res.writeHead(200).end(JSON.stringify({ id: 'cvbot', username: 'cvbot', title: 'BOT', perfs: { blitz: { rating: 2200, games: 50 } } })); return; }
    if (p.startsWith('/api/games/user/')) { res.writeHead(200).end(''); return; }
    if (p === '/api/stream/event') { eventRes = res; res.writeHead(200); return; }
    if (p === '/api/bot/online') { res.writeHead(200).end(JSON.stringify({ id: 'b1', username: 'B1', perfs: { blitz: { rating: 2200 } } }) + '\n'); return; }
    let m;
    if ((m = p.match(/^\/api\/challenge\/(\w+)\/decline$/))) { seen.declines.push([m[1], new URLSearchParams(body).get('reason')]); res.end('{}'); return; }
    if ((m = p.match(/^\/api\/challenge\/(\w+)\/accept$/))) { seen.accepts.push(m[1]); res.end('{}'); return; }
    if (p.startsWith('/api/challenge/')) { seen.invites++; res.end(JSON.stringify({ id: 'inv' + seen.invites })); return; }
    res.writeHead(200).end('{}');
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const env = { ...process.env, LICHESS_TOKEN: TOKEN, LICHESS_URL: `http://127.0.0.1:${server.address().port}`,
  BOT_AUTO_TICK_MS: '50', BOT_AUTO_GAP_MS: '50', BOT_DAILY_BOT_GAMES: '3', BOT_VSBOT_FILE: VSBOT,
  BOT_INVITES_FILE: path.join(here, '.test-vsbot-davetler.json'),
  BOT_LOG_TXT: path.join(here, '.test-vsbot.txt'), BOT_LOG: path.join(here, '.test-vsbot.jsonl'), BOT_PGN: path.join(here, '.test-vsbot.pgn') };
const ch = (id, title, name) => ({ type: 'challenge', challenge: { id, challenger: { id: name.toLowerCase(), name, ...(title ? { title } : {}) }, destUser: { id: 'cvbot' },
  variant: { key: 'standard' }, speed: 'blitz', rated: true, timeControl: { type: 'clock', limit: 180, increment: 2 } } });
// Son 24 saatte 3 bot oyunu (biri 25 saat önce: sayılmaz → sınır 3 ise dolu değil; 3 tane taze olunca dolu)
const now = Date.now();
writeFileSync(VSBOT, JSON.stringify([{ id: 'o1', at: now - 25 * 3600e3 }, { id: 'a', at: now - 5 * 3600e3 }, { id: 'b', at: now - 3600e3 }, { id: 'c', at: now - 60e3 }]));
const child = spawn(process.execPath, [path.join(here, 'lichess-bot.mjs'), '--auto'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
let out = ''; child.stdout.on('data', (d) => (out += d)); child.stderr.on('data', (d) => (out += d));
const t0 = Date.now();
while (!eventRes && Date.now() - t0 < 10000) await new Promise((r) => setTimeout(r, 20));
await new Promise((r) => setTimeout(r, 300));
send(eventRes, ch('cbot1', 'BOT', 'SomeBot'));
send(eventRes, ch('chum1', null, 'SomeHuman'));
await new Promise((r) => setTimeout(r, 1200));
child.kill(); eventRes?.destroy(); server.close();
let ok = 0, n = 0;
const check = (c, msg) => { n++; if (c) { ok++; console.log('✔ ' + msg); } else console.log('✘ ' + msg); };
check(seen.declines.some(([id, r]) => id === 'cbot1' && r === 'later'), `bot daveti "later" ile reddedildi (${JSON.stringify(seen.declines)})`);
check(seen.accepts.includes('chum1'), 'insan daveti kabul edildi');
check(seen.invites === 0, `sınır doluyken kendi davetimiz gitmedi (${seen.invites})`);
check(/günlük 3 bot oyunu doldu, \d\d:\d\d'e kadar/.test(out), 'günlükte sebep ve bekleme saati yazıyor');
check(/günlük bot oyunu sınırı dolu \(3\/24 sa\)/.test(out), 'otomatik davet duruşu günlükte');
// Sayaç: dolu olmayan durumda bota karşı başlayan oyun dosyaya yazılır (birim testte vsBotWaitUntil ayrıca denetleniyor)
check(JSON.parse(readFileSync(VSBOT, 'utf8')).length === 4, 'sayaç dosyası bozulmadı');
for (const f of ['.test-vsbot.txt', '.test-vsbot.jsonl', '.test-vsbot.pgn', '.test-vsbot.json', '.test-vsbot-davetler.json']) try { rmSync(path.join(here, f)); } catch {}
console.log(`${ok}/${n} kontrol geçti`);
process.exit(ok === n ? 0 : 1);
