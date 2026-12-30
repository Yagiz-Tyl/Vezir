// Lichess'in ücretsiz veri servisleri: oyun sonu tabloları ve usta oyunları açılış istatistikleri.
// İkisi de isteğe bağlıdır: erişilemezse, yavaşsa ya da sınıra takılırsa bot kendi motoruna/kitabına döner.
//   Tablo:   https://tablebase.lichess.ovh/standard?fen=...   (7 ve daha az taş, rok hakkı yok)
//   Açılış:  https://explorer.lichess.ovh/masters?play=e2e4,e7e5   (usta oyunları; jeton ile)
// Ayrıca ağ gerektirmeyen yerel açılış kitabı dosyasından (BOT_KITAP) hamle seçimi.

import { moveToUci, parseUciMove } from '../src/chess/notation.ts';
import { Position } from '../src/chess/position.ts';
import { moveFrom, PAWN } from '../src/chess/types.ts';

export const TB_URL = process.env.BOT_TB_URL ?? 'https://tablebase.lichess.ovh';
export const EXPLORER_URL = process.env.BOT_EXPLORER_URL ?? 'https://explorer.lichess.ovh';
const TB_ON = process.env.BOT_TB !== '0';
const EXPLORER_ON = process.env.BOT_EXPLORER !== '0';
export const EXPLORER_MAX_PLY = Number(process.env.BOT_EXPLORER_MAX_PLY ?? 20);

/** Servis 429/hata verirse bir süre rahat bırakılır. */
const pausedUntil: Record<string, number> = {};
function paused(key: string): boolean { return (pausedUntil[key] ?? 0) > Date.now(); }
function pause(key: string, ms: number): void { pausedUntil[key] = Date.now() + ms; }

async function getJson(url: string, timeoutMs: number, headers: Record<string, string> = {}): Promise<{ status: number; json: any }> {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const r = await fetch(url, { headers: { Accept: 'application/json', ...headers }, signal: ac.signal });
    const json = r.ok ? await r.json() : null;
    return { status: r.status, json };
  } finally { clearTimeout(t); }
}

/** FEN'deki taş sayısı ve rok hakkı (tablolar rok hakkı olan konumları kapsamaz). */
export function tbEligible(fen: string): boolean {
  const [board, , castling] = fen.split(' ');
  const pieces = board.replace(/[^a-zA-Z]/g, '').length;
  return pieces <= 7 && (castling === '-' || castling === undefined);
}

// Hamlenin sonucu RAKİP açısından verilir: rakip için "loss" = bizim için kazanç.
const PREF = ['loss', 'maybe-loss', 'blessed-loss', 'draw', 'cursed-win', 'maybe-win', 'win', 'unknown'];

export interface TbMove { uci: string; category: string; dtz: number | null; dtm: number | null; checkmate?: boolean; zeroing?: boolean }
export interface TbPick {
  uci: string; outcome: 'kazanç' | 'beraberlik' | 'kayıp' | 'belirsiz'; detail: string;
  /** Hamleyi motor seçerken dışlanacaklar: beraberlikte kaybettirenler; kazançta kazancı bozanlar ve tekrara gidenler. */
  losing?: string[];
  /** Kazançta hamle motora bırakılmaz, tablonunki oynanır: mat sayaç dolmadan geliyor ya da ilerleme durdu. */
  zorla?: boolean;
}

/**
 * Tablo cevabından en iyi hamle: kazançta en hızlı ilerleyen, kayıpta en uzun direnen, beraberlikte motorun tercihi.
 * `avoid`: tekrara yol açan hamleler; aynı sonuçta başka seçenek varsa bunlar elenir.
 * `tikandi`: son piyon sürüşü / taş almadan beri bir konum tekrarlandı (bkz. konumTekrarlandi).
 * Not: Lichess mat eden hamlenin dtm'sini boş (null) döndürebiliyor; bu yüzden önce `checkmate` bayrağına bakılır.
 * (2026-12-05 simpleEval maçı: mat 1 hamledeyken bot hep "mat 2" hamlesini seçip üçlü tekrarla berabere kaldı.)
 */
