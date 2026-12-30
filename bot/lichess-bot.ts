// Vezir — Lichess BOT istemcisi (ek paket gerektirmez; Node 18+).
// Uygulamadaki motoru ve açılış kitabını aynen kullanır; resmî Lichess Bot API ile oynar.
//
//   LICHESS_TOKEN=... node lichess-bot.mjs              → meydan okumaları kabul eder ve oynar
//   LICHESS_TOKEN=... node lichess-bot.mjs --challenge maia1 --minutes 3 --inc 2 --rated
//   LICHESS_TOKEN=... node lichess-bot.mjs --upgrade --yes   → hesabı BOT yapar (GERİ ALINAMAZ)
//
// Ortam değişkenleri: LICHESS_TOKEN (zorunlu, "bot:play" izni), LICHESS_URL (test için, varsayılan https://lichess.org),
// BOT_MAX_GAMES (aynı anda en çok oyun, varsayılan 1; her oyun ayrı bir çekirdekte düşünür), BOT_LOG (oyun sonuçlarının yazılacağı dosya, varsayılan bot-oyunlar.jsonl).
// Jeton hiçbir yere yazdırılmaz.
import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { appendFileSync, chmodSync, closeSync, existsSync, openSync, readFileSync, statSync, unlinkSync, utimesSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import http from 'node:http';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { getBook } from '../src/book/book.ts';
import { explorerMove, ikinciKitapMi, kitapCoz, kitapReddi, kitapSec, konumTekrarlandi, suzgecSuresi, tablebaseMove, tbEligible, ucuncuTekrar, type Kitap, type TbPick } from './online-data.ts';
import { moveToUci, parseUciMove } from '../src/chess/notation.ts';
import { Position } from '../src/chess/position.ts';
import { START_FEN } from '../src/chess/types.ts';
import { Searcher } from '../src/engine/search.ts';
import { Searcher as WasmSearcher, hasNet, smpAvailable } from '../cengine/dist/cv-engine-smp.mjs';

const VERSION = 'Vezir 1.0';
const BASE = (process.env.LICHESS_URL ?? 'https://lichess.org').replace(/\/$/, '');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const LOG_FILE = process.env.BOT_LOG ?? path.join(HERE, 'bot-oyunlar.jsonl');
/** "Lichess ile giriş" sonrası jetonun saklandığı dosya (yalnız bu kullanıcı okuyabilir). */
const TOKEN_FILE = process.env.BOT_TOKEN_FILE ?? path.join(HERE, '.lichess-token');
let TOKEN = process.env.LICHESS_TOKEN?.trim() || (existsSync(TOKEN_FILE) ? readFileSync(TOKEN_FILE, 'utf8').trim() : '');
const MAX_GAMES = Math.max(1, Number(process.env.BOT_MAX_GAMES ?? 1));
const args = process.argv.slice(2);
const flag = (k: string) => args.includes('--' + k);
const opt = (k: string, d: string) => { const i = args.indexOf('--' + k); return i >= 0 && args[i + 1] ? args[i + 1] : d; };

// Kabul edilen tempolar: bullet / blitz / rapid / classical (yazışmalı ve "ultraBullet" hayır)
const SPEEDS = new Set(['bullet', 'blitz', 'rapid', 'classical']);
// BOT_MIN_BULLET_INC=1: artışı 1 sn'den az bullet davetleri (1+0, ½+0) reddedilir. Varsayılan 0: hepsi kabul.
export const MIN_BULLET_INC = Number(process.env.BOT_MIN_BULLET_INC ?? 0);

const LOG_TXT = process.env.BOT_LOG_TXT ?? path.join(HERE, 'bot-gunluk.txt');
const PGN_FILE = process.env.BOT_PGN ?? path.join(HERE, 'bot-oyunlar.pgn');
const log = (...a: unknown[]) => {
  const line = new Date().toISOString().slice(0, 19).replace('T', ' ') + ' ' + a.map(String).join(' ');
  console.log(line.slice(11));
  try { appendFileSync(LOG_TXT, line + '\n'); } catch { /* yok say */ }
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ------------------------------------------------------------------ HTTP
// 429 ("çok fazla istek") kuralı: tüm API kullanımına ORTAK bir duraklama uygulanır (her istek kendi başına
// sonsuz yeniden denemez). Ardışık 429'larda süre katlanır (1 → 2 → 4 … en çok 15 dk). Zorunlu olmayan istekler
// (otomatik eşleşme) duraklamada beklemez, hemen vazgeçer; böylece bekleyen istek sayısı büyümez.
const PAUSE_429_MS = Number(process.env.BOT_429_PAUSE_MS ?? 60_000);
let pausedUntil = 0;
let streak429 = 0;
let autoPausedUntil = 0;
const AUTO_429_PAUSE_MS = Number(process.env.BOT_AUTO_429_PAUSE_MS ?? 30 * 60_000);
export function next429Pause(streak: number, baseMs = PAUSE_429_MS): number {
  return Math.min(15 * baseMs, baseMs * 2 ** Math.min(4, Math.max(0, streak - 1)));
}
// Davet kotası (eşleşme isteklerinde 429): Lichess cevabında ne kadar bekleneceğini söyler (Retry-After başlığı veya
// {"ratelimit":{"seconds":N}}). Söylüyorsa o kadar beklenir; söylemiyorsa 30 dk → en çok 1 sa.
let autoStreak429 = 0;
const AUTO_429_PAD_MS = Number(process.env.BOT_AUTO_429_PAD_MS ?? 30_000);
// Kota açıldığında boşa beklememek için en uzun bekleme 1 saat (saatte bir deneme Lichess'i rahatsız etmez).
const AUTO_429_MAX_MS = Number(process.env.BOT_AUTO_429_MAX_MS ?? 60 * 60_000);
export function nextAutoPause(streak: number, serverMs: number | null, baseMs = AUTO_429_PAUSE_MS): number {
  if (serverMs != null && serverMs > 0) return serverMs + AUTO_429_PAD_MS; // sunucu süresi + küçük pay
  return Math.min(AUTO_429_MAX_MS, baseMs * 2 ** Math.min(6, Math.max(0, streak - 1)));
}
export async function serverWaitMs(res: Response): Promise<number | null> {
  const h = res.headers.get('retry-after');
  if (h && Number.isFinite(Number(h))) return Number(h) * 1000;
  try {
    const j = (await res.clone().json()) as { ratelimit?: { seconds?: number } };
    if (typeof j?.ratelimit?.seconds === 'number') return j.ratelimit.seconds * 1000;
  } catch { /* gövde yok veya JSON değil */ }
  return null;
}
const fmtDur = (ms: number) => (ms >= 3_600_000 ? `${Math.floor(ms / 3_600_000)} sa ${Math.round((ms % 3_600_000) / 60_000)} dk` : ms >= 60_000 ? `${Math.round(ms / 60_000)} dk` : `${Math.round(ms / 1000)} sn`);
async function api(method: string, path: string, body?: Record<string, string>, opts: { essential?: boolean; signal?: AbortSignal } = {}): Promise<Response> {
  const essential = opts.essential ?? true;
  for (let attempt = 0; ; attempt++) {
    const wait = pausedUntil - Date.now();
    if (wait > 0) {
      if (!essential) return new Response(null, { status: 429 });
      await sleep(wait);
    }
    const res = await fetch(BASE + path, {
      method,
      headers: { Authorization: `Bearer ${TOKEN}`, ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) },
      body: body ? new URLSearchParams(body).toString() : undefined,
      signal: opts.signal,
    });
    if (res.status === 429 && !essential) {
      // Eşleşme isteği (davet, çevrimiçi bot listesi) sınıra takıldı: yalnız otomatik davetler durur;
      // oyundaki hamleler ve gelen davetler etkilenmez.
      autoStreak429++;
      const server = await serverWaitMs(res);
      const pause = nextAutoPause(autoStreak429, server);
      autoPausedUntil = Math.max(autoPausedUntil, Date.now() + pause);
      log(`Lichess davet/eşleşme sınırı (429, ${method} ${path.split('?')[0]}): otomatik davetler ${fmtDur(pause)} durduruldu` +
        (server != null ? ` (Lichess'in istediği bekleme: ${fmtDur(server)})` : ' (Lichess süre bildirmedi)') + '. Oyunlar ve gelen davetler etkilenmez.');
      return res;
    }
    if (res.status === 429) {
      if (Date.now() >= pausedUntil) { // yeni bir duraklama başlat (aynı anda gelen diğer 429'lar süreyi katlamaz)
        streak429++;
        const pause = next429Pause(streak429);
        pausedUntil = Date.now() + pause;
        autoPausedUntil = Math.max(autoPausedUntil, Date.now() + Math.max(AUTO_429_PAUSE_MS, pause));
        log(`Lichess "çok fazla istek" dedi (429): tüm istekler ${Math.round(pause / 1000)} sn duraklatıldı, otomatik davetler ${Math.round(Math.max(AUTO_429_PAUSE_MS, pause) / 60_000)} dk durduruldu.`);
      }
      if (!essential) return res;
      continue;
    }
    if (res.ok) streak429 = 0;
    if (res.status >= 500 && attempt < 3) { await sleep(2000 * (attempt + 1)); continue; }
    return res;
  }
}

/**
 * ndjson akışını satır satır okur; boş satırlar (canlı tutma) atlanır.
 * idleMs: Lichess açık akışlara birkaç saniyede bir boş satır gönderir; bu kadar süre HİÇ veri (boş satır dahil) gelmezse
 * bağlantı sessizce ölmüş sayılır, akış kapatılır ve hata fırlatılır (çağıran yeniden bağlanır). Süre yalnız okuma
 * beklenirken işler: satır işlenirken (ör. motor düşünürken) geçen zaman sayılmaz.
 */
async function stream(path: string, onLine: (o: Record<string, any>) => void | Promise<void>, opts: { essential?: boolean; idleMs?: number; signal?: AbortSignal } = {}): Promise<void> {
  const res = await api('GET', path, undefined, opts);
  if (!res.ok || !res.body) throw new Error(`${path} → HTTP ${res.status}`);
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  for (;;) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const idle = opts.idleMs && opts.idleMs > 0
      ? new Promise<'idle'>((r) => { timer = setTimeout(() => r('idle'), opts.idleMs); })
      : null;
    const got = idle ? await Promise.race([reader.read(), idle]) : await reader.read();
    clearTimeout(timer);
    if (got === 'idle') {
      void reader.cancel().catch(() => {});
      throw new Error(`${Math.round(opts.idleMs! / 1000)} sn hiç veri gelmedi (bağlantı sessizce kopmuş)`);
    }
    const { done, value } = got;
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i: number;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line) continue;
      try { await onLine(JSON.parse(line)); } catch (e) { log('satır işlenemedi:', (e as Error).message); }
    }
  }
}

// ------------------------------------------------------------------ Süre yönetimi
/**
 * Kalan süre ve artışa göre bu hamle için düşünme süresi (ms).
 * overheadMs: hamle başına ölçülen ağ + işlem kaybı (saatten düşen ama düşünmeye gitmeyen süre).
 */
export function thinkTime(remainingMs: number, incMs: number, ply: number, overheadMs = 300): number {
  const movesLeft = Math.max(25, 40 - Math.floor(ply / 4)); // oyun boyunca ~30 hamle daha varsay
  let t = remainingMs / movesLeft + incMs * 0.75 - overheadMs;
  t = Math.min(t, remainingMs * 0.1); // tek hamlede kalan sürenin %10'undan fazlası asla
  if (remainingMs < 20_000) t = Math.min(t, remainingMs / 40 + incMs * 0.5 - overheadMs); // zaman sıkıntısında artışla yaşa
  return Math.max(30, Math.floor(t));
}
/**
 * Süre planı. "old": tek sınır (thinkTime, arama tam o anda kesilir). "new": yumuşak + sert sınır; yumuşak sınır
 * BOT_TM ile seçilir (varsayılan tm2: 20 Ara 2026 SPRT 10+0,1 +11,4 ± 7,6, 10+0 +40,6 ± 15,8; BOT_TM=new önceki, BOT_TM=old en eski).
 * BOT_TM ile seçilir (varsayılan new: 6 Ara 2026 UCI maçı 1+0.1, 140 oyun, +159 ± 49 Elo, SPRT KABUL; BOT_TM=old eskisi).
 */
export const TIME_MODE = process.env.BOT_TM === 'old' ? 'old' : process.env.BOT_TM === 'new' ? 'new' : process.env.BOT_TM === 'tm3' ? 'tm3' : 'tm2';
/**
 * "tm2" (aday, BOT_TM=tm2; motor -DTM2=1 ile derlenmiş olmalı): cengine/uci.c time_plan_new (TM2) ile aynı formül.
 * Yumuşak pay hamle sayısıyla büyür (1. hamlede kalanın ~%1'i, 20.'de ~%3,7, 40.'ta ~%5) + artışın %75'i; motor bunu
 * her iterasyon sonunda kararlılığa göre 0,4–4 kat ölçekler. Artışlı oyunda zor hamleye daha çok süre (SURE_SERT, 27 Ara 2026
 * SPRT 8+0,08 +7,3 ± 5,6): yumuşak pay %10 kısılır, sert sınır yumuşağın 6 katına kadar çıkar ama 3 katı aşan bölüm kalan
 * sürenin %25'ini geçmez. Artışsız oyunda ufuk 30 + hamle/2, sert sınır yumuşağın 3 katı. Hepsinde en çok kalanın %40'ı. Gerekçe: güçlü rakiplere karşı 40. hamlede saatimizin %20'si
 * kalıyordu (onlarınki %50–70) ve yenilgiler 46. hamleden sonra az saatte geldi.
 */
