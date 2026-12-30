import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.CV_BOT_NO_MAIN = '1';
const { thinkTime } = await import('../bot/lichess-bot.ts');

test('bot süre yönetimi: makul, sınırlı ve süreyi aşmaz', () => {
  const blitz = thinkTime(180_000, 2_000, 10); // 3+2, açılış
  assert.ok(blitz > 3_000 && blitz < 10_000, String(blitz));
  for (const [rem, inc] of [[1_000, 0], [5_000, 0], [30_000, 0], [600_000, 5_000], [200, 0]]) {
    const t = thinkTime(rem, inc, 60);
    assert.ok(t >= 30, `en az 30 ms: ${t}`);
    assert.ok(t <= Math.max(30, rem * 0.1), `kalan sürenin %10'unu aşmaz: ${rem} → ${t}`);
  }
  assert.ok(thinkTime(600_000, 0, 0) < thinkTime(600_000, 0, 80), 'oyun ilerledikçe hamle başına daha çok süre');
});

test('bot süre yönetimi: 3+2 oyunda 2 sn gecikmeyle bile 90. hamlede saat 15 sn üstünde kalır', () => {
  for (const lat of [300, 1000, 2000]) {
    let R = 180_000;
    for (let mv = 0; mv < 90; mv++) R = R - (mv < 6 ? 0 : thinkTime(R, 2000, mv * 2, lat)) - lat + 2000;
    assert.ok(R > 15_000, `gecikme ${lat}: kalan ${R}`);
  }
});

test('ponder isabetinde ek süre: önceden düşünülen süre düşülür, en az bütçenin %20si', async () => {
  const { ponderHitExtra } = await import('../bot/lichess-bot.ts');
  assert.equal(ponderHitExtra(1000, 0, 'new'), 1000);
  assert.equal(ponderHitExtra(1000, 300, 'new'), 700);
  assert.equal(ponderHitExtra(1000, 5000, 'new'), 200);
  assert.ok(ponderHitExtra(5000, 4500, 'new') >= 1000);
});

test('yeni süre planı: yumuşak ≤ sert, sert kalan sürenin %25\'ini aşmaz', async () => {
  const { timePlan, contemptFor } = await import('../bot/lichess-bot.ts');
  const old = timePlan(180_000, 2_000, 10, 300, 'old');
  assert.equal(old.soft, 0);
  const p = timePlan(180_000, 2_000, 10, 300, 'new');
  assert.ok(p.soft > old.hard * 0.9 && p.soft <= p.hard, JSON.stringify([p, old]));
  for (const [rem, inc] of [[1_000, 0], [5_000, 0], [30_000, 0], [600_000, 5_000], [200, 0], [8_000, 2_000]]) {
    const q = timePlan(rem, inc, 60, 300, 'new');
    assert.ok(q.soft >= 20 && q.soft <= q.hard, JSON.stringify(q));
    if (rem > 2_000) assert.ok(q.hard <= Math.max(30, rem * 0.25), `sert sınır ${q.hard} / ${rem}`);
  }
  assert.equal(contemptFor(120_000, 20_000), 40);
  assert.equal(contemptFor(30_000, 20_000), 0);
  assert.equal(contemptFor(120_000, 60_000), 0);
});

test('oyun sonu tablosu: mat eden hamle (dtm boş olsa da) önce, tekrara giden hamle elenir', async () => {
  const { pickTbMove } = await import('../bot/online-data.ts');
  // 2026-12-05 simpleEval maçı: mat 1 hamledeyken bot "mat 2" hamlesini seçip üçlü tekrarla berabere kaldı
  const moves = [
    { uci: 'h1e4', category: 'loss', dtz: -2, dtm: -2 },
    { uci: 'b2b1q', category: 'loss', dtz: 0, dtm: null, checkmate: true },
    { uci: 'h1g2', category: 'loss', dtz: -2, dtm: -2 },
  ];
  assert.equal(pickTbMove(moves)?.uci, 'b2b1q');
  const noMate = moves.filter((m) => !m.checkmate);
  assert.equal(pickTbMove(noMate, null, ['h1e4'])?.uci, 'h1g2');
  assert.equal(pickTbMove(noMate.slice(0, 1), null, ['h1e4'])?.uci, 'h1e4', 'başka seçenek yoksa yine oynar');
});