export function pickTbMove(moves: TbMove[], engineChoice?: string | null, avoid: string[] = [], halfmove = 0, tikandi = false): TbPick | null {
  if (!moves?.length) return null;
  const mate = moves.find((m) => m.checkmate);
  if (mate) return { uci: mate.uci, outcome: 'kazanç', detail: 'mat', zorla: true };
  const losing = moves.filter((m) => m.category === 'win' || m.category === 'maybe-win').map((m) => m.uci);
  const rank = (m: TbMove) => { const i = PREF.indexOf(m.category); return i < 0 ? PREF.length : i; };
  const bestRank = Math.min(...moves.map(rank));
  const all = moves.filter((m) => rank(m) === bestRank);
  const fresh = all.filter((m) => !avoid.includes(m.uci));
  const group = fresh.length ? fresh : all;
  const cat = PREF[bestRank] ?? 'unknown';
  const abs = (x: number | null) => (x == null ? 1e9 : Math.abs(x));
  let pick: TbMove;
  let zorla = false;
  if (cat === 'loss' || cat === 'maybe-loss') {
    // Kazanç: mat mesafesi (dtm) 50 hamle kuralını bilmez. Mat sayaç dolmadan kesin geliyorsa en kısa mat oynanır.
    // Değilse (ya da dtm yoksa) hamleyi motor seçer, tablo yalnız kazancı bozanları eler: sayacı en çabuk sıfırlayan yol (dtz)
    // piyonu bedava verip kolay kazancı zora çevirebiliyor (2026-12-29 4l9npg1w: 74...a2 75...a1=V+, −7,4 → −2,0, sonra
    // üçlü tekrar). dtz yolu yalnız ilerleme durunca zorlanır: konum tekrarlandıysa ya da 20 hamledir sayaç sıfırlanmadıysa.
    const byDtm = (a: TbMove, b: TbMove) => abs(a.dtm) - abs(b.dtm) || abs(a.dtz) - abs(b.dtz);
    // Hamlenin dtz'si hamleden SONRAKİ konumundur: piyon sürüşü / taş alma (zeroing) sayacı şimdi sıfırlar, dtz'si ise yeni
    // evrenindir. Bu yüzden onun uzaklığı 0 sayılır; yoksa "birazdan sürerim" diyen hamle (dtz 2) hep sürüşün önüne geçer.
    const uzaklik = (m: TbMove) => (m.zeroing ? 0 : abs(m.dtz));
    const altTerfi = (m: TbMove) => Number(m.uci.length === 5 && !m.uci.endsWith('q')); // eşitlikte vezire terfi
    const byDtz = (a: TbMove, b: TbMove) => uzaklik(a) - uzaklik(b) || abs(a.dtm) - abs(b.dtm) || altTerfi(a) - altTerfi(b) || abs(a.dtz) - abs(b.dtz);
    const fastest = [...group].sort(byDtm)[0];
    const mateInTime = fastest.dtm != null && halfmove + Math.abs(fastest.dtm) < 96;
    pick = mateInTime ? fastest : [...group].sort(byDtz)[0];
    zorla = mateInTime || tikandi || halfmove >= 40;
  } else if (cat === 'draw' || cat === 'blessed-loss' || cat === 'cursed-win') {
    pick = group.find((m) => m.uci === engineChoice) ?? group[0];
  } else {
    // Kayıp: en uzun direniş
    pick = [...group].sort((a, b) => abs(b.dtm) - abs(a.dtm) || abs(b.dtz) - abs(a.dtz))[0];
  }
  const outcome = cat === 'loss' || cat === 'maybe-loss' ? 'kazanç' : cat === 'win' || cat === 'maybe-win' ? 'kayıp' : cat === 'unknown' ? 'belirsiz' : 'beraberlik';
  const detail = pick.dtm != null ? `mat ${Math.abs(pick.dtm)} yarım hamlede` : pick.dtz != null ? `dtz ${Math.abs(pick.dtz)}` : '';
  if (outcome === 'kazanç') return { uci: pick.uci, outcome, detail, zorla, losing: moves.filter((m) => !group.includes(m)).map((m) => m.uci) };
  return { uci: pick.uci, outcome, detail, ...(outcome === 'beraberlik' ? { losing } : {}) };
}