export function timePlanTm2(remainingMs: number, incMs: number, ply: number, overheadMs = 300, kat = 1): { soft: number; hard: number } {
  const avail = Math.max(1, remainingMs - overheadMs);
  const fm = Math.floor(ply / 2) + 1;
  let soft = (0.0594 - 0.0492 * Math.exp(-0.0386 * fm)) * avail + 0.75 * incMs;
  if (incMs <= 0) soft = Math.min(soft, avail / (30 + fm / 2));
  else soft *= 0.9 * kat;
  let hard = Math.min(avail * 0.4, incMs <= 0 ? soft * 3 : Math.max(soft * 3, Math.min(soft * 6, avail * 0.25)));
  soft = Math.max(10, Math.min(soft, avail * 0.4));
  hard = Math.max(soft, hard);
  return { soft: Math.floor(soft), hard: Math.floor(hard) };
}
/**
 * "tm3" (aday, kapalı: BOT_TM=tm3): tm2'nin yumuşak payı 10–35. hamlelerde %50'ye kadar büyür (6'da başlar, 50'de biter).
 * Neden: tahmin (ponder) tuttuğunda hamlenin çoğu rakibin süresinde düşünülüyor ve kendi saatimiz birikiyor; 3+2'de
 * 40. hamlede bizde ~105, rakipte ~60 sn kalıyordu. Saat 90 sn'nin altına inince ek pay azalır, 30 sn'de sıfırlanır.
 * Artışsız oyunda tm2 ile aynı.
 */
export function tm3Kat(remainingMs: number, incMs: number, ply: number): number {
  if (incMs <= 0) return 1;
  const fm = Math.floor(ply / 2) + 1;
  const hamle = Math.max(0, Math.min(1, (fm - 6) / 4, (50 - fm) / 15));
  const saat = Math.max(0, Math.min(1, (remainingMs - 30_000) / 60_000));
  return 1 + 0.5 * hamle * saat;
}
export function timePlan(remainingMs: number, incMs: number, ply: number, overheadMs = 300, mode = TIME_MODE): { soft: number; hard: number } {
  if (mode === 'tm3') return timePlanTm2(remainingMs, incMs, ply, overheadMs, tm3Kat(remainingMs, incMs, ply));
  if (mode === 'tm2') return timePlanTm2(remainingMs, incMs, ply, overheadMs);
  if (mode !== 'new') return { soft: 0, hard: thinkTime(remainingMs, incMs, ply, overheadMs) };
  const movesLeft = Math.max(20, 35 - Math.floor(ply / 5));
  let soft = remainingMs / movesLeft + incMs * 0.8 - overheadMs;
  if (remainingMs < 20_000) soft = Math.min(soft, remainingMs / 30 + incMs * 0.6 - overheadMs);
  soft = Math.max(20, soft);
  const hard = Math.max(30, Math.min(soft * 2.5, remainingMs * 0.25 - overheadMs));
  return { soft: Math.floor(Math.min(soft, hard)), hard: Math.floor(hard) };
}
/** Tablo sorgusunun bekleme sınırı: sorgu süresi saatten gider; artışsız ve az saatte daha sıkı. */
export function tbTimeoutMs(remainingMs: number, incMs: number): number {
  return Math.round(Math.min(1500, incMs < 1000 && remainingMs < 20_000 ? remainingMs / 40 : remainingMs / 20));
}
/** Süre baskısı: rakibin süresi azken (ve bizimki çok fazlayken) beraberliğe razı olma; oyunu uzat. */
export const CONTEMPT_CP = Number(process.env.BOT_CONTEMPT ?? 40);
/**
 * Puan farkına göre beraberlik isteksizliği (aday, varsayılan KAPALI: BOT_RATING_CONTEMPT=0).
 * Değer: her 100 puan fark için santipiyon; en çok BOT_RATING_CONTEMPT_MAX. Fark 50'nin altındaysa 0.
 * 2026-12-10 Stockfihbot (2455?) – biz 2618, 1+2: bir piyon öndeyken motor konumu eşit gördü (0 ile +25 arası),
 * beraberlik puanı da 0 olduğu için üç kez tekrarı seçti. Zayıf rakibe karşı beraberlik bizim için kayıp sayılmalı.
 */
export const RATING_CONTEMPT = Number(process.env.BOT_RATING_CONTEMPT ?? 0);
export const RATING_CONTEMPT_MAX = Number(process.env.BOT_RATING_CONTEMPT_MAX ?? 30);
export function ratingContempt(ratingDiff: number, perHundred = RATING_CONTEMPT, max = RATING_CONTEMPT_MAX): number {
  if (!(perHundred > 0) || !(ratingDiff >= 50)) return 0;
  return Math.min(max, Math.round((ratingDiff * perHundred) / 100));
}
export function contemptFor(myMs: number, oppMs: number, ratingDiff = 0, perHundred = RATING_CONTEMPT): number {
  if (oppMs > 0 && oppMs < 30_000 && myMs > oppMs * 2) return CONTEMPT_CP;
  return ratingContempt(ratingDiff, perHundred);
}

/**
 * Erken beraberlik: yalnız en az 100 puan güçlü rakibe karşı, 15–30. hamleler arasında, son iki değerlendirmemiz
 * eşitken (|cp| ≤ 15) beraberlik teklif edilir ve rakibin teklifi kabul edilir. Zayıf ya da denk rakibe karşı hiç.
 * Dayanak (2026-12-13, bot kayıtlarında 499 oyun): 15–30. hamlede eşit konumda güçlü rakibe karşı puanımız %24
 * (70 oyun, 3G 28B 39M), denk rakibe %44, zayıfa %69. BOT_EARLY_DRAW=0 kapatır.
 */
export const EARLY_DRAW = process.env.BOT_EARLY_DRAW !== '0';
export const EARLY_DRAW_RULE = { minOppEdge: 100, fromMove: 15, toMove: 30, maxCp: Number(process.env.BOT_EARLY_DRAW_CP ?? 15), evals: 2, maxOffers: 2, offerGapPlies: 10 };
/** ratingDiff = bizim puanımız − rakibinki; fullMove = oyunun hamle numarası; recentCp = kendi hamlelerimizdeki değerlendirmeler (bizim açımızdan, kitap/tablo hamlesinde null). */
export function earlyDrawOk(ratingDiff: number, fullMove: number, recentCp: (number | string | null)[], rule = EARLY_DRAW_RULE): boolean {
  if (!(ratingDiff <= -rule.minOppEdge)) return false;
  if (fullMove < rule.fromMove || fullMove > rule.toMove) return false;
  const last = recentCp.slice(-rule.evals);
  return last.length === rule.evals && last.every((v) => typeof v === 'number' && Math.abs(v) <= rule.maxCp);
}

/**
 * Saat beraberliği: saatte gerideyken kazanılamayan oyun sonunda beraberlik teklif edilir / rakibinki kabul edilir.
 *  (a) Tablo son bakışta "beraberlik" dedi (o zamandan beri taş alınmadı, piyon sürülmedi) ve saatimiz rakibinkinin
 *      1,2 katını geçmiyor (geçiyorsa rakibin süresini bitirme şansı var: oynamaya devam).
 *  (b) Tablo yoksa: artış ≤ 0,5 sn, saatimiz < 10 sn ve rakibinkinin %60'ından az, en çok 12 taş, son iki değerlendirme |cp| ≤ 100.
 * Dayanak: 2026-12-19 FpqTJpXQ (1+0, HalucynekBOT 2874): F+2P – F+P aynı renk filler, tablo beraberlik, biz 7 sn rakip 15 sn;
 * rakip 10 kez beraberlik teklif etti, hepsi yok sayıldı; 38 hamle daha karıştırıp süreden kaybettik (−28 puan).
 * BOT_CLOCK_DRAW=0 kapatır.
 */
export const CLOCK_DRAW = process.env.BOT_CLOCK_DRAW !== '0';
export const CLOCK_DRAW_RULE = { tbMaxRatio: 1.2, maxIncMs: 500, maxMyMs: 10_000, maxRatio: 0.6, maxPieces: 12, maxCp: 100, evals: 2, maxOffers: 3, offerGapPlies: 6 };
export function clockDrawOk(s: { tbDraw: boolean; myMs: number; oppMs: number; incMs: number; pieces: number; recentCp: (number | string | null)[] }, rule = CLOCK_DRAW_RULE): boolean {
  if (!(s.myMs > 0) || !(s.oppMs > 0)) return false;
  if (s.tbDraw) return s.myMs <= s.oppMs * rule.tbMaxRatio;
  if (s.incMs > rule.maxIncMs || s.myMs >= rule.maxMyMs || s.myMs >= s.oppMs * rule.maxRatio || s.pieces > rule.maxPieces) return false;
  const last = s.recentCp.slice(-rule.evals);
  return last.length === rule.evals && last.every((v) => typeof v === 'number' && Math.abs(v) <= rule.maxCp);
}
/** FEN'deki taş sayısı (şahlar dahil). */
export const pieceCount = (fen: string): number => fen.split(' ')[0].replace(/[^a-zA-Z]/g, '').length;
/** Tablonun "beraberlik" dediği konumdan bu yana taş alınmadı / piyon sürülmediyse (yarım hamle sayacı ve taş sayısı) hâlâ geçerli say. */
export function tbDrawStill(mark: { ply: number; pieces: number } | null, fen: string, ply: number): boolean {
  if (!mark) return false;
  const halfmove = Number(fen.split(' ')[4]) || 0;
  return pieceCount(fen) === mark.pieces && halfmove >= ply - mark.ply;
}

// ------------------------------------------------------------------ Motor iş parçacığı
// Her oyun kendi worker'ında (ayrı çekirdekte) düşünür; ana iş parçacığı ağ akışlarına ve diğer oyunlara açık kalır.
// Aynı dosya worker olarak da çalışır (workerData.role === 'search').
interface SearchReq { id: number; fen: string; moves: string[]; ms: number; exclude?: string[]; soft?: number; contempt?: number }
interface SearchRes { id: number; bestmove: string | null; depth: number; cp: number | string; pv: string[]; error?: string }

// Motor: varsayılan C/WebAssembly (cengine/, JS motorundan ~3 kat hızlı, varsa NNUE ile); BOT_JS_ENGINE=1 ile eski JS motoru.
type AnySearcher = { clear(): void; search(root: any, limits: any, onLine: (l: any) => void): { bestmove: string | null } };
interface Eng { s: AnySearcher; wasm: boolean }
export function makeSearcher(now?: () => number): Eng {
  if (!process.env.BOT_JS_ENGINE) {
    try { return { s: new WasmSearcher(now) as AnySearcher, wasm: true }; } catch { /* JS motoruna dön */ }
  }
  return { s: new Searcher(now) as unknown as AnySearcher, wasm: false };
}
/** Oyun başına arama iş parçacığı (Lazy SMP). 2 iş parçacığı 1e karşı +83 Elo (166 oyun, 60 ms). BOT_THREADS ile değişir. */
export const THREADS = Math.max(1, Math.min(12, Number(process.env.BOT_THREADS ?? 2))); // motor SMP derlemesi en çok 12
export const engineName = () => (process.env.BOT_JS_ENGINE ? 'JS' : uciEnginePath() ? `C + NNUE, native, ${THREADS} threads per game`
  : (hasNet() ? 'C/WASM + NNUE' : 'C/WASM') + (THREADS > 1 && smpAvailable() ? `, oyun başına ${THREADS} iş parçacığı` : ''));