test('oyun sonu tablosu: mat 50 hamle sayacı dolmadan gelmiyorsa sayacı sıfırlayan yol (dtz) seçilir', async () => {
  const { pickTbMove } = await import('../bot/online-data.ts');
  const moves = [
    { uci: 'a1a2', category: 'loss', dtz: -30, dtm: -41 }, // en kısa mat ama sayacı sıfırlamıyor
    { uci: 'b5c6', category: 'loss', dtz: -1, dtm: -55 },  // taş alıyor / piyon sürüyor
  ];
  assert.equal(pickTbMove(moves, null, [], 0)?.uci, 'a1a2', 'sayaç boşken en kısa mat');
  assert.equal(pickTbMove(moves, null, [], 70)?.uci, 'b5c6', 'sayaç 70 iken 41 yarım hamlelik mat yetişmez');
  assert.equal(pickTbMove([{ uci: 'x', category: 'loss', dtz: -9, dtm: null }, { uci: 'y', category: 'loss', dtz: -3, dtm: null }])?.uci, 'y', 'dtm yoksa dtz');
});

test('oyun sonu tablosu: kazançta hamleyi motor seçer; ilerleme durunca piyon sürüşü ertelenmez', async () => {
  const { konumTekrarlandi, pickTbMove } = await import('../bot/online-data.ts');
  // 2026-12-29 4l9npg1w, Lichess tablosunun gerçek cevapları. Sıfırlayan hamlenin (zeroing) dtz'si yeni evrenindir.
  const L = (uci: string, dtz: number, dtm: number | null, zeroing = false) => ({ uci, category: 'loss', dtz, dtm, zeroing });
  // 74. hamle: a2 kazancı bozmuyor ama piyonu bedava veriyor. Tablo yalnız kazancı bozan Ad2/Ad4'ü eler, gerisi motorun
  const h74 = [L('a3a2', -2, null, true), L('f3e5', -2, null), L('b6c5', -4, null), { uci: 'f3d2', category: 'draw', dtz: 0, dtm: null }, { uci: 'f3d4', category: 'draw', dtz: 0, dtm: null }];
  const p74 = pickTbMove(h74, null, [], 1)!;
  assert.equal(p74.zorla, false);
  assert.deepEqual(p74.losing, ['f3d2', 'f3d4']);
  assert.deepEqual(pickTbMove(h74, null, ['b6c5'], 1)!.losing, ['b6c5', 'f3d2', 'f3d4'], 'tekrara giden de elenir');
  // 119. hamle: konum tekrarlandıysa ya da sayaç 40'a geldiyse b4 oynanır, "birazdan sürerim" diyen Fc2 değil
  const h119 = [L('e4c2', -2, -80), L('b5b4', -10, -80, true)];
  assert.equal(pickTbMove(h119, null, [], 33)?.zorla, false);
  for (const [sayac, tikandi] of [[33, true], [40, false]] as const) {
    const p = pickTbMove(h119, null, [], sayac, tikandi)!;
    assert.deepEqual([p.uci, p.zorla], ['b5b4', true]);
  }
  // Mat sayaç dolmadan geliyorsa eskisi gibi en kısa mat
  assert.deepEqual([pickTbMove(h119, null, [], 0)?.uci, pickTbMove(h119, null, [], 0)?.zorla], ['e4c2', true]);
  // 75. hamle: eşitlikte vezire terfi
  assert.equal(pickTbMove([L('a2a1b', -2, null, true), L('a2a1q', -2, null, true)], null, [], 1, true)?.uci, 'a2a1q');
  const bas = '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1', tur = ['e1d1', 'e8d8', 'd1e1', 'd8e8'];
  assert.equal(konumTekrarlandi(bas, tur.slice(0, 3)), false);
  assert.equal(konumTekrarlandi(bas, tur), true);
  assert.equal(konumTekrarlandi(bas, [...tur, 'e2e4']), false, 'piyon sürülünce baştan sayılır');
});