/** Son piyon sürüşü / taş almadan beri oyunda bir konum en az iki kez oluştu mu? */
export function konumTekrarlandi(startFen: string, moves: string[]): boolean {
  const pos = Position.fromFen(startFen);
  let gorulen = new Set([kitapAnahtari(pos.toFen())]);
  let tekrar = false;
  for (const u of moves) {
    const m = parseUciMove(pos, u);
    if (m === null) return false;
    pos.makeMove(m);
    if (pos.halfmove === 0) { gorulen = new Set(); tekrar = false; }
    const k = kitapAnahtari(pos.toFen());
    if (gorulen.has(k)) tekrar = true;
    gorulen.add(k);
  }
  return tekrar;
}

/** Oyun sonu tablosundan hamle (≤7 taş). Erişilemezse null. */
export async function tablebaseMove(fen: string, timeoutMs = 1500, engineChoice?: string | null, avoid: string[] = [], tikandi = false): Promise<TbPick | null> {
  if (!TB_ON || paused('tb') || !tbEligible(fen)) return null;
  try {
    const { status, json } = await getJson(`${TB_URL}/standard?fen=${encodeURIComponent(fen)}`, timeoutMs);
    if (status === 429) { pause('tb', 60_000); return null; }
    if (!json) return null;
    return pickTbMove(json.moves ?? [], engineChoice, avoid, Number(fen.split(' ')[4]) || 0, tikandi);
  } catch { return null; }
}

export interface ExplorerMove { uci: string; white: number; draws: number; black: number }
/**
 * Usta oyunları istatistiğinden açılış hamlesi. Yeterince oynanmış (≥ minGames ve toplamın ≥%3'ü) hamleler
 * arasından, bizim renk için skoru en iyiye yakın olanları oynanma sıklığıyla ağırlıklı seçer.
 */
export function pickExplorerMove(moves: ExplorerMove[], white: boolean, rand: number, minGames = 30): string | null {
  const total = moves.reduce((s, m) => s + m.white + m.draws + m.black, 0);
  const cands = moves
    .map((m) => {
      const n = m.white + m.draws + m.black;
      const score = n ? ((white ? m.white : m.black) + m.draws / 2) / n : 0;
      return { uci: m.uci, n, score };
    })
    .filter((c) => c.n >= minGames && c.n >= total * 0.03);
  if (!cands.length) return null;
  const best = Math.max(...cands.map((c) => c.score));
  const good = cands.filter((c) => c.score >= best - 0.06);
  const sum = good.reduce((s, c) => s + c.n, 0);
  let r = rand * sum;
  for (const c of good) { r -= c.n; if (r <= 0) return c.uci; }
  return good[good.length - 1].uci;
}

/**
 * Açılış süzgeci: kitap hamlesi motorun kısa aramasına göre en iyi hamleden en az `esik` santipiyon kötüyse true.
 * Puanlar bizim açımızdan; mat puanı ("M3" gibi) varsa ya da motor da aynı hamleyi seçtiyse karışılmaz.
 */
export function kitapReddi(kitap: string, enIyi: string | null, enIyiCp: number | string, kitapCp: number | string, esik: number): boolean {
  if (!(esik > 0) || !enIyi || enIyi === kitap || typeof enIyiCp !== 'number' || typeof kitapCp !== 'number') return false;
  return enIyiCp - kitapCp >= esik;
}

// ------------------------------------------------------------------ Yerel kitap dosyası (BOT_KITAP)
// Biçim: {"surum":1,"konumlar":{"<anahtar>":[["<uci>",<cp>], ...]}}. cp hamleyi yapan tarafın açısından, iyiden kötüye.

export type Kitap = Record<string, [string, number][]>;

/** Kitap anahtarı: FEN'in ilk 4 alanı; geçerken alma karesi yalnız yasal bir alış varsa yazılır (python-chess `board.epd()` ile aynı). */
export function kitapAnahtari(fen: string): string {
  const pos = Position.fromFen(fen);
  const [tahta, sira, rok, ep] = pos.toFen().split(' ');
  // toFen, yanında piyon olan kareyi yazar; o piyon açmazdaysa alış yasal değildir
  const yasal = ep !== '-' && pos.legalMoves().some((m) => (pos.board[moveFrom(m)] & 7) === PAWN && moveToUci(m).slice(2, 4) === ep);
  return `${tahta} ${sira} ${rok} ${yasal ? ep : '-'}`;
}

/** Kitap dosyasının metnini çözer; biçim bozuksa hata fırlatır. */
export function kitapCoz(metin: string): Kitap {
  const j = JSON.parse(metin);
  if (j?.surum !== 1 || !j.konumlar || typeof j.konumlar !== 'object' || Array.isArray(j.konumlar)) throw new Error('beklenen biçim: {"surum":1,"konumlar":{...}}');
  return j.konumlar as Kitap;
}

