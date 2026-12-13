// Tek örnek kilidi: aynı hesapla ikinci bot açılmaz (2026-12-11: 4 ve 11 iş parçacıklı botlar aynı anda çalıştı).
//   A çalışırken B → "DURDU" yazıp 3 koduyla çıkar; A zorla öldürülünce (kilit bayat) C açılabilir;
//   C düzgün kapatılınca (SIGTERM) kilit dosyası silinir. BOT_CONTACT verilince oyun sonu mesajı iletişim adını taşır.
import http from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const TOKEN = 'test-jetonu-kilit';
const lockDir = mkdtempSync(path.join(os.tmpdir(), 'vezir-kilit-'));
const TXT = path.join(lockDir, 'gunluk.txt');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const streams = [];
const srv = http.createServer((req, res) => {
  if (req.headers.authorization !== `Bearer ${TOKEN}`) return res.writeHead(401).end();
  const p = new URL(req.url, 'http://x').pathname;
  if (p === '/api/account') return res.end(JSON.stringify({ id: 'kilitbot', username: 'KilitBot', title: 'BOT', perfs: { blitz: { rating: 2400, games: 500 } } }));
  if (p === '/api/stream/event') { res.writeHead(200); streams.push(res); return; }
  res.writeHead(404).end();
});
await new Promise((r) => srv.listen(0, r));
const env = { ...process.env, LICHESS_TOKEN: TOKEN, LICHESS_URL: `http://127.0.0.1:${srv.address().port}`, BOT_LOCK_DIR: lockDir, BOT_LOG_TXT: TXT, BOT_LOG: path.join(lockDir, 'o.jsonl') };
const start = () => {
  const c = spawn(process.execPath, [path.join(here, 'lichess-bot.mjs')], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  c.out = ''; c.stdout.on('data', (d) => (c.out += d)); c.stderr.on('data', (d) => (c.out += d));
  c.code = undefined; c.on('exit', (code) => (c.code = code));
  return c;
};
const until = async (f, ms) => { const t0 = Date.now(); while (!f() && Date.now() - t0 < ms) await sleep(50); return f(); };
const lockFile = () => readdirSync(lockDir).find((f) => f.endsWith('.kilit'));

const A = start();
const aUp = await until(() => A.out.includes('olarak bağlanıldı'), 15_000);
const lockTaken = !!lockFile();
const B = start();
const bStopped = await until(() => B.code !== undefined, 15_000);
const bCode = B.code, bSaid = /DURDU: KilitBot hesabıyla başka bir bot zaten çalışıyor/.test(B.out);
A.kill('SIGKILL'); // çökme gibi: kilit dosyası kalır, süreç yok
await until(() => A.code !== undefined || A.signalCode, 5000);
await sleep(200);
const staleLeft = !!lockFile();
const C = start();
const cUp = await until(() => C.out.includes('olarak bağlanıldı'), 15_000);
C.kill('SIGTERM');
await until(() => C.code !== undefined, 5000);
await sleep(200);
const released = !lockFile();
// İletişim adı: --profil metni ve oyun sonu mesajı
const prof = spawn(process.execPath, [path.join(here, 'lichess-bot.mjs'), '--profil'], { env: { ...env, BOT_CONTACT: '@VezirDev' }, stdio: ['ignore', 'pipe', 'pipe'] });
let profOut = ''; prof.stdout.on('data', (d) => (profOut += d));
await new Promise((r) => prof.on('exit', r));
srv.close(); for (const s of streams) s.end();
const gunluk = existsSync(TXT) ? readFileSync(TXT, 'utf8') : '';
rmSync(lockDir, { recursive: true, force: true });

const checks = [
  ['ilk bot bağlandı ve kilidi aldı', aUp && lockTaken],
  ['ikinci bot (aynı hesap) 3 koduyla durdu', bStopped && bCode === 3],
  ['ikinci bot nedenini açıkça yazdı', bSaid && /DURDU/.test(gunluk)],
  ['zorla öldürülen botun kilidi kaldı ama bayat sayıldı, yeni bot açıldı', staleLeft && cUp],
  ['düzgün kapanan bot kilidi sildi', released],
  ['profil metni iletişim adını taşıyor (@ başta olsa da)', profOut.includes('message @VezirDev') && profOut.includes('github.com/Yagiz-Tyl/vezir')],
];
let ok = 0;
for (const [n, p] of checks) { console.log(`${p ? '✔' : '✘'} ${n}`); if (p) ok++; }
console.log(`${ok}/${checks.length} kontrol geçti`);
if (ok !== checks.length) console.log(A.out, '\n---\n', B.out, '\n---\n', C.out);
process.exit(ok === checks.length ? 0 : 1);