test('bot sohbeti: Lichess botların link içeren mesajlarını attığı için hiçbir mesajda link yok', async () => {
  const { GOODBYE, chatReply, hasLichessLink } = await import('../bot/lichess-bot.ts');
  // lila RawHtml.urlPattern davranışı
  assert.ok(hasLichessLink('github.com/Yagiz-Tyl/vezir'));
  assert.ok(hasLichessLink('see https://example.net'));
  assert.ok(hasLichessLink('lichess.org'));
  assert.ok(!hasLichessLink('GitHub: Yagiz-Tyl/vezir'));
  assert.ok(GOODBYE.length <= 140, String(GOODBYE.length));
  assert.ok(!hasLichessLink(GOODBYE), GOODBYE);
  const ctx = { engine: 'C/WASM + NNUE', version: 'Vezir 1.0', evalCp: 35, depth: 20 };
  for (const c of ['!help', '!eval', '!engine', '!github', '!source']) {
    const r = chatReply(c, ctx);
    assert.ok(r && r.length <= 140 && !hasLichessLink(r), `${c}: ${r}`);
  }
});

test('takılan oyun bekçisi: rakip ilk hamleyi yapmazsa iptal, saat bitip haber yoksa yenile, sonunda bırak', async () => {
  const { stallAction } = await import('../bot/lichess-bot.ts');
  const base = { now: 0, oppToMove: true, plies: 1, lastChangeAt: 0, oppClockMs: 60_000, firstMoveMs: 30_000, claimAt: null, flagGraceMs: 20_000, giveUpMs: 300_000 };
  // Sıra bizdeyse bekçi hiçbir şey yapmaz (motor düşünüyor olabilir)
  assert.equal(stallAction({ ...base, oppToMove: false, now: 10 * 3_600_000 }), 'none');
  // İlk hamle: 30 sn'ye kadar bekle, sonra iptal; iptal de işe yaramazsa 5 dk sonra bırak (KsQKF1GV: 14 saat beklemişti)
  assert.equal(stallAction({ ...base, now: 29_000 }), 'none');
  assert.equal(stallAction({ ...base, now: 30_000 }), 'abort');
  assert.equal(stallAction({ ...base, plies: 0, now: 31_000 }), 'abort');
  assert.equal(stallAction({ ...base, now: 330_000 }), 'giveup');
  assert.equal(stallAction({ ...base, now: 14 * 3_600_000 }), 'giveup');
  // Oyun başladıktan sonra iptal yok; rakibin saati + 20 sn dolmadan bir şey yapılmaz
  assert.equal(stallAction({ ...base, plies: 10, now: 79_000 }), 'none');
  assert.equal(stallAction({ ...base, plies: 10, now: 80_000 }), 'refresh');
  assert.equal(stallAction({ ...base, plies: 10, now: 380_000 }), 'giveup');
  // Uzun süreli oyunda rakip saatini kullanabilir: 10 dk'sı varken 5 dk beklemek takılma değildir
  assert.equal(stallAction({ ...base, plies: 10, oppClockMs: 600_000, now: 300_000 }), 'none');
  // Lichess "rakip ayrıldı" dediyse süre gelince zafer istenir
  assert.equal(stallAction({ ...base, plies: 10, claimAt: 15_000, now: 14_000 }), 'none');
  assert.equal(stallAction({ ...base, plies: 10, claimAt: 15_000, now: 15_000 }), 'claim');
});