/**
 * Kitaptan hamle: en iyiden en çok `pay` cp kötü olan yasal hamleler arasından, exp(-fark/5) ağırlığıyla.
 * Konum kitapta yoksa (ya da kaydı kullanılamıyorsa) null.
 */
export function kitapSec(kitap: Kitap, fen: string, rand: number, pay = 8): string | null {
  const kayit: unknown = kitap[kitapAnahtari(fen)];
  if (!Array.isArray(kayit)) return null;
  const pos = Position.fromFen(fen);
  const adaylar = kayit.filter((h): h is [string, number] =>
    Array.isArray(h) && typeof h[0] === 'string' && Number.isFinite(h[1]) && parseUciMove(pos, h[0]) !== null);
  if (!adaylar.length) return null;
  const enIyi = Math.max(...adaylar.map(([, cp]) => cp));
  const iyiler = adaylar.filter(([, cp]) => enIyi - cp <= pay).map(([uci, cp]) => ({ uci, w: Math.exp(-(enIyi - cp) / 5) }));
  let r = rand * iyiler.reduce((s, h) => s + h.w, 0);
  for (const h of iyiler) { r -= h.w; if (r < 0) return h.uci; }
  return iyiler[iyiler.length - 1].uci;
}

/**
 * İkinci kitap (BOT_KITAP2) bu oyunda kullanılsın mı? Yalnız puanı bilinen ve `alt`ın altındaki rakibe karşı, oyunların `oran` yüzdesinde.
 * Seçim oyun kimliğinden gelir: oyun içinde değişmez, sonradan günlükten iki kitap karşılaştırılabilir.
 */
export function ikinciKitapMi(gameId: string, rakipPuan: number, alt: number, oran: number): boolean {
  if (!(rakipPuan > 0) || !(rakipPuan < alt)) return false;
  let h = 2166136261;
  for (const c of gameId) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return (h >>> 8) % 100 < oran;
}

/** Bu hamle, oyunda aynı konumu üçüncü kez oluşturur mu? (`moves`: oyunun şimdiye kadarki hamleleri) */
export function ucuncuTekrar(startFen: string, moves: string[], uci: string): boolean {
  const pos = Position.fromFen(startFen);
  const gorulen = [kitapAnahtari(pos.toFen())];
  for (const u of [...moves, uci]) {
    const m = parseUciMove(pos, u);
    if (m === null) return false;
    pos.makeMove(m);
    gorulen.push(kitapAnahtari(pos.toFen()));
  }
  const son = gorulen.pop();
  return gorulen.filter((k) => k === son).length >= 2;
}

/** Açılış süzgecinin arama başına süresi (ms); artışsız oyunda saat korunur. */
export function suzgecSuresi(kalan: number, inc: number): number {
  return inc > 0 ? Math.max(50, Math.min(400, Math.floor(kalan / 150))) : Math.max(30, Math.floor(kalan / 400));
}

let explorerNeedsAuthWarned = false;
/** İlk EXPLORER_MAX_PLY yarım hamlede usta oyunlarından hamle; yoksa null (yerel kitap/motor devam eder). */
export async function explorerMove(playedUci: string[], white: boolean, rand: number, token: string, timeoutMs = 1500, log?: (s: string) => void): Promise<string | null> {
  if (!EXPLORER_ON || paused('explorer') || playedUci.length >= EXPLORER_MAX_PLY) return null;
  try {
    const url = `${EXPLORER_URL}/masters?play=${playedUci.join(',')}&topGames=0&recentGames=0`;
    const { status, json } = await getJson(url, timeoutMs, token ? { Authorization: `Bearer ${token}` } : {});
    if (status === 429) { pause('explorer', 10 * 60_000); return null; }
    if (status === 401 || status === 403) {
      pause('explorer', 6 * 3_600_000);
      if (!explorerNeedsAuthWarned) { explorerNeedsAuthWarned = true; log?.('açılış istatistikleri alınamadı (yetki); yerel açılış kitabı kullanılacak'); }
      return null;
    }
    if (!json?.moves) return null;
    return pickExplorerMove(json.moves, white, rand);
  } catch { return null; }
}
