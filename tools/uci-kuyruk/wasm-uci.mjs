// WASM motorunu (botun şimdiye kadar kullandığı cv-engine-smp.mjs) UCI motoru gibi çalıştıran köprü.
// Yerel exe ile WASM'i fastchess'te aynı koşullarda karşılaştırmak için. Süre planı cengine/uci.c'deki
// time_plan_new ile aynı (yumuşak + sert sınır). Arama eşzamanlıdır: "stop" arama sırasında beklemez (fastchess
// süreli oyunlarda stop göndermez). Kullanım: node wasm-uci.mjs   (cv-engine-smp.mjs aynı klasörde olmalı)
import { createInterface } from 'node:readline';
import { Searcher } from './cv-engine-smp.mjs';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const s = new Searcher();
let fen = START, moves = [], overhead = 50, threads = 1, threadsStarted = 0;
const out = (l) => process.stdout.write(l + '\n');

function timePlan(rem, inc, ply, mtg) {
  let movesLeft = Math.max(20, 35 - Math.floor(ply / 5));
  if (mtg > 0 && mtg + 1 < movesLeft) movesLeft = mtg + 1;
  let soft = rem / movesLeft + inc * 0.8 - overhead;
  if (rem < 20000) soft = Math.min(soft, rem / 30 + inc * 0.6 - overhead);
  soft = Math.max(20, soft);
  let hard = Math.min(soft * 2.5, rem * (mtg === 1 ? 0.6 : 0.25) - overhead);
  hard = Math.max(30, hard);
  return { soft: Math.min(soft, hard), hard };
}
const num = (t, k, d) => { const i = t.indexOf(k); return i >= 0 ? Number(t[i + 1]) : d; };

const rl = createInterface({ input: process.stdin });
rl.on('line', async (line) => {
  const t = line.trim().split(/\s+/);
  switch (t[0]) {
    case 'uci':
      out('id name Vezir WASM'); out('id author Yagiz-Tyl');
      out('option name Threads type spin default 1 min 1 max 12');
      out('option name Move Overhead type spin default 50 min 0 max 5000');
      out('option name Hash type spin default 512 min 1 max 65536');
      out('uciok'); break;
    case 'setoption': {
      const name = t.slice(2, t.indexOf('value')).join(' ').toLowerCase(), v = t[t.indexOf('value') + 1];
      if (name === 'move overhead') overhead = Number(v);
      if (name === 'threads') threads = Math.max(1, Math.min(12, Number(v)));
      break;
    }
    case 'isready':
      if (threads > 1 && threadsStarted !== threads) { await s.startThreads(threads).catch(() => false); threadsStarted = threads; }
      out('readyok'); break;
    case 'ucinewgame': s.clear(); break;
    case 'position': {
      const mi = t.indexOf('moves');
      fen = t[1] === 'startpos' ? START : t.slice(2, mi < 0 ? undefined : mi).join(' ');
      moves = mi < 0 ? [] : t.slice(mi + 1);
      break;
    }
    case 'go': {
      const white = (fen.split(' ')[1] === 'w') === (moves.length % 2 === 0);
      const rem = num(t, white ? 'wtime' : 'btime', -1), inc = num(t, white ? 'winc' : 'binc', 0);
      const mt = num(t, 'movetime', -1);
      let soft = 0, hard = 1e9;
      if (mt > 0) hard = Math.max(1, mt - overhead);
      else if (rem >= 0) ({ soft, hard } = timePlan(rem, inc, moves.length, num(t, 'movestogo', 0)));
      s.setSoft(soft);
      const r = s.search({ fen, moves }, { maxDepth: num(t, 'depth', 64), movetimeMs: hard, multipv: 1 }, (l) => {
        if (l.multipv !== 1) return;
        const sc = l.score.mate !== undefined ? `mate ${l.score.mate}` : `cp ${l.score.cp}`;
        out(`info depth ${l.depth} score ${sc} nodes ${l.nodes} time ${l.timeMs} nps ${l.nps} pv ${l.pv.join(' ')}`);
      });
      out(`bestmove ${r.bestmove ?? '0000'}`);
      break;
    }
    case 'quit': process.exit(0);
  }
});