test('puan farkına göre contempt: varsayılan kapalı, açıkken farkla orantılı ve sınırlı', async () => {
  const { contemptFor, ratingContempt } = await import('../bot/lichess-bot.ts');
  assert.equal(contemptFor(60_000, 60_000, 163), 0, 'varsayılan kapalı');
  assert.equal(ratingContempt(163, 10), 16);
  assert.equal(ratingContempt(40, 10), 0, '50 puandan az fark: yok');
  assert.equal(ratingContempt(-200, 10), 0, 'rakip güçlüyse yok');
  assert.equal(ratingContempt(900, 10), 30, 'en çok 30');
  assert.equal(contemptFor(60_000, 60_000, 163, 10), 16);
  assert.equal(contemptFor(120_000, 20_000, 163, 10), 40, 'süre baskısı önce gelir');
});

test('erken beraberlik: yalnız güçlü rakibe karşı, 15–30. hamle, son iki değerlendirme eşit', async () => {
  const { earlyDrawOk } = await import('../bot/lichess-bot.ts');
  assert.equal(earlyDrawOk(-150, 20, [5, -10]), true);
  assert.equal(earlyDrawOk(-99, 20, [5, -10]), false, 'rakip 100 puandan az güçlü');
  assert.equal(earlyDrawOk(150, 20, [0, 0]), false, 'zayıf rakip');
  assert.equal(earlyDrawOk(0, 20, [0, 0]), false, 'puan bilinmiyor');
  assert.equal(earlyDrawOk(-150, 14, [0, 0]), false, '15. hamleden önce');
  assert.equal(earlyDrawOk(-150, 31, [0, 0]), false, '30. hamleden sonra');
  assert.equal(earlyDrawOk(-150, 20, [40, 0, 5]), true, 'yalnız son ikisi sayılır');
  assert.equal(earlyDrawOk(-150, 20, [0, 16]), false, '|cp| 15ten büyük');
  assert.equal(earlyDrawOk(-150, 20, [0, null]), false, 'kitap/tablo hamlesi');
  assert.equal(earlyDrawOk(-150, 20, [0, 'M5']), false, 'mat');
  assert.equal(earlyDrawOk(-150, 20, [0]), false, 'tek değerlendirme yetmez');
});

test('saat beraberliği: tablo beraberlikte saatte gerideyken, ya da artışsız az saatte kazanılamayan oyun sonunda', async () => {
  const { clockDrawOk, tbDrawStill, pieceCount, tbTimeoutMs } = await import('../bot/lichess-bot.ts');
  const base = { tbDraw: false, myMs: 7_000, oppMs: 15_000, incMs: 0, pieces: 7, recentCp: [83, 84] as (number | string | null)[] };
  // 2026-12-19 FpqTJpXQ: tablo beraberlik, biz 7 sn, rakip 15 sn, değerlendirme +0,8 → kabul edilmeliydi
  assert.equal(clockDrawOk({ ...base, tbDraw: true }), true);
  assert.equal(clockDrawOk({ ...base, tbDraw: true, myMs: 30_000, oppMs: 20_000 }), false, 'saatte öndeyiz: rakibin süresini bitirmeye oyna');
  assert.equal(clockDrawOk({ ...base, tbDraw: true, incMs: 2_000, myMs: 20_000, oppMs: 20_000 }), true, 'artışlı oyunda da tablo beraberliği');
  // Tablo yok: artışsız, < 10 sn, rakibin %60'ından az, ≤ 12 taş, son iki |cp| ≤ 100
  assert.equal(clockDrawOk(base), true);
  assert.equal(clockDrawOk({ ...base, myMs: 11_000, oppMs: 30_000 }), false, '10 sn ve üstü');
  assert.equal(clockDrawOk({ ...base, oppMs: 10_000 }), false, 'saat farkı küçük');
  assert.equal(clockDrawOk({ ...base, incMs: 1_000 }), false, 'artış var');
  assert.equal(clockDrawOk({ ...base, pieces: 13 }), false, 'oyun sonu değil');
  assert.equal(clockDrawOk({ ...base, recentCp: [83, 150] }), false, 'açık üstünlük');
  assert.equal(clockDrawOk({ ...base, recentCp: [83, 'M7'] }), false, 'mat görülüyor');
  assert.equal(clockDrawOk({ ...base, recentCp: [83] }), false, 'tek değerlendirme yetmez');
  assert.equal(clockDrawOk({ ...base, oppMs: 0 }), false, 'saat bilinmiyor');
  // Tablo işareti: taş alınmadıkça / piyon sürülmedikçe geçerli
  assert.equal(pieceCount('8/6B1/K7/P5b1/p1k5/1p6/8/8 w - - 4 70'), 7);
  const mark = { ply: 130, pieces: 7 };
  assert.equal(tbDrawStill(mark, '8/6B1/K7/P5b1/p1k5/1p6/8/8 w - - 6 72', 134), true);
  assert.equal(tbDrawStill(mark, '8/6B1/K7/P5b1/p1k5/1p6/8/8 w - - 1 72', 134), false, 'arada piyon sürüldü');
  assert.equal(tbDrawStill(mark, '8/6B1/K7/P7/p1k5/1p6/8/8 w - - 0 72', 134), false, 'taş alındı');
  assert.equal(tbDrawStill(null, '8/8/8/8/8/8/8/K1k5 w - - 9 72', 134), false);
  // Tablo sorgusu bekleme sınırı
  assert.equal(tbTimeoutMs(7_000, 0), 175);
  assert.equal(tbTimeoutMs(60_000, 0), 1500);
  assert.equal(tbTimeoutMs(7_000, 2_000), 350);
});