// ------------------------------------------------------------------ Sohbet komutları
// Rakip ya da izleyiciler oyun sohbetine "!komut" yazınca bot kısa bir cevap verir; başka hiçbir zaman yazmaz (selam hariç).
export const REPO_URL = 'https://github.com/Yagiz-Tyl/Vezir';
// Lichess, BOT hesaplarının link içeren sohbet satırlarını sessizce atar (lila ChatApi: `if user.isBot then !hasLinks`).
// API yine 200 döner, mesaj görünmez. Bu yüzden sohbette link yerine "GitHub: kullanıcı/depo" yazılır.
export const REPO_TEXT = 'GitHub: Yagiz-Tyl/Vezir';
/** lila RawHtml.urlPattern ile aynı: http(s):// ya da .com/.org/.edu biten alan adı link sayılır. */
const LILA_URL = /\b[a-z](?:ttp(?<=http)s?:\/\/\w|(?<![/@.-].)(?:\w{1,15}\.){1,3}(?:com|org|edu)(?![\w~$&*+=#@%]))/i;
export const hasLichessLink = (text: string): boolean => LILA_URL.test(text);
/** Oyun sonu mesajı (Lichess sohbeti en çok 140 karakter, link olmamalı). */
/**
 * İletişim için Lichess kullanıcı adı: oyun sonu mesajında, !contact komutunda ve önerilen profil metninde kullanılır.
 * Varsayılan VezirDEV (iletişim hesabı). Değiştirmek için BOT_CONTACT=ad (başında @ olabilir); BOT_CONTACT= (boş) verilirse
 * iletişim yerine GitHub yazılır. Hesap değişince yalnız bu değişir.
 */
export const DEFAULT_CONTACT = 'VezirDEV';
export const CONTACT = contactName(process.env.BOT_CONTACT ?? DEFAULT_CONTACT);
export function contactName(raw: string | undefined): string {
  const v = (raw ?? '').trim().replace(/^@/, '');
  return /^[A-Za-z0-9_-]{2,30}$/.test(v) ? v : ''; // Lichess kullanıcı adı biçimi; geçersizse yok sayılır
}
/** Oyun sonu mesajı (Lichess sohbet sınırı 140 karakter; link içeremez, @ad içerebilir). */
export function goodbyeText(contact = CONTACT): string {
  return contact
    ? `GG, thanks for the game! Vezir is a new engine made in Turkey. Team & tournament invites: message @${contact}`
    : 'GG, thanks for the game! Vezir is a brand-new engine made in Turkey. Team & tournament invites welcome! ' + REPO_TEXT;
}
export const GOODBYE = goodbyeText();
/** Oyun başı mesajı (140 karakter sınırı; link yok). */
export function greetingText(version = VERSION, contact = CONTACT): string {
  return `Merhaba! İyi oyunlar! Hi, good luck! I'm ${version}, made in Turkey.` +
    (contact ? ` Invites: @${contact}.` : '') + ' Type !help for commands.';
}
/** Botun Lichess profiline (Biyografi) elle yapıştırılacak metin: node lichess-bot.mjs --profil */
export function profileText(contact = CONTACT): string {
  return `Vezir: a chess engine written from scratch in Turkey (C/WebAssembly + own NNUE). ` +
    (contact ? `Team & tournament invites welcome, message @${contact}. ` : 'Team & tournament invites welcome. ') +
    `Source: ${REPO_URL.replace(/^https:\/\//, '')}`;
}
export interface ChatCtx { engine: string; version: string; evalCp?: number | string; depth?: number; source?: string }
/** "!komut" için cevap metni (bilinmeyen komut ya da komut değilse null). Dışa açık: testler için. */
export function chatReply(text: string, ctx: ChatCtx): string | null {
  const m = /^!\s*([a-zA-ZçğıöşüÇĞİÖŞÜ]+)/.exec(text.trim());
  if (!m) return null;
  const cmd = m[1].toLowerCase();
  if (cmd === 'help' || cmd === 'yardim' || cmd === 'yardım' || cmd === 'commands')
    return `Commands: !eval (my evaluation), !engine (engine info), !github (source code)${CONTACT ? ', !contact' : ''}, !help`;
  if (cmd === 'eval' || cmd === 'degerlendirme') {
    if (ctx.source) return `Last move came from ${ctx.source}, no search eval for it yet.`;
    if (ctx.evalCp === undefined) return 'No evaluation yet, ask me again after my next move.';
    const v = ctx.evalCp;
    const txt = typeof v === 'number' ? `${v >= 0 ? '+' : ''}${(v / 100).toFixed(2)}` : String(v);
    return `Eval (from my side): ${txt}${ctx.depth ? `, depth ${ctx.depth}` : ''}.`;
  }
  if (cmd === 'engine' || cmd === 'motor' || cmd === 'info' || cmd === 'name')
    return `${ctx.version}. Own engine written from scratch in C (${ctx.engine}), made in Turkey. ${REPO_TEXT}`;
  if (cmd === 'github' || cmd === 'source' || cmd === 'kod') return `Source code: ${REPO_TEXT}`;
  if (cmd === 'contact' || cmd === 'iletisim' || cmd === 'iletişim' || cmd === 'invite')
    return CONTACT ? `Team & tournament invites: message @${CONTACT} on Lichess.` : `Team & tournament invites welcome! ${REPO_TEXT}`;
  return null;
}

function runSearch(eng: Eng, q: SearchReq): SearchRes {
  let root: unknown;
  if (eng.wasm) root = { fen: q.fen, moves: q.moves };
  else {
    const pos = Position.fromFen(q.fen);
    for (const u of q.moves) { const m = parseUciMove(pos, u); if (m === null) throw new Error('tanınmayan hamle ' + u); pos.makeMove(m); }
    root = pos;
  }
  const searcher = eng.s;
  // C motoru transpozisyon tablosunu hamleler arasında korur (kayıtlar arama kuşağıyla yaşlanır); JS motoru her hamlede temizlenir
  if (!eng.wasm) searcher.clear();
  else {
    const w = searcher as unknown as { setSoft?(ms: number): void; setContempt?(cp: number): void };
    w.setSoft?.(q.soft ?? 0);
    w.setContempt?.(q.contempt ?? 0);
  }
  let depth = 0, cp: number | string = 0, pv: string[] = [];
  const out = searcher.search(root, { maxDepth: 64, movetimeMs: q.ms, multipv: 1, ...(q.exclude?.length ? { excludeRoot: q.exclude } : {}) }, (l) => {
    if (l.multipv !== 1) return;
    depth = l.depth;
    cp = l.score.mate !== undefined ? `M${l.score.mate}` : (l.score.cp ?? 0);
    pv = l.pv;
  });
  return { id: q.id, bestmove: out.bestmove, depth, cp, pv: out.bestmove && pv[0] === out.bestmove ? pv : [] };
}

// Durdurma kanalı: worker arama sırasında mesaj alamaz; ana iş parçacığı paylaşılan belleğe "şu aramayı şu anda bitir" yazar.
// ctl[0] = arama no, ctl[1] = bitiş zamanı (Date.now() ölçeğinde). Worker'ın saati bu zamandan sonra "sonsuz" döner → arama biter.
if (!isMainThread && (workerData as { role?: string } | null)?.role === 'search') {
  const ctl = new Float64Array((workerData as { ctl: SharedArrayBuffer }).ctl);
  let current = -1;
  const searcher = makeSearcher(() => (ctl[0] === current && Date.now() >= ctl[1] ? Infinity : performance.now()));
  const threadsReady: Promise<unknown> = searcher.wasm && THREADS > 1
    ? (searcher.s as unknown as { startThreads(n: number): Promise<boolean> }).startThreads(THREADS).catch(() => false)
    : Promise.resolve(false);
  parentPort!.on('message', async (q: SearchReq) => {
    await threadsReady;
    current = q.id;
    try { parentPort!.postMessage(runSearch(searcher, q)); }
    catch (e) { parentPort!.postMessage({ id: q.id, bestmove: null, depth: 0, cp: 0, pv: [], error: (e as Error).message }); }
    current = -1;
  });
}

/** Bir oyunun motoru: worker açılamazsa (ör. paketlenmemiş .ts ile çalışırken) aynı iş parçacığında düşünür (o zaman ponder yok). */
class GameEngine implements BotEngine {
  private w: Worker | null = null;
  private local: Eng | null = null;
  private seq = 0;
  private waiting = new Map<number, (r: SearchRes) => void>();
  private ctl = new Float64Array(new SharedArrayBuffer(16));
  constructor() {
    const self = fileURLToPath(import.meta.url);
    if (self.endsWith('.mjs') && !process.env.BOT_NO_WORKERS) {
      try {
        this.w = new Worker(self, { workerData: { role: 'search', ctl: this.ctl.buffer } });
        this.w.on('message', (r: SearchRes) => { this.waiting.get(r.id)?.(r); this.waiting.delete(r.id); });
        this.w.on('error', (e: Error) => this.fail('motor iş parçacığı hatası: ' + e.message));
        this.w.on('exit', (code) => { if (this.w) this.fail('motor iş parçacığı kapandı (' + code + ')'); });
        this.w.unref();
      } catch { this.w = null; }
    }
  }
  /** Rakibin süresinde düşünme yalnız worker varken mümkün (ana iş parçacığı serbest kalmalı). */
  get canPonder(): boolean { return this.w !== null; }
  private fail(msg: string): void {
    log(msg + '; bu oyun ana iş parçacığında sürdürülecek');
    this.w = null;
    for (const [id, cb] of this.waiting) cb({ id, bestmove: null, depth: 0, cp: 0, pv: [], error: msg });
    this.waiting.clear();
  }
  /** Aramayı başlatır; worker'da sıraya girer. */
  start(q: Omit<SearchReq, 'id'>): { id: number; done: Promise<SearchRes> } {
    const id = ++this.seq;
    const done = (async (): Promise<SearchRes> => {
      if (this.w) {
        const r = await new Promise<SearchRes>((res) => { this.waiting.set(id, res); this.w!.postMessage({ ...q, id }); });
        if (!r.error || this.w) return r;
      }
      this.local ??= makeSearcher();
      return runSearch(this.local, { ...q, id });
    })();
    return { id, done };
  }
  search(q: Omit<SearchReq, 'id'>): Promise<SearchRes> { return this.start(q).done; }
  /** Süren bir aramayı en geç `atMs` (Date.now() ölçeğinde) anında bitirir. */
  stopAt(id: number, atMs: number): void { this.ctl[1] = atMs; this.ctl[0] = id; }
  close(): void { const w = this.w; this.w = null; void w?.terminate(); }
}

// ------------------------------------------------------------------ Yerel UCI motoru (vezir-uci.exe)
// WASM motoruyla aynı C kodu, ama yerel derleme (AVX2): aynı sürede daha çok düğüm. Bot klasöründe vezir-uci.exe
// (ya da vezir-uci) varsa o kullanılır; BOT_UCI=<yol> başka dosya, BOT_UCI=0 WASM'e döner. Her oyun kendi sürecinde.
// Vezir'e özel go eklentileri (cengine/uci.c): "softtime <ms>" (yumuşak sınır) ve sondaki "excludemoves m1 m2 ...".
export function uciEnginePath(env = process.env.BOT_UCI, dir = HERE): string | null {
  if (env === '0') return null;
  if (env) return existsSync(env) ? env : null;
  for (const n of ['vezir-uci.exe', 'vezir-uci']) { const p = path.join(dir, n); if (existsSync(p)) return p; }
  return null;
}
const UCI_PATH = process.env.BOT_JS_ENGINE ? null : uciEnginePath();
/** "info depth .. score cp|mate .. pv .." satırı → derinlik, değerlendirme (WASM'deki gibi mat "M3"), PV. */
export function parseUciInfo(line: string): { depth: number; cp: number | string; pv: string[] } | null {
  const t = line.trim().split(/\s+/);
  if (t[0] !== 'info') return null;
  const di = t.indexOf('depth'), si = t.indexOf('score'), pi = t.indexOf('pv');
  if (di < 0 || si < 0 || pi < 0) return null;
  const v = Number(t[si + 2]);
  return { depth: Number(t[di + 1]), cp: t[si + 1] === 'mate' ? `M${v}` : v, pv: t.slice(pi + 1) };
}
/** UCI "go" satırı (bot isteğinden). */
export function uciGoLine(q: { ms: number; soft?: number; exclude?: string[] }): string {
  return `go movetime ${Math.max(1, Math.round(q.ms))}` + (q.soft ? ` softtime ${Math.max(1, Math.round(q.soft))}` : '') +
    (q.exclude?.length ? ` excludemoves ${q.exclude.join(' ')}` : '');
}
interface BotEngine {
  readonly canPonder: boolean;
  start(q: Omit<SearchReq, 'id'>): { id: number; done: Promise<SearchRes> };
  search(q: Omit<SearchReq, 'id'>): Promise<SearchRes>;
  stopAt(id: number, atMs: number): void;
  close(): void;
}
export class UciGameEngine implements BotEngine {
  private p: ReturnType<typeof spawn> | null = null;
  private buf = '';
  private ready: Promise<void>;
  private chain: Promise<unknown> = Promise.resolve();
  private seq = 0;
  private done = 0; // biten son aramanın numarası
  private stops = new Map<number, number>(); // henüz başlamamış aramalar için durdurma anı
  private cur: { id: number; resolve: (r: SearchRes) => void; depth: number; cp: number | string; pv: string[]; timer?: ReturnType<typeof setTimeout> } | null = null;
  private contempt: number | null = null;
  private fallback: GameEngine | null = null;
  private dead = false;
  constructor(exe: string) {
    let readyOk: () => void = () => {};
    this.ready = new Promise<void>((res) => { readyOk = res; });
    try {
      const p = spawn(exe, [], { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
      this.p = p;
      p.stdout!.setEncoding('utf8');
      p.stdout!.on('data', (d: string) => {
        this.buf += d;
        let i;
        while ((i = this.buf.indexOf('\n')) >= 0) {
          const line = this.buf.slice(0, i).replace(/\r$/, ''); this.buf = this.buf.slice(i + 1);
          if (line === 'readyok') readyOk();
          else this.onLine(line);
        }
      });
      p.on('error', (e) => this.die('yerel motor açılamadı: ' + e.message, readyOk));
      p.on('exit', (code) => { if (this.p) this.die(`yerel motor kapandı (${code})`, readyOk); });
      p.stdin!.on('error', () => { /* süreç kapanırken yazma hatası: exit olayı ele alır */ });
      this.send('uci');
      this.send(`setoption name Threads value ${THREADS}`);
      this.send('setoption name Move Overhead value 0'); // bot payı timePlan'de zaten düşüyor
      this.send('isready');
    } catch (e) { this.die('yerel motor açılamadı: ' + (e as Error).message, readyOk); }
  }
  get canPonder(): boolean { return true; }
  private send(s: string): void { if (this.p && !this.dead) this.p.stdin!.write(s + '\n'); }
  private die(msg: string, readyOk: () => void): void {
    if (this.dead) return;
    log(msg + '; bu oyun WASM motoruyla sürdürülecek');
    this.dead = true; this.p = null;
    readyOk();
    const c = this.cur; this.cur = null;
    if (c) { clearTimeout(c.timer); c.resolve({ id: c.id, bestmove: null, depth: 0, cp: 0, pv: [], error: msg }); }
  }
  private onLine(line: string): void {
    const c = this.cur;
    if (!c) return;
    if (line.startsWith('bestmove')) {
      const b = line.split(/\s+/)[1];
      const best = b && b !== '0000' && b !== '(none)' ? b : null;
      clearTimeout(c.timer); this.cur = null; this.done = c.id;
      c.resolve({ id: c.id, bestmove: best, depth: c.depth, cp: c.cp, pv: best && c.pv[0] === best ? c.pv : [] });
      return;
    }
    const info = parseUciInfo(line);
    if (info) { c.depth = info.depth; c.cp = info.cp; c.pv = info.pv; }
  }
  start(q: Omit<SearchReq, 'id'>): { id: number; done: Promise<SearchRes> } {
    const id = ++this.seq;
    const done = this.chain.then(() => this.run(id, q));
    this.chain = done.catch(() => undefined);
    return { id, done };
  }
  private async run(id: number, q: Omit<SearchReq, 'id'>): Promise<SearchRes> {
    await this.ready;
    const stopAt = this.stops.get(id); this.stops.delete(id);
    if (!this.dead && stopAt !== undefined && stopAt <= Date.now() && q.ms >= PONDER_MAX_MS) {
      this.done = id; // başlamadan iptal edilmiş ponder
      return { id, bestmove: null, depth: 0, cp: 0, pv: [] };
    }
    if (this.dead) {
      this.fallback ??= new GameEngine();
      const r = await this.fallback.search(q);
      return { ...r, id };
    }
    const r = await new Promise<SearchRes>((resolve) => {
      this.cur = { id, resolve, depth: 0, cp: 0, pv: [] };
      const ct = q.contempt ?? 0;
      if (ct !== this.contempt) { this.send(`setoption name Contempt value ${ct}`); this.contempt = ct; }
      this.send(`position fen ${q.fen}${q.moves.length ? ' moves ' + q.moves.join(' ') : ''}`);
      this.send(uciGoLine(q));
      if (stopAt !== undefined) this.scheduleStop(stopAt);
    });
    if (r.error) { // süreç arama sırasında öldü: aynı isteği WASM ile yeniden dene
      this.fallback ??= new GameEngine();
      return { ...(await this.fallback.search(q)), id };
    }
    return r;
  }
  search(q: Omit<SearchReq, 'id'>): Promise<SearchRes> { return this.start(q).done; }
  private scheduleStop(atMs: number): void {
    const c = this.cur;
    if (!c) return;
    clearTimeout(c.timer);
    const d = atMs - Date.now();
    if (d <= 0) this.send('stop');
    else c.timer = setTimeout(() => { if (this.cur === c) this.send('stop'); }, d);
  }
  /** Süren (ya da sıradaki) bir aramayı en geç `atMs` (Date.now() ölçeğinde) anında bitirir. */
  stopAt(id: number, atMs: number): void {
    if (this.dead && this.fallback) return; // WASM'e düşülen aramalar kendi bütçesiyle biter
    if (this.cur?.id === id) this.scheduleStop(atMs);
    else if (id > this.done) this.stops.set(id, atMs);
  }
  close(): void {
    const c = this.cur; if (c) clearTimeout(c.timer);
    const p = this.p; this.p = null; this.dead = true;
    if (p) { try { p.stdin!.write('quit\n'); } catch { /* yok */ } setTimeout(() => { try { p.kill(); } catch { /* yok */ } }, 2000).unref(); }
    this.fallback?.close();
  }
}
const makeGameEngine = (): BotEngine => (UCI_PATH ? new UciGameEngine(UCI_PATH) : new GameEngine());

/** Rakibin süresinde düşünme (ponder). BOT_PONDER=0 ile kapatılır. */
const PONDER = process.env.BOT_PONDER !== '0';
const PONDER_MAX_MS = 10 * 60_000;
/**
 * Ponder isabetinde bu hamle için ne kadar daha düşünülür: normal bütçeden önceden düşünülen süre düşülür,
 * ama en az bütçenin %20'si (arama zaten derin; kalan süre saate kalır).
 */
export function ponderHitExtra(budgetMs: number, ponderedMs: number, mode = TIME_MODE): number {
  // tm2: önceden düşünülen süre tamamen sayılır, en az 30 ms (IronRook PonderKeep: 1+0'da süre kaybı 41 → 0, +7,5 Elo)
  const floor = mode === 'tm2' || mode === 'tm3' ? 30 : Math.round(budgetMs * 0.2);
  return Math.max(floor, Math.min(budgetMs, budgetMs - ponderedMs));
}
let ponderHits = 0, ponderTries = 0;

// ------------------------------------------------------------------ Oyun
const book = getBook();
/** Açılış süzgeci (cp; 0 = kapalı): kitap/usta hamlesi motorun kısa aramasına göre bu kadar kötüyse oynanmaz, motor düşünür. */
const KITAP_SUZGEC = Number(process.env.BOT_KITAP_SUZGEC ?? 0);
/**
 * Yerel kitap dosyası (BOT_KITAP=<yol>; boş = kapalı). Yüklenirse açılışta yalnız o kullanılır: usta sorgusu ve eski kitap
 * devre dışı, konum dosyada yoksa motor düşünür. Okunamaz ya da bozuksa bugünkü yola dönülür.
 */
const kitapOku = (yol: string | undefined): Kitap | null => {
  if (!yol || !isMainThread) return null;
  try { return kitapCoz(readFileSync(yol, 'utf8')); }
  catch (e) { log(`kitap dosyası kullanılamıyor (${yol}): ${(e as Error).message}; ${yol === process.env.BOT_KITAP ? 'usta oyunları / yerel kitapla' : 'BOT_KITAP ile'} devam`); return null; }
};
const KITAP = kitapOku(process.env.BOT_KITAP);
/**
 * Aday, kapalı: BOT_KITAP2=<yol> verilirse puanı BOT_KITAP2_ALT'ın (2900) altındaki rakiplere karşı oyunların BOT_KITAP2_ORAN
 * yüzdesinde (100) önce bu dosyaya bakılır; konum onda yoksa BOT_KITAP. Yalnız BOT_KITAP ile birlikte çalışır. Satır silinince eski kitap.
 */
const KITAP2 = KITAP && kitapOku(process.env.BOT_KITAP2);
const KITAP2_ALT = Number(process.env.BOT_KITAP2_ALT || 2900), KITAP2_ORAN = Number(process.env.BOT_KITAP2_ORAN || 100);
/** En iyi kitap hamlesinden en çok bu kadar cp kötü hamleler de seçilebilir. */
const KITAP_PAY = Number(process.env.BOT_KITAP_PAY || 8) >= 0 ? Number(process.env.BOT_KITAP_PAY || 8) : 8;
/** Tohumdan [0,1) sayı (oyun içinde tekrarlanabilir açılış seçimi). */
function seededRandom(n: number): number {
  let t = (n >>> 0) + 0x6d2b79f5;
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const active = new Set<string>();
let botId = '';

// ------------------------------------------------------------------ Takılan oyun bekçisi
// 2026-12-09 KsQKF1GV: NanoZeroOrg ilk hamlesini hiç yapmadı, Lichess de davetle başlayan oyunu kendisi iptal etmedi;
// bot ~14 saat o oyunda bekledi, yer dolu olduğu için tüm davetleri "later" ile reddetti ve hiç maç atmadı.
// Artık: rakip ilk hamlesini süresinde yapmazsa oyun iptal edilir (abort), rakip oyunu terk ederse zafer istenir
// (claim-victory), akış sessizce koparsa yeniden bağlanılır, hiçbiri işe yaramazsa oyun bırakılıp yer boşaltılır.
/** Rakip ilk hamlesini bu kadar sürede yapmazsa oyun iptal edilir (rakip BOT ise; insan rakipte iki katı). */
const FIRST_MOVE_MS = Number(process.env.BOT_FIRST_MOVE_MS ?? 30_000);
/** Rakibin saati bittikten bu kadar sonra hâlâ haber yoksa zafer istenir ve akış yenilenir. */
const FLAG_GRACE_MS = Number(process.env.BOT_FLAG_GRACE_MS ?? 20_000);
/** İptal / zafer isteği de işe yaramazsa (rakip sırası, beklenen süre + bu kadar) oyun bırakılır, yer boşaltılır. */
const GIVEUP_MS = Number(process.env.BOT_STALL_GIVEUP_MS ?? 5 * 60_000);
/**
 * Oyun akışından bu kadar süre hiç veri (canlı tutma satırı dahil) gelmezse bağlantı kopmuş sayılır, yeniden bağlanılır.
 * Lichess ~7 sn'de bir boş satır yollar. 60 sn çok uzundu: 2026-12-10 duchessAI (3+2) oyununda akış 44 sn dondu,
 * rakibin hamlesi gelmedi ve süreden kaybedildi. 12 sn: bir canlı tutma satırı kaçsa da yanlış alarm vermez.
 */
const GAME_IDLE_MS = Number(process.env.BOT_GAME_IDLE_MS ?? 12_000);
const EVENT_IDLE_MS = Number(process.env.BOT_EVENT_IDLE_MS ?? 60_000);
const WATCHDOG_TICK_MS = Number(process.env.BOT_WATCHDOG_TICK_MS ?? 5_000);
/** Bırakılan oyunlar: olay akışı yeniden bağlanınca bu oyunlar için gelen gameStart yok sayılır. */
const abandoned = new Map<string, number>();

export type StallInfo = {
  now: number;
  /** Son bilinen durumda sıra rakipte ve oyun sürüyor */
  oppToMove: boolean;
  /** Oynanan yarım hamle sayısı (< 2 ise saatler işlemiyor, oyun iptal edilebilir) */
  plies: number;
  /** Son yeni hamlenin geldiği an (aynı konumla yeniden bağlanmak sayacı sıfırlamaz) */
  lastChangeAt: number;
  /** Son durumda rakibin kalan süresi (ms) */
  oppClockMs: number;
  /** İlk hamle için tanınan süre (ms) */
  firstMoveMs: number;
  /** Lichess "rakip ayrıldı, şu andan itibaren zafer istenebilir" dediyse o an */
  claimAt: number | null;
  flagGraceMs?: number;
  giveUpMs?: number;
};
export type StallAction = 'none' | 'abort' | 'claim' | 'refresh' | 'giveup';
/** Takılan oyunda ne yapılacağı (saf işlev; zamanlama ve tekrar denemeyi çağıran yönetir). */
export function stallAction(s: StallInfo): StallAction {
  if (!s.oppToMove) return 'none'; // sıra bizde: motor düşünüyor ya da hamle gönderiliyor
  const waited = s.now - s.lastChangeAt;
  const giveUp = s.giveUpMs ?? GIVEUP_MS;
  if (s.plies < 2) {
    // Saatler henüz işlemiyor: Lichess davetli oyunlarda kendisi iptal etmeyebiliyor, rakip hiç oynamazsa sonsuza dek sürer
    if (waited >= s.firstMoveMs + giveUp) return 'giveup';
    return waited >= s.firstMoveMs ? 'abort' : 'none';
  }
  if (s.claimAt != null && s.now >= s.claimAt) return 'claim';
  const due = Math.max(0, s.oppClockMs) + (s.flagGraceMs ?? FLAG_GRACE_MS);
  if (waited >= due + giveUp) return 'giveup';
  return waited >= due ? 'refresh' : 'none';
}

async function playGame(gameId: string): Promise<void> {
  active.add(gameId);
  const engine = makeGameEngine();
  const seed = Math.floor(Math.random() * 2 ** 31); // her oyunda farklı açılış, oyun içinde sabit
  let myColor: 0 | 1 = 0;
  let startFen = START_FEN;
  let lastPlayedFor = -1; // aynı konum için iki kez hamle göndermemek için
  let greeted = false;
  let contempt = 0; // süre baskısı (rakibin süresi azken) ya da puan farkı (BOT_RATING_CONTEMPT): beraberlikten kaçın
  let kitap2 = false; // bu oyunda ikinci kitap mı (BOT_KITAP2)
  let ratingDiff = 0; // bizim puanımız − rakibin puanı (gameFull'dan)
  let lastEval: { cp?: number | string; depth?: number; source?: string } = {};
  const evalHist: (number | string | null)[] = []; // kendi hamlelerimizdeki değerlendirme (erken beraberlik için)
  let drawOffers = 0, lastOfferPly = -99, drawAnswered = -1;
  let clockOffers = 0, lastClockOfferPly = -99;
  let tbDrawMark: { ply: number; pieces: number } | null = null; // tablonun son "beraberlik" dediği konum (saat beraberliği için)
  let chatReplies = 0, lastChatAt = 0;
  let names = { white: '?', black: '?' };
  // Ağ/işlem kaybı ölçümü: kendi saatimizin hamle başına gerçekten ne kadar düştüğü
  // (kayıp = saatin düştüğü − motorun gerçekten düşündüğü süre: ağ gidiş-dönüşü, tablo/açılış sorguları, Lichess gecikmesi)
  let overhead = 300, prevRemaining = -1, prevSearch = 0, prevInc = 0, prevPly = -1;
  // Rakibin süresinde düşünülen konum: tahmin edilen cevap + o aramanın kimliği
  let ponder: { predicted: string; plyCount: number; startedAt: number; id: number; done: Promise<SearchRes> } | null = null;
  const stopPonder = () => { if (ponder) { engine.stopAt(ponder.id, 0); ponder = null; } };
  // Bekçi durumu (bkz. stallAction)
  let finished = false;
  let lastPlies = -1, lastChangeAt = Date.now(), oppToMove = false, oppClockMs = 0, claimAt: number | null = null;
  let oppIsBot = true;
  let streamCtrl: AbortController | null = null; // şu anki oyun akışı (bekçi yeniler, oyun bitince kapatılır)
  const tried = new Map<string, number>(); // bekçi eylemi → son deneme anı (aynı isteği sık sık göndermemek için)

  /** Hamlemizi gönderdikten sonra, aramanın öngördüğü rakip cevabından sonraki konumu düşünmeye başla. */
  const startPonder = (moves: string[], played: string, searched: SearchRes | null) => {
    if (!PONDER || !engine.canPonder || !searched || searched.bestmove !== played) return;
    const predicted = searched.pv[1];
    if (!predicted) return;
    const p = Position.fromFen(startFen);
    for (const u of [...moves, played]) { const m = parseUciMove(p, u); if (m === null) return; p.makeMove(m); }
    if (!p.legalMoves().some((m) => moveToUci(m) === predicted)) return;
    const after = parseUciMove(p, predicted)!; p.makeMove(after);
    if (p.status().kind !== 'ongoing') return;
    const job = engine.start({ fen: startFen, moves: [...moves, played, predicted], ms: PONDER_MAX_MS, contempt });
    ponder = { predicted, plyCount: moves.length + 2, startedAt: Date.now(), id: job.id, done: job.done };
    if (process.env.BOT_DEBUG_PONDER) console.log(`PONDER_TAHMIN ${gameId} ${predicted}`);
  };

  const onState = async (st: Record<string, any>) => {
    if (st.status && st.status !== 'started' && st.status !== 'created') {
      if (finished) return; // yeniden bağlanınca biten oyun bir kez daha gelebilir: ikinci kez yazma
      finished = true;
      streamCtrl?.abort(); // Lichess akışı kapatmasa da oyun bitti: yer hemen boşalsın
      const result = st.winner ? (st.winner === (myColor === 0 ? 'white' : 'black') ? 'galibiyet' : 'mağlubiyet') : 'beraberlik';
      stopPonder();
      log(`oyun ${gameId} bitti: ${st.status} → ${result}${ponderTries ? ` (ponder isabeti şimdiye dek ${ponderHits}/${ponderTries})` : ''}`);
      if (st.status !== 'aborted' && st.status !== 'noStart') {
        void api('POST', `/api/bot/game/${gameId}/chat`, { room: 'player', text: GOODBYE })
          .then((r) => { if (!r.ok) log(`oyun ${gameId}: oyun sonu mesajı gönderilemedi (HTTP ${r.status})`); })
          .catch((e) => log(`oyun ${gameId}: oyun sonu mesajı gönderilemedi: ${(e as Error).message}`));
      }
      try { appendFileSync(LOG_FILE, JSON.stringify({ gameId, at: new Date().toISOString(), color: myColor === 0 ? 'white' : 'black', ...names, status: st.status, winner: st.winner ?? null, result }) + '\n'); } catch { /* yok say */ }
      void (async () => {
        await sleep(3000); // Lichess oyunu kaydetsin
        try {
          const r = await api('GET', `/game/export/${gameId}?clocks=true&evals=false&opening=true`);
          if (r.ok) appendFileSync(PGN_FILE, (await r.text()).trim() + '\n\n');
        } catch { /* yok say */ }
      })();
      return;
    }
    const moves: string[] = (st.moves ?? '').trim() ? String(st.moves).trim().split(/\s+/) : [];
    const pos = Position.fromFen(startFen);
    for (const u of moves) {
      const m = parseUciMove(pos, u);
      if (m === null) { log(`oyun ${gameId}: tanınmayan hamle ${u}`); return; }
      pos.makeMove(m);
    }
    // Bekçi: yalnız YENİ hamle sayacı sıfırlar (aynı konumla yeniden bağlanmak rakibe ek süre kazandırmaz)
    // (rakibin saati de yalnız yeni hamlede alınır: yeniden bağlanınca gelen değer sayacı ileri itmesin)
    if (moves.length !== lastPlies) {
      lastPlies = moves.length; lastChangeAt = Date.now(); claimAt = null; tried.clear();
      oppClockMs = Number(myColor === 0 ? st.btime : st.wtime) || 0;
    }
    oppToMove = pos.turn !== myColor && pos.status().kind === 'ongoing';
    // Rakip beraberlik teklif ediyorsa: kural uyuyorsa kabul et; uymuyorsa yok say (hamle yapmak teklifi reddeder)
    const oppOffers = !!(myColor === 0 ? st.bdraw : st.wdraw);
    if (oppOffers && drawAnswered !== moves.length && pos.status().kind === 'ongoing') {
      drawAnswered = moves.length;
      const fenNow = pos.toFen();
      const fullMove = Number(fenNow.split(' ')[5]) || Math.floor(moves.length / 2) + 1;
      const myMs = Number(myColor === 0 ? st.wtime : st.btime) || 0, oppMs = Number(myColor === 0 ? st.btime : st.wtime) || 0;
      const tbDrawNow = tbDrawStill(tbDrawMark, fenNow, moves.length);
      const early = EARLY_DRAW && earlyDrawOk(ratingDiff, fullMove, evalHist);
      const byClock = !early && CLOCK_DRAW && clockDrawOk({ tbDraw: tbDrawNow, myMs, oppMs, incMs: Number(myColor === 0 ? st.winc : st.binc) || 0, pieces: pieceCount(fenNow), recentCp: evalHist });
      if (early || byClock) {
        const r = await api('POST', `/api/bot/game/${gameId}/draw/yes`);
        const why = early ? `rakip ${-ratingDiff} puan güçlü` : `${tbDrawNow ? 'tablo: beraberlik' : 'kazanılamayan oyun sonu'}, saatim ${(myMs / 1000).toFixed(1)} sn, rakibin ${(oppMs / 1000).toFixed(1)} sn`;
        log(`oyun ${gameId}: rakibin beraberlik teklifi kabul edildi (hamle ${fullMove}, ${why}, son değerlendirmeler ${evalHist.slice(-2).join(', ')})${r.ok ? '' : ` ama istek başarısız (HTTP ${r.status})`}`);
        if (r.ok) return;
      } else {
        log(`oyun ${gameId}: rakibin beraberlik teklifi yok sayıldı (hamle ${fullMove})`);
      }
    }
    if (pos.turn !== myColor || moves.length === lastPlayedFor) return;
    if (pos.status().kind !== 'ongoing') return;
    lastPlayedFor = moves.length;

    const remaining = Number(myColor === 0 ? st.wtime : st.btime) || 60_000;
    const inc = Number(myColor === 0 ? st.winc : st.binc) || 0;
    const oppRemaining = Number(myColor === 0 ? st.btime : st.wtime) || 0;
    const newContempt = contemptFor(remaining, oppRemaining, ratingDiff);
    if (newContempt !== contempt) {
      const timeMode = newContempt === CONTEMPT_CP && oppRemaining > 0 && oppRemaining < 30_000;
      contempt = newContempt;
      log(`oyun ${gameId}: ${!contempt ? 'beraberlikten kaçınma kapandı'
        : timeMode ? `rakibin süresi az (${(oppRemaining / 1000).toFixed(0)} sn): beraberlikten kaçınılıyor (contempt ${contempt})`
        : `rakip ${ratingDiff} puan düşük: beraberlikten kaçınılıyor (contempt ${contempt})`}`);
    }
    // Her iki tarafın ilk hamlesinde Lichess saati işletmez ve artış eklemez: o hamleden sonra ölçüm yapılmaz (yoksa artış kadar sahte kayıp)
    if (prevRemaining > 0 && prevPly >= 2) {
      // Düşünme dışı kayıp. Eskiden duvar saatiyle (hamle POST'u dönene dek) ölçülüyordu: saat düşüşüyle hep eşit çıkıp
      // ≈0 ölçülüyor, kayıp alt sınırda (150) takılı kalıyordu; oysa az saatte hamle başına 0,1–0,25 sn arama dışı gidiyordu.
      const lost = prevRemaining + prevInc - remaining - prevSearch;
      if (lost > -2000 && lost < 10_000) overhead = Math.min(3000, Math.max(150, Math.round(overhead * 0.6 + Math.max(0, lost) * 0.4 + 50)));
    }
    const turnStart = Date.now();
    let searchMs = 0; // bu hamlede motorun saatimizden düşündüğü süre (kayıp ölçümü için)
    let uci: string | null = null;
    let info = '';
    // Ponder: tahmin tuttuysa süren aramayı kısa sürede bitir; tutmadıysa hemen durdur
    let fromPonder: SearchRes | null = null;
    let budget = 0;
    if (ponder) {
      const p = ponder; ponder = null;
      ponderTries++;
      if (moves.length === p.plyCount && moves[moves.length - 1] === p.predicted) {
        const plan = timePlan(remaining, inc, moves.length, overhead);
        budget = plan.soft ? Math.min(plan.hard, Math.round(plan.soft * 1.3)) : plan.hard;
        const pondered = Date.now() - p.startedAt;
        engine.stopAt(p.id, Date.now() + ponderHitExtra(budget, pondered));
        const r = await p.done;
        searchMs = Date.now() - turnStart;
        if (r.bestmove && !r.error) { fromPonder = r; ponderHits++; }
      } else {
        engine.stopAt(p.id, 0);
      }
    }
    let searched: SearchRes | null = null;
    const legalNow = pos.legalMoves().map((m) => moveToUci(m));
    // 0) Tek hamlede mat varsa hiçbir şeye sorma, hemen oyna; tekrara giden hamleleri de not et
    let mateNow: string | null = null;
    const repeats: string[] = [];
    for (const m of pos.legalMoves()) {
      if (!pos.makeMove(m)) continue;
      const u = moveToUci(m);
      if (!mateNow && !pos.hasLegalMove() && pos.inCheck()) mateNow = u;
      if (pos.isRepetition()) repeats.push(u);
      pos.unmakeMove();
    }
    // 1) Oyun sonu tablosu (≤7 taş): kesin sonuç bilinen konumda en iyi hamle
    const fenNow = pos.toFen();
    const tb: TbPick | null = mateNow ? { uci: mateNow, outcome: 'kazanç', detail: 'mat', zorla: true }
      : remaining > 4000 && tbEligible(fenNow) ? await tablebaseMove(fenNow, tbTimeoutMs(remaining, inc), fromPonder?.bestmove, repeats, konumTekrarlandi(startFen, moves)) : null;
    // 2) Açılış: kitap dosyası (BOT_KITAP) varsa yalnız o; yoksa usta oyunları istatistiği, o da yoksa yerel kitap
    const kitapAcik = KITAP && !tb && !fromPonder && startFen === START_FEN, kitapSans = seededRandom(seed + moves.length * 7919);
    let kitap = kitapAcik && kitap2 ? kitapSec(KITAP2!, fenNow, kitapSans, KITAP_PAY) : null;
    const ikinciden = kitap !== null;
    if (kitapAcik) kitap ??= kitapSec(KITAP, fenNow, kitapSans, KITAP_PAY);
    if (kitap && ucuncuTekrar(startFen, moves, kitap)) kitap = null;
    let ex = !KITAP && !tb && !fromPonder && startFen === START_FEN && remaining > 10_000
      ? await explorerMove(moves, myColor === 0, seededRandom(seed + moves.length * 7919), TOKEN, Math.min(1500, remaining / 30), log)
      : null;
    let bp = KITAP || fromPonder || tb || ex ? null : startFen === START_FEN ? book.pick(pos, seed) : null;
    const kitapUci = ex ?? bp?.uci;
    if (KITAP_SUZGEC > 0 && kitapUci && legalNow.includes(kitapUci)) {
      const ms = suzgecSuresi(remaining, inc);
      const t0 = Date.now();
      const iyi = await engine.search({ fen: startFen, moves, ms });
      if (!iyi.error && iyi.bestmove && iyi.bestmove !== kitapUci) {
        const son = await engine.search({ fen: startFen, moves: [...moves, kitapUci], ms });
        const kitapCp = typeof son.cp === 'number' ? -son.cp : son.cp;
        if (!son.error && kitapReddi(kitapUci, iyi.bestmove, iyi.cp, kitapCp, KITAP_SUZGEC)) {
          log(`oyun ${gameId}: kitap hamlesi ${kitapUci} elendi (${kitapCp}, motor ${iyi.bestmove} ${iyi.cp})`);
          ex = null; bp = null;
        }
      }
      searchMs += Date.now() - t0;
    }
    // Tablo "beraberlik" diyorsa hamleyi tablodan körü körüne almak yerine motor, kaybettiren hamleler dışlanarak
    // arar: rakibin hata yapma şansı en yüksek hamleyi seçer, tekrardan kaçınır, süre baskısında contempt'i kullanır.
    // (2026-12-05 id4TBrbY: +2 üstünken tablo konumuna girince listedeki ilk beraberlik hamlesi oynanıp berabere kalındı.)
    const tbDraw = !!tb && !mateNow && tb.outcome === 'beraberlik';
    // Kazançta da öyle (bkz. pickTbMove): hamleyi motor seçer, kazancı bozanlar dışlanır; ilerleme durursa tablonunki oynanır.
    const tbWin = tb?.outcome === 'kazanç' && !tb.zorla;
    const tbNot = tbDraw ? ', tablo: beraberlik' : tbWin ? ', tablo: kazanç' : '';
    const tbLosing = tbDraw || tbWin ? (tb!.losing ?? []).filter((u) => legalNow.includes(u)) : [];
    if (tbDraw) tbDrawMark = { ply: moves.length, pieces: pieceCount(fenNow) };
    else if (tb) tbDrawMark = null;
    if (tb && !tbDraw && !tbWin && legalNow.includes(tb.uci)) {
      uci = tb.uci;
      info = mateNow ? 'tek hamlede mat' : `oyun sonu tablosu: ${tb.outcome}${tb.detail ? ', ' + tb.detail : ''}`;
    } else if (ex && legalNow.includes(ex)) {
      uci = ex;
      info = 'usta oyunları';
    } else if (fromPonder && fromPonder.bestmove && !tbLosing.includes(fromPonder.bestmove)) {
      searched = fromPonder;
      uci = fromPonder.bestmove;
      info = `ponder isabeti, d${fromPonder.depth} ${fromPonder.cp}, ek ${Date.now() - turnStart}ms${tbNot}`;
    } else if (kitap || bp) { uci = kitap ?? bp!.uci; info = kitap && ikinciden ? 'kitap 2' : 'kitap'; }
    else {
      const plan = timePlan(remaining, inc, moves.length, overhead);
      // Tablo beraberlik diyorsa ve artış yoksa uzun düşünmenin getirisi yok, saati korumak önemli: bütçenin üçte biri
      if (tbDraw && inc < 1000) { plan.soft = plan.soft ? Math.max(20, Math.floor(plan.soft / 3)) : 0; plan.hard = Math.max(30, Math.floor(plan.hard / 3)); }
      const ms = plan.hard;
      const exclude = tbLosing.length && tbLosing.length < legalNow.length ? tbLosing : undefined;
      const searchStart = Date.now();
      const out = await engine.search({ fen: startFen, moves, ms, soft: plan.soft, contempt, ...(exclude ? { exclude } : {}) });
      searchMs += Date.now() - searchStart;
      if (out.error) log(`oyun ${gameId}: motor hatası: ${out.error}`);
      searched = out;
      uci = out.bestmove;
      info = `d${out.depth} ${out.cp} ${plan.soft ? `${plan.soft}/` : ''}${ms}ms${tbNot}`;
      if ((tbDraw || tbWin) && (!uci || tbLosing.includes(uci))) { uci = tb!.uci; searched = null; info = `oyun sonu tablosu: ${tb!.outcome}${tb!.detail ? ', ' + tb!.detail : ''}`; }
    }
    lastEval = searched ? { cp: searched.cp, depth: searched.depth } : { source: mateNow && uci === mateNow ? 'a mate in one' : tb && uci === tb.uci ? 'the endgame tablebase' : ex && uci === ex ? 'the masters opening explorer' : kitap && uci === kitap ? 'kitap' : 'my opening book' };
    if (!uci) return;
    evalHist.push(searched && !searched.error && !tbWin ? searched.cp : null); // tablo kazanç diyorsa beraberlik teklif edilmesin
    // Erken beraberlik teklifi (bkz. earlyDrawOk): hamleyle birlikte gönderilir, oyun başına en çok 2 kez
    const fullMove = Number(pos.toFen().split(' ')[5]) || Math.floor(moves.length / 2) + 1;
    const offerEarly = EARLY_DRAW && drawOffers < EARLY_DRAW_RULE.maxOffers && moves.length - lastOfferPly >= EARLY_DRAW_RULE.offerGapPlies
      && earlyDrawOk(ratingDiff, fullMove, evalHist);
    // Saat beraberliği teklifi (bkz. clockDrawOk): oyun başına en çok 3 kez, 6 yarım hamle arayla
    const tbDrawNow = tbDraw || tbDrawStill(tbDrawMark, fenNow, moves.length);
    const offerClock = !offerEarly && CLOCK_DRAW && clockOffers < CLOCK_DRAW_RULE.maxOffers && moves.length - lastClockOfferPly >= CLOCK_DRAW_RULE.offerGapPlies
      && clockDrawOk({ tbDraw: tbDrawNow, myMs: remaining, oppMs: oppRemaining, incMs: inc, pieces: pieceCount(fenNow), recentCp: evalHist });
    const offerDraw = offerEarly || offerClock;
    // Göndermeden önce yasallık denetimi; Lichess reddederse o hamle hariç tutularak hemen yeniden denenir
    const legal = pos.legalMoves().map((m) => moveToUci(m));
    const rejected: string[] = [];
    for (let attempt = 0; attempt < 3 && uci; attempt++) {
      if (!legal.includes(uci)) { log(`oyun ${gameId}: motor yasadışı hamle önerdi (${uci}); yasal bir hamle seçiliyor`); uci = legal.find((u) => !rejected.includes(u)) ?? null; if (!uci) break; }
      const r = await api('POST', `/api/bot/game/${gameId}/move/${uci}${offerDraw ? '?offeringDraw=true' : ''}`);
      if (r.ok) {
        if (offerEarly) { drawOffers++; lastOfferPly = moves.length; info += `, beraberlik teklif edildi (rakip ${-ratingDiff} puan güçlü)`; }
        if (offerClock) { clockOffers++; lastClockOfferPly = moves.length; info += `, beraberlik teklif edildi (${tbDrawNow ? 'tablo: beraberlik' : 'kazanılamayan oyun sonu'}, rakibin saati ${(oppRemaining / 1000).toFixed(1)} sn)`; }
        log(`oyun ${gameId}: ${uci} (${info}, saat ${(remaining / 1000).toFixed(1)} sn, kayıp ≈${overhead} ms)`);
        prevRemaining = remaining; prevInc = inc; prevSearch = searchMs; prevPly = moves.length;
        startPonder(moves, uci, searched);
        return;
      }
      const why = (await r.text().catch(() => '')).slice(0, 200);
      log(`oyun ${gameId}: hamle ${uci} reddedildi (HTTP ${r.status}) ${why} | hamle sayısı ${moves.length} | ${pos.toFen()}`);
      if (/not your turn|game.*(over|finished)/i.test(why)) break;
      rejected.push(uci);
      const alt = await engine.search({ fen: startFen, moves, ms: Math.min(500, Math.max(50, remaining / 100)), exclude: rejected });
      uci = alt.bestmove;
    }
    lastPlayedFor = -1;
  };

  // Bekçi: rakip sırasında oyun ilerlemiyorsa iptal / zafer isteği / akışı yenileme / oyunu bırakma
  const giveUp = new AbortController(); // oyun bırakılınca akışı kapatır
  let wdBusy = false;
  const again = (k: string, everyMs: number) => {
    const now = Date.now(), t = tried.get(k);
    if (t != null && now - t < everyMs) return false;
    tried.set(k, now); return true;
  };
  const post = async (what: string, p: string) => {
    try {
      const r = await api('POST', p);
      if (!r.ok) log(`oyun ${gameId}: ${what} kabul edilmedi (HTTP ${r.status}) ${(await r.text().catch(() => '')).slice(0, 120)}`);
      return r.ok;
    } catch (e) { log(`oyun ${gameId}: ${what} gönderilemedi: ${(e as Error).message}`); return false; }
  };
  const watchdog = setInterval(() => {
    if (wdBusy || finished || giveUp.signal.aborted) return;
    wdBusy = true;
    void (async () => {
      const now = Date.now();
      const firstMoveMs = oppIsBot ? FIRST_MOVE_MS : FIRST_MOVE_MS * 2;
      const act = stallAction({ now, oppToMove, plies: Math.max(0, lastPlies), lastChangeAt, oppClockMs, firstMoveMs, claimAt });
      const waitedS = Math.round((now - lastChangeAt) / 1000);
      if (act === 'abort' && again('abort', 30_000)) {
        log(`oyun ${gameId}: rakip ${waitedS} sn'dir ilk hamlesini yapmadı → oyun iptal ediliyor`);
        await post('iptal isteği', `/api/bot/game/${gameId}/abort`);
      } else if (act === 'claim' && again('claim', 30_000)) {
        log(`oyun ${gameId}: rakip oyunu terk etti → zafer isteniyor`);
        if (!(await post('zafer isteği', `/api/bot/game/${gameId}/claim-victory`))) await post('beraberlik isteği', `/api/bot/game/${gameId}/claim-draw`);
      } else if (act === 'refresh' && again('refresh', 60_000)) {
        log(`oyun ${gameId}: rakibin süresi ${waitedS} sn'dir bitmiş olmalı ama haber yok → zafer isteniyor, akış yenileniyor`);
        await post('zafer isteği', `/api/bot/game/${gameId}/claim-victory`);
        streamCtrl?.abort();
      } else if (act === 'giveup') {
        log(`oyun ${gameId}: ${fmtDur(now - lastChangeAt)}dir ilerlemiyor, iptal / zafer isteği sonuç vermedi → oyun bırakılıyor, yer boşaltıldı`);
        abandoned.set(gameId, now);
        giveUp.abort();
      }
    })().catch((e) => log(`oyun ${gameId}: bekçi hatası: ${(e as Error).message}`)).finally(() => { wdBusy = false; });
  }, WATCHDOG_TICK_MS);

  // Akış koparsa (ağ kesintisi, sessizce ölen bağlantı) oyun bitene kadar yeniden bağlanılır; yer bu sırada dolu kalır.
  let failures = 0;
  try {
    while (!finished && !giveUp.signal.aborted) {
      const ctrl = new AbortController();
      streamCtrl = ctrl;
      const onGiveUp = () => ctrl.abort();
      giveUp.signal.addEventListener('abort', onGiveUp, { once: true });
      let gotData = false;
      try {
        await stream(`/api/bot/game/stream/${gameId}`, async (o) => {
          gotData = true;
          if (o.type === 'gameFull') {
            myColor = o.white?.id === botId ? 0 : 1;
            const opp = myColor === 0 ? o.black : o.white;
            oppIsBot = !opp || opp.title === 'BOT' || !!opp.aiLevel;
            if (opp?.title === 'BOT') noteVsBotGame(gameId);
            startFen = !o.initialFen || o.initialFen === 'startpos' ? START_FEN : o.initialFen;
            names = { white: o.white?.name ?? o.white?.id ?? '?', black: o.black?.name ?? o.black?.id ?? '?' };
        const mine = Number((myColor === 0 ? o.white : o.black)?.rating), theirs = Number(opp?.rating);
        ratingDiff = Number.isFinite(mine) && Number.isFinite(theirs) && mine > 0 && theirs > 0 ? mine - theirs : 0;
        kitap2 = !!KITAP2 && ikinciKitapMi(gameId, theirs, KITAP2_ALT, KITAP2_ORAN);
            if (!greeted) {
              greeted = true;
              await api('POST', `/api/bot/game/${gameId}/chat`, { room: 'player', text: greetingText() });
            }
            await onState(o.state ?? {});
          } else if (o.type === 'gameState') {
            await onState(o);
          } else if (o.type === 'opponentGone') {
            // Lichess: rakip oyundan ayrıldı; claimWinInSeconds sonra zafer istenebilir (gone:false → geri döndü)
            if (o.gone && typeof o.claimWinInSeconds === 'number') {
              if (claimAt == null) log(`oyun ${gameId}: rakip oyundan ayrıldı; ${o.claimWinInSeconds} sn sonra zafer istenecek`);
              claimAt = Date.now() + o.claimWinInSeconds * 1000;
            } else if (!o.gone && claimAt != null) {
              claimAt = null;
              log(`oyun ${gameId}: rakip oyuna geri döndü`);
            }
          } else if (o.type === 'chatLine' && typeof o.text === 'string' && String(o.username ?? '').toLowerCase() !== botId) {
            const reply = chatReply(o.text, { engine: engineName(), version: VERSION, evalCp: lastEval.cp, depth: lastEval.depth, source: lastEval.source });
            const now = Date.now();
            // Kibar sınır: oyun başına en çok 20 cevap, iki cevap arası en az 3 sn
            if (reply && chatReplies < 20 && now - lastChatAt > 3000) {
              chatReplies++; lastChatAt = now;
              const room = o.room === 'spectator' ? 'spectator' : 'player';
              void api('POST', `/api/bot/game/${gameId}/chat`, { room, text: reply.slice(0, 140) });
              log(`oyun ${gameId}: sohbet komutu (${o.username}: ${String(o.text).slice(0, 30)}) cevaplandı`);
            }
          }
        }, { idleMs: GAME_IDLE_MS, signal: ctrl.signal });
        if (!finished) log(`oyun ${gameId} akışı kapandı ama oyun bitmedi; yeniden bağlanılıyor`);
      } catch (e) {
        if (!giveUp.signal.aborted && !finished) log(`oyun ${gameId} akışı kesildi: ${ctrl.signal.aborted ? 'bekçi yeniledi' : (e as Error).message}; yeniden bağlanılıyor`);
      } finally {
        giveUp.signal.removeEventListener('abort', onGiveUp);
      }
      if (finished || giveUp.signal.aborted) break;
      failures = gotData ? 0 : failures + 1;
      if (failures >= 6) {
        log(`oyun ${gameId}: akışa üst üste ${failures} kez bağlanılamadı → oyun bırakılıyor, yer boşaltıldı`);
        abandoned.set(gameId, Date.now());
        break;
      }
      await sleep(Math.min(30_000, 1000 * 2 ** failures));
    }
  } finally {
    clearInterval(watchdog);
    stopPonder();
    engine.close();
    active.delete(gameId);
  }
}

// ------------------------------------------------------------------ Meydan okumalar
// Kabul edilmiş ama gameStart'ı henüz gelmemiş davetler: yer ayrılmış sayılır (yoksa bu arada ikinci bir oyun başlar).
const acceptedAt = new Map<string, number>();
const ACCEPT_HOLD_MS = 20_000;
/** Dolu yer sayısı: süren oyunlar + kabul edilip başlamayı bekleyen davetler. */
function slotsUsed(now = Date.now()): number {
  for (const [id, at] of acceptedAt) if (now - at > ACCEPT_HOLD_MS) acceptedAt.delete(id);
  return active.size + acceptedAt.size;
}
/** Gönderdiğimiz daveti Lichess'te de geri çek (yalnız unutmak yetmez: karşı bot sonradan kabul edip ikinci oyunu başlatır). */
function cancelPending(why: string): void {
  if (!pending) return;
  const p = pending; pending = null;
  if (p.id) void api('POST', `/api/challenge/${encodeURIComponent(p.id)}/cancel`, undefined, { essential: false }).catch(() => {});
  log(`${p.target} daveti geri çekildi (${why})`);
}
// BOT_UNTIL (ör. 2026-12-18T15:10:00+03:00): bu saatten sonra yeni oyun yok; süren oyun bitince bot kapanır.
const UNTIL_MS = process.env.BOT_UNTIL ? Date.parse(process.env.BOT_UNTIL) : NaN;
const pastUntil = (now = Date.now()): boolean => Number.isFinite(UNTIL_MS) && now >= UNTIL_MS;
// ------------------------------------------------------------------ Günlük bot-bot oyun sınırı
// Son 24 saatte bota karşı en çok BOT_DAILY_BOT_GAMES oyun (varsayılan 100; 0 kapatır). Dolunca botlardan gelen davetler
// "later" ile reddedilir, kendi davetlerimiz durur; ilk oyunun üstünden 24 saat geçince yer açılır. İnsanlara sınır yok.
// (Yağız, 18 Ara: Goldfish-Engine gibi; Lichess de onu "100 games against other bots today, please wait until …" diye kesiyordu.)
// Sayaç dosyada tutulur (bot yeniden açılınca sıfırlanmasın).
export const DAILY_BOT_GAMES = Number(process.env.BOT_DAILY_BOT_GAMES ?? 100);
const VSBOT_FILE = process.env.BOT_VSBOT_FILE ?? path.join(HERE, 'bot-botlara-karsi.json');
const DAY_MS = 86_400_000;
/** Sınır doluysa yerin açılacağı an (ms), değilse null. starts: bota karşı oyunların başlangıç anları. */
export function vsBotWaitUntil(starts: number[], now: number, limit = DAILY_BOT_GAMES): number | null {
  if (!(limit > 0)) return null;
  const recent = starts.filter((t) => now - t < DAY_MS).sort((a, b) => a - b);
  return recent.length < limit ? null : recent[recent.length - limit] + DAY_MS;
}
let vsBotGames: { id: string; at: number }[] = (() => {
  try {
    const j = JSON.parse(readFileSync(VSBOT_FILE, 'utf8'));
    return Array.isArray(j) ? j.filter((g) => g && typeof g.id === 'string' && Number.isFinite(g.at)) : [];
  } catch { return []; }
})();
const vsBotWait = (now = Date.now()): number | null => vsBotWaitUntil(vsBotGames.map((g) => g.at), now);
function noteVsBotGame(id: string): void {
  if (vsBotGames.some((g) => g.id === id)) return; // akış yeniden bağlanınca gameFull yine gelir
  const now = Date.now();
  vsBotGames = [...vsBotGames.filter((g) => now - g.at < DAY_MS), { id, at: now }];
  try { writeFileSync(VSBOT_FILE, JSON.stringify(vsBotGames)); } catch { /* yok say */ }
  const until = vsBotWait(now);
  if (until) log(`günlük bot oyunu sınırı doldu (son 24 saatte ${DAILY_BOT_GAMES} oyun): botlardan gelen davetler ${new Date(until).toLocaleString('tr-TR')} saatine kadar reddedilecek, kendi davetlerimiz duruyor`);
}
const fmtUntil = (t: number) => new Date(t).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });

function declineReason(c: Record<string, any>): string | null {
  if (pastUntil()) return 'later';
  if (c.challenger?.title === 'BOT' && vsBotWait()) return 'later';
  if (c.variant?.key !== 'standard') return 'standard';
  if (!SPEEDS.has(c.speed)) return c.speed === 'correspondence' ? 'timeControl' : 'tooFast';
  if (c.speed === 'bullet' && MIN_BULLET_INC > 0 && (Number(c.timeControl?.increment) || 0) < MIN_BULLET_INC) return 'timeControl';
  if (slotsUsed() >= MAX_GAMES) return 'later';
  return null;
}

async function onEvent(e: Record<string, any>): Promise<void> {
  if (e.type === 'challenge') {
    const c = e.challenge;
    if (c.challenger?.id === botId) return; // kendi gönderdiğimiz
    const reason = declineReason(c);
    if (reason) {
      const until = reason === 'later' && c.challenger?.title === 'BOT' ? vsBotWait() : null;
      log(`meydan okuma ${c.id} (${c.challenger?.name}, ${c.speed}) reddedildi: ${reason}${until ? ` (günlük ${DAILY_BOT_GAMES} bot oyunu doldu, ${fmtUntil(until)}'e kadar)` : ''}`);
      await api('POST', `/api/challenge/${c.id}/decline`, { reason });
    } else {
      // Gelen davet önceliklidir: bekleyen kendi davetimiz varsa geri çekilir (iki oyun aynı anda başlamasın)
      if (pending && slotsUsed() + 1 >= MAX_GAMES) cancelPending('gelen davet kabul edildi');
      acceptedAt.set(c.id, Date.now());
      log(`meydan okuma ${c.id} (${c.challenger?.name}, ${c.speed}, ${c.rated ? 'puanlı' : 'puansız'}) kabul edildi`);
      const r = await api('POST', `/api/challenge/${c.id}/accept`);
      if (!r.ok) acceptedAt.delete(c.id);
    }
  } else if (e.type === 'challengeDeclined' || e.type === 'challengeCanceled') {
    const c = e.challenge;
    if (pending && (c?.id === pending.id || c?.destUser?.id === pending.target)) {
      declinedAt.set(pending.target, Date.now());
      log(`${pending.target} daveti ${e.type === 'challengeDeclined' ? 'reddetti' : 'iptal edildi'}`);
      pending = null;
    }
  } else if (e.type === 'gameStart') {
    const id = e.game?.gameId ?? e.game?.id;
    // Lichess'te davetin kimliği oyunun kimliği olur
    if (pending && (!id || id === pending.id || e.game?.opponent?.id === pending.target)) pending = null;
    if (id) acceptedAt.delete(id);
    if (id && abandoned.has(id)) {
      // Bırakılmış (takılan) oyun: olay akışı her yeniden bağlandığında tekrar gelir; yeniden açılırsa yer yine dolar
      if (Date.now() - abandoned.get(id)! > 60_000) { log(`oyun ${id} daha önce takıldığı için bırakılmıştı; yeniden açılmıyor`); abandoned.set(id, Date.now()); }
    } else if (id && !active.has(id)) {
      if (active.size >= MAX_GAMES) log(`uyarı: zaten ${active.size} oyun sürerken ${id} başladı (eşzamanlı oyun sınırı ${MAX_GAMES})`);
      log(`oyun başladı: ${id}`); void playGame(id);
    }
  }
}

// ------------------------------------------------------------------ Otomatik eşleşme (--auto)
// Boş yer varken (aktif oyun < BOT_MAX_GAMES) çevrimiçi botlar arasından puanı yakın olanı seçip puanlı blitz teklif eder. Kibar sınırlar:
// en sık dakikada 1 teklif, reddeden bot 6 saat boyunca tekrar davet edilmez; davet kotası dolarsa Lichess'in bildirdiği süre beklenir.
const AUTO = flag('auto');
const AUTO_MIN = Number(process.env.BOT_AUTO_MINUTES ?? 3);
const AUTO_INC = Number(process.env.BOT_AUTO_INC ?? 2);
// Davet süreleri sırayla döner (farklı sürelerde performans verisi birikir, 3+2'yi reddeden botlar başka süreyi kabul edebilir).
// BOT_AUTO_TCS="3+2,5+3" gibi verilir; BOT_AUTO_MINUTES/BOT_AUTO_INC verilmişse yalnız o süre kullanılır. Varsayılan: yarısı 3+2.
export function parseTcs(spec: string): { min: number; inc: number }[] {
  return spec.split(',').map((x) => x.trim().match(/^(\d+(?:\.\d+)?)\+(\d+)$/)).filter((m): m is RegExpMatchArray => !!m)
    .map((m) => ({ min: Number(m[1]), inc: Number(m[2]) })).filter((t) => t.min > 0 && t.min * 60 + t.inc * 40 >= 60);
}
const AUTO_TCS = (() => {
  if (process.env.BOT_AUTO_MINUTES || process.env.BOT_AUTO_INC) return [{ min: AUTO_MIN, inc: AUTO_INC }];
  const l = parseTcs(process.env.BOT_AUTO_TCS ?? '3+2,5+3,3+2,2+1');
  return l.length ? l : [{ min: AUTO_MIN, inc: AUTO_INC }];
})();
let autoTcIdx = 0;
const tcText = (t: { min: number; inc: number }) => `${t.min}+${t.inc}`;
const AUTO_GAP_MS = Number(process.env.BOT_AUTO_GAP_MS ?? 60_000);
// Gönderilen davete bu süre içinde cevap gelmezse davet Lichess'te geri çekilir
const PENDING_MS = Number(process.env.BOT_PENDING_MS ?? 30_000);
let myRating = 1500;
let ratingWindow = 350;
let pending: { id: string; target: string; at: number } | null = null;
let lastChallengeAt = 0;
const declinedAt = new Map<string, number>();
// Reddeden/cevap vermeyen bot bu süre boyunca tekrar davet edilmez (davet kotası boşa harcanmasın).
const DECLINE_MEMORY_MS = Number(process.env.BOT_DECLINE_MEMORY_MS ?? 6 * 3_600_000);
// Davet kotası (lila Limiters.scala "challenge.create.user"): bota davet 1 birim; dakikada 25, günde 200 birim.
// Ayrıca bot-bot oyunu günde en çok 100 (BotLimit.scala, gelen davetler de sayılır; dolunca 429 + bekleme süresi).
// Kotaya dayanmamak için son 24 saatte ve son 1 saatte gönderilen davetler sayılır; sayaç dosyada tutulur,
// bot yeniden başlatılınca sıfırlanmaz.
const AUTO_DAILY_MAX = Number(process.env.BOT_AUTO_DAILY_MAX ?? 180);
const AUTO_HOURLY_MAX = Number(process.env.BOT_AUTO_HOURLY_MAX ?? 30);
const INVITES_FILE = process.env.BOT_INVITES_FILE ?? LOG_FILE.replace(/(oyunlar)?\.jsonl$/, (m) => (m.startsWith('oyunlar') ? 'davetler.json' : '-davetler.json'));
let sentInvites: number[] = (() => {
  try { const a = JSON.parse(readFileSync(INVITES_FILE, 'utf8')); return Array.isArray(a) ? a.filter((x) => typeof x === 'number') : []; } catch { return []; }
})();
let capLoggedAt = 0;
/** Son 24 saat / 1 saatteki davet sayısına göre şimdi davet gönderilebilir mi? (dışa açık: testler için) */
export function inviteBudget(times: number[], now: number, daily = AUTO_DAILY_MAX, hourly = AUTO_HOURLY_MAX): { ok: boolean; waitMs: number; day: number; hour: number } {
  const day = times.filter((t) => now - t < 86_400_000);
  const hour = day.filter((t) => now - t < 3_600_000);
  if (day.length >= daily) return { ok: false, waitMs: Math.min(...day) + 86_400_000 - now, day: day.length, hour: hour.length };
  if (hour.length >= hourly) return { ok: false, waitMs: Math.min(...hour) + 3_600_000 - now, day: day.length, hour: hour.length };
  return { ok: true, waitMs: 0, day: day.length, hour: hour.length };
}
function recordInvite(now: number): void {
  sentInvites = [...sentInvites.filter((t) => now - t < 86_400_000), now];
  try { writeFileSync(INVITES_FILE, JSON.stringify(sentInvites)); } catch { /* yazılamazsa bellekte kalır */ }
}

let autoBusy = false;
let onlineCache: { at: number; bots: { id: string; username: string; rating: number }[] } | null = null;
// Liste puana göre sıralı değil: ilk 100 botta 2860 ± 350 aralığında 11 bot varken ilk 500'de ~130 vardı (27 Ara).
const ONLINE_NB = Number(process.env.BOT_ONLINE_NB ?? 500);
const ONLINE_CACHE_MS = Number(process.env.BOT_ONLINE_CACHE_MS ?? 10 * 60_000);

async function autoTick(): Promise<void> {
  if (autoBusy) return; // önceki tur hâlâ sürüyorsa üst üste binme
  autoBusy = true;
  try { await autoTickInner(); } finally { autoBusy = false; }
}

async function autoTickInner(): Promise<void> {
  const now = Date.now();
  if (pastUntil(now)) { if (pending) cancelPending('bitiş saati geldi'); return; }
  if (now < autoPausedUntil || now < pausedUntil) return;
  const vsBotUntil = vsBotWait(now);
  if (vsBotUntil) {
    if (pending) cancelPending('günlük bot oyunu sınırı doldu');
    if (now - capLoggedAt > 30 * 60_000) { capLoggedAt = now; log(`günlük bot oyunu sınırı dolu (${DAILY_BOT_GAMES}/24 sa): yeni davet ${fmtUntil(vsBotUntil)}'den sonra`); }
    return;
  }
  if (slotsUsed(now) >= MAX_GAMES) { if (pending) cancelPending('yer doldu'); return; }
  if (pending && now - pending.at < PENDING_MS) return;
  if (pending) { declinedAt.set(pending.target, now); cancelPending(`${Math.round(PENDING_MS / 1000)} sn cevap gelmedi`); } // cevapsız kaldı
  if (now - lastChallengeAt < AUTO_GAP_MS) return;
  const budget = inviteBudget(sentInvites, now);
  if (!budget.ok) {
    if (now - capLoggedAt > 30 * 60_000) {
      capLoggedAt = now;
      log(`davet sınırı: son 24 saatte ${budget.day}/${AUTO_DAILY_MAX}, son 1 saatte ${budget.hour}/${AUTO_HOURLY_MAX} davet; yeni davet ${fmtDur(budget.waitMs)} sonra. Gelen davetler kabul ediliyor.`);
    }
    return;
  }
  lastChallengeAt = now;
  // Çevrimiçi bot listesi 10 dakikada bir alınır (her davette değil)
  if (!onlineCache || now - onlineCache.at > ONLINE_CACHE_MS) {
    const bots: { id: string; username: string; rating: number }[] = [];
    try {
      await stream(`/api/bot/online?nb=${ONLINE_NB}`, (u) => {
        const r = u.perfs?.blitz?.rating;
        if (typeof r === 'number' && u.id !== botId) bots.push({ id: u.id, username: u.username ?? u.id, rating: r });
      }, { essential: false });
    } catch (e) { log('çevrimiçi botlar alınamadı: ' + (e as Error).message); return; }
    onlineCache = { at: now, bots };
  }
  const fresh = onlineCache.bots.filter((b) => now - (declinedAt.get(b.id) ?? 0) > DECLINE_MEMORY_MS);
  let pool = fresh.filter((b) => Math.abs(b.rating - myRating) <= ratingWindow);
  if (!pool.length) pool = fresh.filter((b) => Math.abs(b.rating - myRating) <= ratingWindow * 2);
  if (!pool.length) { log('uygun çevrimiçi bot yok; daha sonra yeniden denenecek'); onlineCache = null; return; }
  const t = pool[Math.floor(Math.random() * pool.length)];
  const tc = AUTO_TCS[autoTcIdx++ % AUTO_TCS.length];
  const r = await api('POST', `/api/challenge/${encodeURIComponent(t.id)}`, {
    rated: 'true', 'clock.limit': String(Math.round(tc.min * 60)), 'clock.increment': String(tc.inc), variant: 'standard', color: 'random',
  }, { essential: false });
  if (r.status === 429) return; // duraklama api() içinde ayarlandı
  if (!r.ok) { declinedAt.set(t.id, now); const why = (await r.text().catch(() => '')).replace(/\s+/g, ' ').slice(0, 160); log(`${t.username} davet edilemedi (HTTP ${r.status})${why ? ': ' + why : ''}`); return; }
  autoStreak429 = 0;
  const j = (await r.json().catch(() => ({}))) as { id?: string; challenge?: { id?: string } };
  pending = { id: j.id ?? j.challenge?.id ?? '', target: t.id, at: now };
  recordInvite(now);
  log(`${t.username} (${t.rating}) puanlı ${tcText(tc)} oyuna davet edildi`);
}

// ------------------------------------------------------------------ Lichess ile giriş (OAuth PKCE)
const b64url = (b: Buffer) => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** Tarayıcıda Lichess onay sayfasını açar; onay gelince jetonu dosyaya yazar. Jeton ekrana yazdırılmaz. */
async function login(): Promise<string> {
  const verifier = b64url(randomBytes(32));
  const challenge = b64url(createHash('sha256').update(verifier).digest());
  const state = b64url(randomBytes(16));
  return await new Promise<string>((resolve, reject) => {
    const extra: http.Server[] = [];
    const server = http.createServer(async (req, res) => {
      const u = new URL(req.url ?? '/', 'http://localhost');
      if (u.pathname !== '/callback') { res.writeHead(404).end(); return; }
      const fail = (msg: string) => { res.writeHead(400, { 'content-type': 'text/plain; charset=utf-8' }).end(msg); server.close(); reject(new Error(msg)); };
      if (u.searchParams.get('state') !== state) return fail('Güvenlik denetimi başarısız (state uyuşmuyor).');
      const code = u.searchParams.get('code');
      if (!code) return fail('Lichess onayı verilmedi: ' + (u.searchParams.get('error') ?? 'bilinmiyor'));
      try {
        const r = await fetch(BASE + '/api/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ grant_type: 'authorization_code', code, code_verifier: verifier, redirect_uri: redirect, client_id: 'vezir-bot' }).toString(),
        });
        const j = (await r.json()) as { access_token?: string };
        if (!r.ok || !j.access_token) return fail(`Jeton alınamadı (HTTP ${r.status}).`);
        writeFileSync(TOKEN_FILE, j.access_token + '\n', { mode: 0o600 });
        try { chmodSync(TOKEN_FILE, 0o600); } catch { /* Windows */ }
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end('<h2>Vezir botu Lichess\'e bağlandı.</h2><p>Bu sekmeyi kapatıp terminale dönebilirsin.</p>');
        server.close(); extra.forEach((x) => x.close());
        resolve(j.access_token);
      } catch (e) { fail('Jeton isteği başarısız: ' + (e as Error).message); }
    });
    let redirect = '';
    server.listen(0, '127.0.0.1', () => {
      const port = (server.address() as { port: number }).port;
      redirect = `http://localhost:${port}/callback`;
      // Tarayıcı "localhost"u IPv6 (::1) ile de deneyebilir: aynı portu yalnız yerel IPv6'da da dinle (ağa açılmaz)
      const v6 = http.createServer((q, r) => server.emit('request', q, r));
      v6.on('error', () => { /* IPv6 kapalı olabilir */ });
      v6.listen(port, '::1');
      extra.push(v6);
      const url = `${BASE}/oauth?` + new URLSearchParams({
        response_type: 'code', client_id: 'vezir-bot', redirect_uri: redirect, scope: 'bot:play',
        code_challenge_method: 'S256', code_challenge: challenge, state,
      }).toString();
      console.log('\nLichess onay sayfası açılıyor. Açılmazsa bu adresi tarayıcına yapıştır:');
      console.log('GIRIS_URL ' + url + '\n');
      console.log('Sayfada bot hesabınla (ör. VezirBOT) giriş yapıp "Yetkilendir / Authorize" düğmesine bas.');
      if (!process.env.CV_BOT_NO_OPEN) {
        const opener = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'explorer' : 'xdg-open';
        try { spawn(opener, [url], { stdio: 'ignore', detached: true }).unref(); } catch { /* elle açılır */ }
      }
    });
    setTimeout(() => { server.close(); reject(new Error('5 dakika içinde onay gelmedi.')); }, 5 * 60_000).unref();
  });
}

async function confirm(question: string, expected: string): Promise<boolean> {
  if (!process.stdin.isTTY) return false;
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const a = (await rl.question(question)).trim();
  rl.close();
  return a.toLocaleUpperCase('tr') === expected;
}

// ------------------------------------------------------------------ Tek örnek kilidi
// 2026-12-11: 4 ve 11 iş parçacıklı iki bot aynı anda aynı hesapla açıldı; ikisi de davet kabul edip aynı oyunlara
// hamle göndermeye çalıştı. Kilit, hesap kimliğine göre bilgisayarın geçici klasöründe tutulur (aynı ya da farklı
// klasörden açılan ikinci bot yakalanır). İçinde süreç numarası (pid) var ve bot çalıştıkça 30 sn'de bir tazelenir;
// süreç yoksa ya da dosya 2 dk'dır tazelenmediyse (çökme, elektrik kesintisi) kilit bayat sayılıp devralınır.
// Başka bilgisayardaki botu bu kilit göremez. Atlamak için: BOT_NO_LOCK=1.
const LOCK_FRESH_MS = 2 * 60_000;
export function lockPath(accountId: string, dir = process.env.BOT_LOCK_DIR || os.tmpdir()): string {
  return path.join(dir, `vezir-bot-${accountId.toLowerCase().replace(/[^a-z0-9_-]/g, '_')}.kilit`);
}
function pidAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try { process.kill(pid, 0); return true; } catch (e) { return (e as NodeJS.ErrnoException).code === 'EPERM'; }
}
/** Kilidi alır; başka bir bot bu hesapla çalışıyorsa onun bilgisini döndürür (kilit alınmaz). */
export function acquireLock(file: string, now = Date.now()): { ok: true } | { ok: false; pid: number; since: string; folder: string } {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const fd = openSync(file, 'wx');
      writeFileSync(fd, JSON.stringify({ pid: process.pid, since: new Date(now).toISOString(), folder: HERE }));
      closeSync(fd);
      return { ok: true };
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'EEXIST') return { ok: true }; // kilit yazılamıyorsa botu engelleme
      let info: { pid?: number; since?: string; folder?: string } = {};
      try { info = JSON.parse(readFileSync(file, 'utf8')); } catch { /* yarım yazılmış: bayat say */ }
      let fresh = false;
      try { fresh = now - statSync(file).mtimeMs < LOCK_FRESH_MS; } catch { /* yok */ }
      if (info.pid && info.pid !== process.pid && pidAlive(info.pid) && fresh) return { ok: false, pid: info.pid, since: info.since ?? '?', folder: info.folder ?? '?' };
      try { unlinkSync(file); } catch { /* başkası sildi */ }
    }
  }
  return { ok: true };
}
function holdLock(file: string): void {
  const touch = setInterval(() => { try { const t = new Date(); utimesSync(file, t, t); } catch { /* yok say */ } }, 30_000);
  touch.unref();
  const release = () => {
    try { const j = JSON.parse(readFileSync(file, 'utf8')); if (j.pid === process.pid) unlinkSync(file); } catch { /* yok */ }
  };
  process.on('exit', release);
  for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK'] as const) {
    try { process.on(sig, () => { release(); process.exit(130); }); } catch { /* bu sistemde yok */ }
  }
}