test('günlük bot-bot oyun sınırı: son 24 saatte sınır kadar oyun varsa yer, en eskisinin üstünden 24 saat geçince açılır', async () => {
  const { vsBotWaitUntil } = await import('../bot/lichess-bot.ts');
  const H = 3_600_000, now = 100 * H;
  assert.equal(vsBotWaitUntil([now - 5 * H, now - H], now, 3), null, 'sınırın altında');
  assert.equal(vsBotWaitUntil([now - 25 * H, now - 5 * H, now - H], now, 3), null, '24 saatten eski sayılmaz');
  assert.equal(vsBotWaitUntil([now - H, now - 5 * H, now - 2 * H], now, 3), now - 5 * H + 24 * H, 'en eski taze oyun + 24 saat');
  assert.equal(vsBotWaitUntil([now - 6 * H, now - 5 * H, now - 2 * H, now - H], now, 3), now - 5 * H + 24 * H, 'fazlası varsa sınırı aşan kadar beklenir');
  assert.equal(vsBotWaitUntil([now - H, now - H, now - H], now, 0), null, '0 kapatır');
});

test('yerel UCI motoru: info satırı, go satırı ve exe yolu', async () => {
  const { parseUciInfo, uciGoLine, uciEnginePath } = await import('../bot/lichess-bot.ts');
  assert.deepEqual(parseUciInfo('info depth 14 score cp -11 nodes 4 time 2 nps 9 pv e7e6 d2d4'), { depth: 14, cp: -11, pv: ['e7e6', 'd2d4'] });
  assert.deepEqual(parseUciInfo('info depth 9 score mate -3 nodes 1 time 1 nps 1 pv a1a2'), { depth: 9, cp: 'M-3', pv: ['a1a2'] });
  assert.equal(parseUciInfo('info string merhaba'), null);
  assert.equal(uciGoLine({ ms: 1234.4 }), 'go movetime 1234');
  assert.equal(uciGoLine({ ms: 2000, soft: 700, exclude: ['e2e4', 'd2d4'] }), 'go movetime 2000 softtime 700 excludemoves e2e4 d2d4');
  assert.equal(uciEnginePath('0'), null);
  assert.equal(uciEnginePath('/yok/boyle/bir/dosya'), null);
  assert.equal(uciEnginePath(undefined, '/tmp/vezir-bos-klasor-yok'), null);
});

const UCI_EXE = new URL('../cengine/dist/vezir-uci', import.meta.url).pathname;
test('yerel UCI motoru: arama, kök dışlama, ponder durdurma (cengine/build-uci.sh derlemesi gerekir)', { skip: !(await import('node:fs')).existsSync(UCI_EXE) }, async () => {
  const { UciGameEngine } = await import('../bot/lichess-bot.ts');
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const e = new UciGameEngine(UCI_EXE);
  try {
    const r = await e.search({ fen: START, moves: ['e2e4'], ms: 400 });
    assert.ok(r.bestmove && /^[a-h][1-8][a-h][1-8]/.test(r.bestmove), String(r.bestmove));
    assert.ok(r.depth > 3 && typeof r.cp === 'number');
    assert.equal(r.pv[0], r.bestmove);
    const ex = await e.search({ fen: START, moves: ['e2e4'], ms: 300, exclude: [r.bestmove!] });
    assert.ok(ex.bestmove && ex.bestmove !== r.bestmove, `dışlanan hamle oynanmamalı: ${ex.bestmove}`);
    // Ponder: çok uzun bütçeyle başlar, stopAt ile erken biter; sıradaki arama ondan sonra çalışır
    const t0 = Date.now();
    const p = e.start({ fen: START, moves: [], ms: 10 * 60_000 });
    const next = e.start({ fen: START, moves: ['d2d4'], ms: 200 });
    setTimeout(() => e.stopAt(p.id, Date.now() + 100), 200);
    const pr = await p.done;
    assert.ok(pr.bestmove, 'ponder sonucu');
    assert.ok(Date.now() - t0 < 3000, `ponder geç durdu: ${Date.now() - t0} ms`);
    const nr = await next.done;
    assert.ok(nr.bestmove && nr.id === next.id);
    // Başlamadan iptal edilen ponder hemen boş döner
    const busy = e.start({ fen: START, moves: ['c2c4'], ms: 300 });
    const q = e.start({ fen: START, moves: ['g1f3'], ms: 10 * 60_000 });
    e.stopAt(q.id, 0);
    await busy.done;
    const qr = await q.done;
    assert.equal(qr.bestmove, null);
  } finally { e.close(); }
});