// ------------------------------------------------------------------ Ana akış
async function main(): Promise<void> {
  if (flag('profil')) {
    console.log('Lichess profiline (Ayarlar > Profil > Biyografi) yapıştırılacak metin:\n\n' + profileText() +
      (CONTACT ? '' : '\n\n(İletişim adı ayarlı değil: BOT_CONTACT=kullanici_adi ile verilirse metne eklenir.)'));
    return;
  }
  if (flag('login') || (!TOKEN && flag('setup'))) {
    TOKEN = await login();
    console.log('✔ Lichess bağlantısı tamam; jeton bu klasörde .lichess-token dosyasına (yalnız senin okuyabileceğin biçimde) kaydedildi.');
  }
  if (!TOKEN) {
    console.error('Lichess bağlantısı yok. "node lichess-bot.mjs --setup" ile tarayıcıdan bağlan ya da LICHESS_TOKEN ortam değişkenini ayarla.');
    process.exit(2);
  }
  if (flag('upgrade')) {
    if (!flag('yes')) {
      console.error('UYARI: Hesabı BOT hesabına yükseltmek GERİ ALINAMAZ ve hesap daha önce hiç oyun oynamamış olmalı.\nEminsen komutu --upgrade --yes ile yeniden çalıştır.');
      process.exit(2);
    }
    const r = await api('POST', '/api/bot/account/upgrade');
    console.log(r.ok ? '✔ Hesap BOT hesabına yükseltildi.' : `Yükseltme başarısız: HTTP ${r.status} ${(await r.text()).slice(0, 200)}`);
    return;
  }

  const me = await api('GET', '/api/account');
  if (!me.ok) { console.error(`Hesap okunamadı (HTTP ${me.status}). Jeton geçerli mi?`); process.exit(1); }
  const acc = (await me.json()) as { id: string; username: string; title?: string; perfs?: { blitz?: { rating?: number; games?: number; prov?: boolean } } };
  botId = acc.id;
  if (process.env.BOT_NO_LOCK !== '1' && !flag('upgrade')) {
    const file = lockPath(acc.id);
    const got = acquireLock(file);
    if (!got.ok) {
      log(`DURDU: ${acc.username} hesabıyla başka bir bot zaten çalışıyor (süreç ${got.pid}, ${got.since} tarihinden beri, klasör ${got.folder}). ` +
        'Aynı hesapla iki bot aynı oyunlara hamle gönderir; önce diğer bot penceresini kapat.');
      process.exit(3);
    }
    holdLock(file);
  }
  const bl = acc.perfs?.blitz;
  // Lichess'in güncel tahmini kullanılır; puan geçiciyken (az oyun) eşleşme aralığı genişletilir
  const provisional = !!bl?.prov || (bl?.games ?? 0) < 20;
  // Geçici puan (yeni hesapta Lichess varsayılanı) gerçek gücü yansıtmaz: o zaman ulaşılabilir bir hedefle başla
  myRating = provisional ? Number(process.env.BOT_START_RATING ?? 2200) : (bl?.rating ?? 1500);
  ratingWindow = provisional ? 400 : Number(process.env.BOT_RATING_WINDOW ?? 350);
  log(`blitz puanı: ${bl?.rating ?? '-'} (oyun ${bl?.games ?? 0}${bl?.prov ? ', geçici' : ''}) → eşleşme aralığı ±${ratingWindow}`);
  if (acc.title !== 'BOT') {
    if (flag('setup')) {
      console.log(`\n"${acc.username}" henüz BOT hesabı değil. BOT'a yükseltme GERİ ALINAMAZ: hesap bundan sonra yalnızca bu programla oynar,`);
      console.log('web sitesinden oynanamaz. Hesapta daha önce hiç oyun oynanmamış olmalı.');
      if (await confirm(`"${acc.username}" hesabını BOT'a yükseltmek için EVET yaz: `, 'EVET')) {
        const r = await api('POST', '/api/bot/account/upgrade');
        if (!r.ok) { console.error(`Yükseltme başarısız: HTTP ${r.status} ${(await r.text()).slice(0, 200)}`); process.exit(1); }
        console.log('✔ Hesap BOT hesabına yükseltildi.');
      } else { console.log('Yükseltme yapılmadı; çıkılıyor.'); process.exit(1); }
    } else {
      console.error(`"${acc.username}" henüz BOT hesabı değil. "node lichess-bot.mjs --setup" ile yükselt (geri alınamaz; hesapta hiç oyun olmamalı).`);
      process.exit(1);
    }
  }
  // Son oyunların kaydı (kimle, hangi tempoda, puanlı mı) — analiz için
  try {
    const r = await api('GET', `/api/games/user/${encodeURIComponent(acc.id)}?max=30&clocks=true&opening=true`);
    if (r.ok) { writeFileSync(path.join(HERE, 'bot-gecmis.pgn'), await r.text()); log('son 30 oyun bot-gecmis.pgn dosyasına yazıldı'); }
  } catch { /* yok say */ }
  log(`${acc.username} olarak bağlanıldı. Motor: ${engineName()}. Meydan okumalar bekleniyor (en çok ${MAX_GAMES} oyun aynı anda).`);

  const target = opt('challenge', '');
  if (target) {
    const limit = String(Math.round(Number(opt('minutes', '3')) * 60));
    const r = await api('POST', `/api/challenge/${encodeURIComponent(target)}`, {
      rated: flag('rated') ? 'true' : 'false', 'clock.limit': limit, 'clock.increment': opt('inc', '2'), variant: 'standard', color: 'random',
    });
    log(r.ok ? `${target} adlı oyuncuya meydan okundu.` : `meydan okuma gönderilemedi: HTTP ${r.status}`);
  }

  if (Number.isFinite(UNTIL_MS)) {
    log(`bitiş saati: ${new Date(UNTIL_MS).toLocaleString('tr-TR')}; sonra yeni oyun yok, süren oyun bitince bot kapanır`);
    setInterval(() => {
      if (pastUntil() && slotsUsed() === 0 && !pending) { log('bitiş saati geldi, oyun yok: bot kapanıyor'); process.exit(0); }
    }, 20_000).unref();
  }
  if (AUTO) {
    log(`otomatik eşleşme açık: boştayken puanı yakın botlara puanlı davet, süreler sırayla ${AUTO_TCS.map(tcText).join(', ')} (puanım ≈ ${myRating})`);
    setInterval(() => { void autoTick().catch((e) => log('eşleşme hatası: ' + (e as Error).message)); }, Number(process.env.BOT_AUTO_TICK_MS ?? 15_000));
  }
  for (;;) {
    try {
      await stream('/api/stream/event', onEvent, { idleMs: EVENT_IDLE_MS });
      log('olay akışı kapandı; yeniden bağlanılıyor…');
    } catch (e) {
      log(`olay akışı hatası: ${(e as Error).message}; 5 sn sonra yeniden denenecek`);
    }
    await sleep(5000);
  }
}

if (isMainThread && !process.env.CV_BOT_NO_MAIN) void main();