test('iletişim adı: tek ayardan, geçersiz ad yok sayılır, oyun sonu mesajı 140 karakteri aşmaz', async () => {
  const { contactName, goodbyeText, profileText, greetingText, CONTACT } = await import('../bot/lichess-bot.ts');
  assert.equal(contactName('@VezirDev'), 'VezirDev');
  assert.equal(contactName('  vezir_bot-2 '), 'vezir_bot-2');
  assert.equal(contactName('http://x.com'), '', 'link ya da boşluklu değer yok sayılır');
  assert.equal(contactName(undefined), '');
  assert.ok(goodbyeText('').includes('GitHub: Yagiz-Tyl/Vezir'), 'ad yoksa eski mesaj');
  if (process.env.BOT_CONTACT === undefined) assert.equal(CONTACT, 'VezirDEV', 'varsayılan iletişim hesabı');
  for (const c of ['VezirDEV', 'a'.repeat(30), '']) {
    const g = greetingText('Vezir 1.0', c);
    assert.ok(g.length <= 140 && !/https?:\/\//.test(g), g);
    assert.equal(g.includes('@' + c), c !== '', g);
  }
  const long = goodbyeText('a'.repeat(30));
  assert.ok(long.length <= 140 && long.startsWith('GG, thanks') && long.endsWith('@' + 'a'.repeat(30)), long);
  assert.ok(!/https?:\/\//.test(long), 'sohbette link yok (Lichess siler)');
  assert.ok(profileText('VezirDev').includes('message @VezirDev'));
});

test('tm2 süre planı: açılışta az, oyun ilerledikçe çok; artışsızda tavan; ponder isabetinde süre tam sayılır', async () => {
  const { timePlanTm2, ponderHitExtra } = await import('../bot/lichess-bot.ts');
  const early = timePlanTm2(120_000, 1_000, 2, 150), mid = timePlanTm2(120_000, 1_000, 60, 150);
  assert.ok(early.soft < mid.soft, `${early.soft} < ${mid.soft}`);
  assert.ok(early.soft < 120_000 * 0.02 + 1000, 'açılışta kalanın ~%1\'i + artış');
  for (const [rem, inc, ply] of [[60_000, 0, 10], [60_000, 0, 120], [3_000, 0, 150], [5_000, 1_000, 80], [180_000, 2_000, 40]]) {
    const q = timePlanTm2(rem, inc, ply, 150);
    assert.ok(q.soft >= 10 && q.soft <= q.hard, JSON.stringify(q));
    assert.ok(q.hard <= Math.max(10, (rem - 150) * 0.4) + 1, `sert sınır kalanın %40'ını aşmaz ${JSON.stringify(q)}`);
    if (inc <= 0) assert.ok(q.hard <= q.soft * 3 + 3, `artışsızda sert sınır yumuşağın en çok 3 katı ${JSON.stringify(q)}`);
    else assert.ok(q.hard <= q.soft * 6 + 6 && q.hard <= Math.max(q.soft * 3 + 3, (rem - 150) * 0.25 + 1), JSON.stringify(q));
  }
  assert.deepEqual(timePlanTm2(180_000, 2_000, 40, 150), { soft: 7424, hard: 44544 }, 'uci.c time_plan_new ile aynı');
  const uci = [[120_000, 1_000, 2, 2169, 13017], [120_000, 1_000, 60, 5478, 29962], [60_000, 0, 10, 1219, 3657], [60_000, 0, 120, 989, 2967], [3_000, 0, 150, 41, 125], [5_000, 1_000, 80, 890, 1940], [900, 1_000, 90, 300, 300]];
  for (const [rem, inc, ply, soft, hard] of uci) assert.deepEqual(timePlanTm2(rem, inc, ply, 150), { soft, hard }, `${rem}+${inc} ${ply}. yarım hamle`);
  assert.equal(ponderHitExtra(1000, 5000, 'tm2'), 30);
  assert.equal(ponderHitExtra(1000, 300, 'tm2'), 700);
});

test('tm3 süre planı (aday, kapalı): 10–35. hamlede en çok %50 fazla; az saatte, geç hamlede ve artışsızda tm2 ile aynı', async () => {
  const { timePlan, timePlanTm2, tm3Kat, ponderHitExtra, TIME_MODE } = await import('../bot/lichess-bot.ts');
  assert.equal(TIME_MODE, 'tm2', 'varsayılan değişmedi');
  const ayni = (rem: number, inc: number, ply: number) => assert.deepEqual(timePlan(rem, inc, ply, 150, 'tm3'), timePlanTm2(rem, inc, ply, 150), `${rem}+${inc} ${ply}`);
  ayni(180_000, 2_000, 4); ayni(30_000, 2_000, 40); ayni(180_000, 2_000, 98); ayni(180_000, 0, 40); ayni(5_000, 1_000, 40);
  assert.equal(tm3Kat(180_000, 2_000, 40), 1.5);
  assert.ok(Math.abs(tm3Kat(60_000, 2_000, 40) - 1.25) < 1e-9);
  const a = timePlan(180_000, 2_000, 40, 150, 'tm3'), b = timePlanTm2(180_000, 2_000, 40, 150);
  assert.ok(Math.abs(a.soft / b.soft - 1.5) < 0.001 && a.hard <= 0.4 * 180_000, JSON.stringify(a));
  assert.equal(ponderHitExtra(1000, 5000, 'tm3'), 30);
  // en kötü durum: her hamle sert sınıra kadar düşünülür, tahmin hiç tutmaz, hamle başına 300 ms kayıp; saat bitmez
  for (const [taban, inc] of [[180_000, 2_000], [300_000, 3_000], [120_000, 1_000], [60_000, 1_000]]) {
    let saat = taban;
    for (let i = 0; i < 200; i++) { saat -= timePlan(saat, inc, 2 * i, 300, 'tm3').hard + 300; assert.ok(saat > 0, `${taban}+${inc} ${i}`); saat += inc; }
  }
});

test('açılış süzgeci: yalnız eşiği aşan kitap hamlesi elenir', async () => {
  const { kitapReddi } = await import('../bot/online-data.ts');
  assert.equal(kitapReddi('c7c5', 'e7e6', -16, -59, 20), true);
  assert.equal(kitapReddi('c7c5', 'e7e6', -16, -30, 20), false);
  assert.equal(kitapReddi('c7c5', 'c7c5', -16, -59, 20), false, 'motor da aynı hamleyi seçti');
  assert.equal(kitapReddi('c7c5', 'e7e6', -16, -59, 0), false, 'kapalı');
  assert.equal(kitapReddi('c7c5', 'e7e6', 'M3', -59, 20), false, 'mat puanında karışma');
  assert.equal(kitapReddi('c7c5', null, 0, -59, 20), false);
});

test('ikinci kitap: yalnız sınırın altındaki puanlı rakip, oran oyun kimliğinden', async () => {
  const { ikinciKitapMi } = await import('../bot/online-data.ts');
  assert.equal(ikinciKitapMi('4l9npg1w', 2899, 2900, 100), true);
  for (const [puan, oran] of [[2900, 100], [NaN, 100], [0, 100], [2700, 0]]) assert.equal(ikinciKitapMi('4l9npg1w', puan, 2900, oran), false, `${puan} ${oran}`);
  const say = Array.from({ length: 2000 }, (_, i) => ikinciKitapMi('oyun' + i, 2700, 2900, 50)).filter(Boolean).length;
  assert.ok(say > 900 && say < 1100, `yarı yarıya: ${say}/2000`);
});

test('kitap anahtarı: geçerken alma karesi yalnız yasal alış varsa yazılır', async () => {
  const { kitapAnahtari } = await import('../bot/online-data.ts');
  // yanda piyon yok
  assert.equal(kitapAnahtari('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1'), 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq -');
  // yasal alış
  assert.equal(kitapAnahtari('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1'), '4k3/8/8/3pP3/8/8/8/4K3 w - d6');
  // alacak piyon açmazda (e sütununda kale): alış yasal değil
  assert.equal(kitapAnahtari('4r1k1/8/8/3pP3/8/8/8/4K3 w - d6 0 1'), '4r1k1/8/8/3pP3/8/8/8/4K3 w - -');
});

test('kitap seçimi: pay içindeki yasal hamleler, ağırlıklı', async () => {
  const { kitapSec } = await import('../bot/online-data.ts');
  const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const kitap = { 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -': [['e2e5', 90], ['e2e4', 30], ['d2d4', 22], ['a2a3', 21]] as [string, number][] };
  assert.equal(kitapSec(kitap, fen, 0), 'e2e4'); // yasadışı e2e5 sayılmaz
  assert.equal(kitapSec(kitap, fen, 0.999), 'd2d4'); // a2a3 pay (8) dışında
  assert.equal(kitapSec(kitap, fen, 0.8), 'e2e4'); // ağırlık 1 : e^-1,6 → e2e4 ≈ %83
  assert.equal(kitapSec(kitap, fen, 0.999, 0), 'e2e4');
  assert.equal(kitapSec(kitap, '4k3/8/8/8/8/8/8/4K3 w - - 0 1', 0), null);
});

test('üçüncü tekrar ve süzgeç süresi', async () => {
  const { ucuncuTekrar, suzgecSuresi } = await import('../bot/online-data.ts');
  const { START_FEN } = await import('../src/chess/types.ts');
  const tur = ['g1f3', 'g8f6', 'f3g1', 'f6g8'];
  assert.equal(ucuncuTekrar(START_FEN, tur.slice(0, 3), 'f6g8'), false); // ikinci kez
  assert.equal(ucuncuTekrar(START_FEN, [...tur, ...tur.slice(0, 3)], 'f6g8'), true);
  assert.equal(suzgecSuresi(60_000, 1000), 400);
  assert.equal(suzgecSuresi(60_000, 0), 150);
  assert.equal(suzgecSuresi(3_000, 0), 30);
});
