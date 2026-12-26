//! Vezir ağ eğiticisi (bullet, GPU). Stockfish biçimli .binpack verisinden Vezir'in ağ dosyasını üretir.
//!
//!   vezir-egit egit <mimari> <ad> <superbatch> <veri1.binpack> [veri2.binpack ...]
//!       mimari: a  = (768 → H) × 2 → CReLU → 1          (CVN1, motorun bugünkü biçimi; H varsayılan 512)
//!               b  = (768 → H) × 2 → SCReLU → 8 çıkış kovası (CVN3; H varsayılan 1024)
//!               c  = (768 × şah kovası, yatay aynalı → H) × 2 → SCReLU → 8 çıkış kovası (CVN4; H varsayılan 1024,
//!                    1536 için H=1536). Kova düzeni KOVALAR ortam değişkeniyle (32 sayı, virgülle; aynalanmış yarı
//!                    tahta, 1. yataydan 8.'ye, her yatayda a..d), varsayılan 10 kova. Eğitimde ortak (kovasız)
//!                    768 × H ağırlığı da öğrenilir ve kayıtta her kovaya eklenir (factoriser).
//!               t  = c + tehdit girdileri (hangi taş neye saldırıyor/koruyor, src/tehdit.rs) (CVN5; H varsayılan 1024).
//!                    HT: tehditlerin bağlandığı nöron sayısı (gizli katmanın başından, varsayılan H; daha küçüğü motorda
//!                    daha hızlı). ESLEME: girdileri çıkaran iş parçacığı (varsayılan 6).
//!               k  = t'nin girdileri + çok katmanlı çıkış: her bakışta ilk yarı × ikinci yarı → 16 → 32 → 1 (CVN6, motorda
//!                    cengine/katman.h). HT, H/2 (varsayılan) ya da H olmalı. SEYREK: ilk çarpım katmanının ortalamasına
//!                    eklenen ceza (varsayılan 0; >0 ise motorda daha çok sıfır atlanır).
//!       IYILESTIRICI (yalnız t ve k): adamw (varsayılan) ya da ranger (bullet'in RAdam + Lookahead'i: beta1 0.99,
//!       k 6, alpha 0.5, sönüm 0.01). Ağırlık sınırları ikisinde de aynı. Ranger kaydında ek olarak slow.bin (yavaş
//!       ağırlıklar) ve step.txt (RAdam adım sayısı) tutulur; DEVAM yalnız kaydı yazan iyileştiriciyle olur, başkasıyla
//!       hata verir (kaydın optimiser_state/iyilestirici.txt dosyası; yoksa adamw sayılır). Lookahead'in 6'lık sayacı
//!       kaydedilmez, devamda sıfırdan başlar. DENE_KAYIT yalnız ağırlıkları okur, IYILESTIRICI fark etmez.
//!       Ortam değişkenleri: H, WDL (sonucun ağırlığı, varsayılan 0.25), LR (0.001), EVAL_SCALE (400),
//!       OLCEK (çıkış katmanını çarpar, puan ölçeğini motora uydurmak için; varsayılan 1.0),
//!       IS (veri okuma iş parçacığı, varsayılan 2), KAYIT (kaç superbatch'te bir kayıt, varsayılan 10),
//!       DEVAM=N (checkpoints/<ad>-N kaydından sürdür, N+1. superbatch'ten devam; aynı ayarlarla).
//!       Bir superbatch = 6104 × 16384 ≈ 100 M konum (PARTI ile superbatch başına yığın sayısı değişir; deneme için).
//!       DENE=<fen_dosyasi> (yalnız c ve t): eğitim bitince her FEN için eğiticinin kendi değerlendirmesini yazar
//!       (motor santipiyonu ölçeğinde, ham çıktı × 154); motorun aynı ağla verdiği değerle karşılaştırmak için.
//!       YIGIN: yığın (batch) boyu, varsayılan 16384 (yalnız t ve k; PARTI verilmezse superbatch yine ~100 M konum olur).
//!       KARMA_MB: karıştırma tamponu, varsayılan 1024 (yalnız t ve k).
//!       SIRALA=1: her yığının içini şah kovası + piyon yapısına göre sıralar (yalnız t ve k; içerik aynı, GPU önbelleği için).
//!       CPU_OLC=1: eğitim yerine yalnız veri hattının (GPU'suz) konum/sn hızı ölçülür. KAYITSIZ=1: hiçbir dosya yazılmaz (hiz-olc.ps1).
//!       t ve k'de superbatch 0 verilirse eğitim yapılmaz: rastgele başlangıç ağı yazılır (uzun eğitimden önce uyum denetimi).
//!       DENE_KAYIT=N ile eğitim yapılmaz: checkpoints/<ad>-N yüklenir, DENE değerleri yazılır, <ad>-N.nnue üretilir
//!       (motorun UCI "eval" komutuyla karşılaştırma: tools/bullet-egitim/dene-karsilastir.ps1).
//!   vezir-egit ornek <veri.binpack> <adet> [atla]   → "FEN;puan;sonuç" satırları (filtreden geçenler, sıradaki taraf açısından)
//!   vezir-egit cpuolc <veri.binpack> [en_cok]       → veri hattının aşama aşama hızı (tek iş parçacığı)
//!   vezir-egit say <veri.binpack> [en_cok]          → toplam ve filtreden geçen konum sayısı
//!   vezir-egit tehdit <fen_dosyasi>                 → her FEN için tehdit girdi numaraları (motorla karşılaştırmak için)
//!   vezir-egit cevir <a|b|c|t> <kayit_dizini> <cikis.nnue>  → bir kontrol noktasını motorun ağ dosyasına çevirir
//!       (H, HT ve c/t için KOVALAR ortamdan; eğitimdekiyle aynı olmalı)
//!
//! t ve k'de ek ortam değişkenleri (hepsi varsayılan kapalı, ağ "CVN7" olur ya da eğitim düzeni değişir):
//!   PP=1       piyon çifti girdileri (aynı/komşu dosyadaki iki piyon); piyon → piyon tehditlerinin yerine
//!   VK=1       çıkış kovası vezirlere de bakar: taş kovası × (sıradakinin veziri var mı) × (rakibin veziri var mı)
//!   R50=1      50 hamle sayacı: sayaç 14, 24, ... 84'e varınca birer satır daha etkin olur (14'ün altında ağ eskisiyle aynı)
//!   BASLA=<ağ.nnue>  rastgele yerine hazır "CVN5"/"CVN6"/"CVN7" ağından başlar (ağdaki özellikler burada da açık olmalı).
//!              Yeni açılan PP/VK/R50 ile yeni ağ başta eskisiyle birebir aynı
//!              puanı verir (yeni satırlar 0, piyon tehditleri çiftlere taşınır, vezir kovaları kopyalanır). DEVAM varsa bakılmaz.
//!   SEYRELT=0.7  |puan| > SEYRELT_ESIK (1000) konumların bu oranı rastgele atılır
//!   LR_DUZEN=isd  ısınma-sabit-düşüş: ISINMA (2) superbatch doğrusal artış, eğitimin SABIT (0.6) oranına kadar LR, sonra kosinüs
//!
//! Ağ dosyası biçimleri motorun cengine/nnue.h dosyasındakiyle aynıdır.

mod okuyucu;
mod tehdit;

use std::{env, fs::File, io::Write, sync::Arc};

use bullet_lib::{
    game::{
        formats::bulletformat::ChessBoard,
        inputs::{Chess768, ChessBucketsMirrored, SparseInputType, get_num_buckets},
        outputs::{MaterialCount, OutputBuckets},
    },
    nn::{
        ExecutionContext, InitSettings, Shape,
        optimiser::{AdamW, AdamWParams},
    },
    trainer::{
        schedule::lr::LrScheduler,
        save::SavedFormat,
        schedule::{TrainingSchedule, TrainingSteps, lr, wdl},
        settings::LocalSettings,
    },
    value::{
        ValueTrainerBuilder,
        save::save_to_checkpoint,
        loader::sfbinpack::{Color, MoveType, PieceType, SfBinpackLoader, TrainingDataEntry},
    },
};
use bullet_trainer::{
    model::{ModelDefinition, ModelEvaluator, ModelInputs, ModelInputsMapper, ModelWeights},
    optimiser::{Optimiser, OptimiserState, adam, ranger},
    reader::{DataReader, ReadMapLoader},
    run::{self, DefaultDevice, HostPool},
};
use bullet_compiler::tensor::TValue;
use sfbinpack::CompressedTrainingDataEntryReader;

const QA: i16 = 255;
const QB: i16 = 64;
const CIKIS_KOVA: usize = 8;
/// k mimarisinin çıkış katmanları (motorda NNUE_K1, NNUE_K2)
const K1: usize = 16;
const K2: usize = 32;

/// Varsayılan şah kovası düzeni (10 kova): kendi 1. yatayında her dosya ayrı, 2. yatayda ikişer, sonra yataylar
/// gruplanır. Sıra: 1. yatay a..d, 2. yatay a..d, ... 8. yatay a..d (şah e–h dosyalarındaysa tahta aynalanır).
#[rustfmt::skip]
const VARSAYILAN_KOVALAR: [usize; 32] = [
    0, 1, 2, 3,
    4, 4, 5, 5,
    6, 6, 6, 6,
    7, 7, 7, 7,
    8, 8, 8, 8,
    8, 8, 8, 8,
    9, 9, 9, 9,
    9, 9, 9, 9,
];

/// KOVALAR ortam değişkeni (32 sayı, virgülle) ya da varsayılan düzen
fn kovalar() -> [usize; 32] {
    match env::var("KOVALAR") {
        Ok(v) if !v.trim().is_empty() => {
            let sayilar: Vec<usize> =
                v.split(',').map(|x| x.trim().parse().expect("KOVALAR: sayı bekleniyordu")).collect();
            assert!(sayilar.len() == 32, "KOVALAR 32 sayı olmalı ({} verildi)", sayilar.len());
            let mut k = [0; 32];
            k.copy_from_slice(&sayilar);
            let n = get_num_buckets(&k);
            assert!((0..n).all(|b| k.contains(&b)), "KOVALAR: 0..{} arasındaki her kova en az bir karede olmalı", n - 1);
            k
        }
        _ => VARSAYILAN_KOVALAR,
    }
}

fn sayi<T: std::str::FromStr>(ad: &str, varsayilan: T) -> T {
    env::var(ad).ok().and_then(|v| v.parse().ok()).unwrap_or(varsayilan)
}

/// Açık olan ek özellikler (yalnız t ve k)
fn piyon_cifti() -> bool {
    sayi("PP", 0) != 0
}
fn vezir_kovasi() -> bool {
    sayi("VK", 0) != 0
}
/// "CVN7" başlığındaki özellik biti toplamı
fn ozellikler() -> i32 {
    i32::from(piyon_cifti()) | i32::from(vezir_kovasi()) << 1 | i32::from(sayac_girdisi()) << 2
}

fn sayac_girdisi() -> bool {
    sayi("R50", 0) != 0
}
fn tehditler() -> tehdit::Tehditler {
    tehdit::Tehditler::new(piyon_cifti(), sayac_girdisi())
}

/// FEN'den konum; bullet'in FEN okuyucusu 50 hamle sayacını atlar, veri okuyucusundaki gibi extra[0]'a yazılır
fn fen_konumu(fen: &str) -> ChessBoard {
    let mut k: ChessBoard = format!("{fen} | 0 | 0.5").parse().unwrap();
    k.extra[0] = fen.split_whitespace().nth(4).and_then(|x| x.parse().ok()).unwrap_or(0);
    k
}

/// Çıkış kovası: taş sayısına göre CIKIS_KOVA dilim; vk'de her dilim (sıradakinin veziri var mı, rakibin veziri var mı) diye dörde ayrılır
fn cikis_kovasi(pos: &ChessBoard, vk: bool) -> i32 {
    let b = i32::from(MaterialCount::<CIKIS_KOVA>.bucket(pos));
    if !vk {
        return b;
    }
    // taş kodu: tür (0–5) | rakipse 8
    let var = |kod: u8| i32::from(pos.into_iter().any(|(p, _)| p == kod));
    b * 4 + var(4) * 2 + var(12)
}

/// Kararı belli konumları seyrelten süzgeç: |puan| > esik ise `at` olasılığıyla atar
fn seyrelt(e: &TrainingDataEntry, esik: u16, at: f32) -> bool {
    e.score.unsigned_abs() <= esik || (okuyucu::rastgele() >> 40) as f32 / (1u64 << 24) as f32 >= at
}

/// Taş sayısına göre istenen göreli sıklık: ucu 0, 8, 16, 24, 32 taşta olan doğru parçaları (taş sayısı orta oyunda yoğun, ince oyun sonu seyrek)
fn istenen_siklik(tas: usize) -> f64 {
    const UC: [f64; 5] = [0.0, 0.45, 1.0, 0.95, 0.75];
    let (i, k) = (tas.min(31) / 8, (tas - tas.min(31) / 8 * 8) as f64 / 8.0);
    UC[i] + (UC[i + 1] - UC[i]) * k
}

/// Taş sayısı dengesi (DENGE=0..1): verideki dağılımı istenen sıklığa yaklaştıran kabul olasılıkları. Toplam kabul oranı en az
/// `kabul` kalacak kadar yaklaşır; hiçbir konum çoğaltılmaz, fazla görülenler atılır.
fn denge_tablosu(dagilim: &[u64; 33], kabul: f64) -> [f32; 33] {
    let top = dagilim.iter().sum::<u64>().max(1) as f64;
    let oran = |c: f64, n: usize| if dagilim[n] == 0 { 1.0 } else { (c * istenen_siklik(n) * top / dagilim[n] as f64).min(1.0) };
    let toplam = |c: f64| (0..33).map(|n| oran(c, n) * dagilim[n] as f64).sum::<f64>() / top;
    let (mut a, mut b) = (0.0, 1e9);
    for _ in 0..100 {
        let o = (a + b) / 2.0;
        if toplam(o) < kabul { a = o } else { b = o }
    }
    std::array::from_fn(|n| oran(b, n) as f32)
}

/// Dengenin ölçüsü: her dosyanın başından, süzgeçten geçen konumların taş sayısı
fn tas_dagilimi(veri: &[String]) -> [u64; 33] {
    let mut d = [0u64; 33];
    for yol in veri {
        let (mut r, mut n) = (okuyucu(yol), 0);
        while r.has_next() && n < 2_000_000 {
            let e = r.next();
            n += 1;
            if filtre(&e) {
                d[(e.pos.occupied().count() as usize).min(32)] += 1;
            }
        }
    }
    d
}

/// Isınma-sabit-düşüş: ilk `isinma` superbatch'te doğrusal artış, `sabit` superbatch'in sonuna kadar `ust`, sonra kosinüsle `alt`a
#[derive(Clone, Debug)]
struct IsinmaSabitDusus {
    ust: f32,
    alt: f32,
    isinma: usize,
    sabit: usize,
    son: usize,
    parti: usize,
}
impl LrScheduler for IsinmaSabitDusus {
    fn lr(&self, batch: usize, superbatch: usize) -> f32 {
        let t = (superbatch - 1) as f32 + batch as f32 / self.parti as f32;
        if t < self.isinma as f32 {
            self.ust * (t / self.isinma as f32).max(0.01)
        } else if t < self.sabit as f32 {
            self.ust
        } else {
            let x = ((t - self.sabit as f32) / (self.son - self.sabit).max(1) as f32).min(1.0);
            self.alt + 0.5 * (self.ust - self.alt) * (1.0 + (std::f32::consts::PI * x).cos())
        }
    }
    fn colourful(&self) -> String {
        format!("isinma {} sabit {} ust {} alt {}", self.isinma, self.sabit, self.ust, self.alt)
    }
}

/// Eğitime girecek konumlar: açılış dışı, şah çekilmemiş, sessiz hamle oynanmış, mat puanı olmayan.
fn filtre(e: &TrainingDataEntry) -> bool {
    e.ply >= 16
        && !e.pos.is_checked(e.pos.side_to_move())
        && e.score.unsigned_abs() <= 10000
        && e.mv.mtype() == MoveType::Normal
        && e.pos.piece_at(e.mv.to()).piece_type() == PieceType::None
}

fn okuyucu(yol: &str) -> CompressedTrainingDataEntryReader<File> {
    let f = File::open(yol).unwrap_or_else(|e| panic!("açılamadı: {yol}: {e}"));
    CompressedTrainingDataEntryReader::new(f).expect("binpack okunamadı")
}

fn ornek(yol: &str, adet: usize, atla: usize) {
    let mut r = okuyucu(yol);
    let (mut n, mut yazilan) = (0usize, 0usize);
    let out = std::io::stdout();
    let mut out = std::io::BufWriter::new(out.lock());
    while r.has_next() && yazilan < adet {
        let e = r.next();
        if !filtre(&e) {
            continue;
        }
        n += 1;
        if n % atla.max(1) != 0 {
            continue;
        }
        writeln!(out, "{};{};{}", e.pos.fen().unwrap(), e.score, e.result).unwrap();
        yazilan += 1;
    }
}

/// Süzgeçten geçen konumların 50 hamle kovalarına dağılımı: [eşik altı, 1. satır etkin, 1–2 etkin, ...]
fn sayac_dagilimi(kova: &[u64]) -> String {
    let top = kova.iter().sum::<u64>().max(1) as f64;
    kova.iter().map(|&n| format!("%{:.2}", 100.0 * n as f64 / top)).collect::<Vec<_>>().join(" ")
}

/// R50 eğitiminden önce: verinin başında sayaç gerçekten dolu mu (hep 0 ise satırlar hiç öğrenilmezdi)
fn sayac_denetle(yol: &str) {
    let mut r = okuyucu(yol);
    let (mut n, mut kova) = (0, [0u64; tehdit::R50_N + 1]);
    while r.has_next() && n < 2_000_000 {
        let e = r.next();
        n += 1;
        if filtre(&e) {
            kova[tehdit::r50_kova(okuyucu::sayac(&e))] += 1;
        }
    }
    eprintln!("50 hamle sayacı ({yol}, ilk {n} kayıt), kovalar: {}", sayac_dagilimi(&kova));
    assert!(kova[1..].iter().any(|&x| x > 0), "R50: {yol} dosyasında 50 hamle sayacı hep eşiğin altında");
}

fn say(yol: &str, en_cok: u64) {
    let mut kova = [0u64; tehdit::R50_N + 1];
    let mut r = okuyucu(yol);
    let (mut top, mut gecen, mut belli) = (0u64, 0u64, 0u64);
    while r.has_next() && top < en_cok {
        let e = r.next();
        top += 1;
        if filtre(&e) {
            gecen += 1;
            belli += u64::from(e.score.unsigned_abs() > 1000);
            kova[tehdit::r50_kova(okuyucu::sayac(&e))] += 1;
        }
        if top % 100_000_000 == 0 {
            eprintln!("{} M konum okundu, {} M filtreden geçti", top / 1_000_000, gecen / 1_000_000);
        }
    }
    println!(
        "toplam {top}, filtreden gecen {gecen} (%{:.1}), bunlarin |puan| > 1000 olani %{:.1}",
        100.0 * gecen as f64 / top.max(1) as f64,
        100.0 * belli as f64 / gecen.max(1) as f64
    );
    if sayac_girdisi() {
        println!("50 hamle kovalari (0-13, 14-23, ... 74-83, 84+): {}", sayac_dagilimi(&kova));
    }
}

/// Eğitim verisi: bullet'in okuyucusu, R50'de 50 hamle sayacını da taşıyan bizimki
#[derive(Clone)]
enum Veri<T: Fn(&TrainingDataEntry) -> bool> {
    Duz(SfBinpackLoader<T>),
    Sayacli(okuyucu::SayacliOkuyucu<T>),
}
impl<T: Fn(&TrainingDataEntry) -> bool + Clone + Send + Sync + 'static> DataReader<ChessBoard> for Veri<T> {
    fn read_chunks<F: FnMut(&[ChessBoard]) -> bool>(&self, atla: usize, f: F) {
        match self {
            Self::Duz(o) => o.read_chunks(atla, f),
            Self::Sayacli(o) => o.read_chunks(atla, f),
        }
    }
}

/// Bir konumda aynı anda etkin olabilecek tehdit sayısının üst sınırı (aşan konumda fazlası atılır; veride görülen en
/// büyük değer bunun çok altında)
const EN_COK_TEHDIT: usize = 96;
/// Piyon çiftleriyle birlikte üst sınır
const EN_COK_TEHDIT_PP: usize = 128;

/// t ve k eğitiminde seçilebilen iyileştiriciler (IYILESTIRICI ortam değişkeni)
trait Iyilestirici: OptimiserState<ExecutionContext> {
    const AD: &'static str;
    /// ağırlıkları [-sinir, sinir] aralığında kırpan, `sonum` ağırlık sönümlü ayar (diğer alanlar varsayılan)
    fn sinirli(sinir: f32, sonum: f32) -> Self::Params;
}

impl Iyilestirici for adam::AdamW<ExecutionContext> {
    const AD: &'static str = "adamw";
    fn sinirli(sinir: f32, sonum: f32) -> Self::Params {
        AdamWParams { decay: sonum, max_weight: sinir, min_weight: -sinir, ..Default::default() }
    }
}

impl Iyilestirici for ranger::Ranger<ExecutionContext> {
    const AD: &'static str = "ranger";
    fn sinirli(sinir: f32, sonum: f32) -> Self::Params {
        ranger::RangerParams { decay: sonum, max_weight: sinir, min_weight: -sinir, ..Default::default() }
    }
}

fn iyilestirici() -> String {
    match env::var("IYILESTIRICI") {
        Ok(v) if !v.trim().is_empty() => v.trim().to_lowercase(),
        _ => "adamw".to_string(),
    }
}

/// Kaydı hangi iyileştiricinin yazdığını not eder (DEVAM'da denetlenir)
fn kayit_damgala<O: Iyilestirici>(kayit_dizini: &str) {
    std::fs::write(format!("{kayit_dizini}/optimiser_state/iyilestirici.txt"), O::AD).expect("kayıt damgalanamadı");
}

/// DEVAM kaydı başka iyileştiriciyle yazıldıysa durur: durum dosyaları uyuşmaz, sessizce bozuk eğitim olmasın.
/// Damgasız (eski) kayıtların hepsi AdamW'dir. Kayıt hiç yoksa hatayı yükleme verir.
fn kayit_denetle<O: Iyilestirici>(kayit_dizini: &str) {
    let durum = format!("{kayit_dizini}/optimiser_state");
    if !std::path::Path::new(&format!("{durum}/weights.bin")).exists() {
        return;
    }
    let yazan = std::fs::read_to_string(format!("{durum}/iyilestirici.txt")).unwrap_or_else(|_| "adamw".to_string());
    if yazan.trim() != O::AD {
        eprintln!(
            "HATA: {kayit_dizini} kaydı {} ile yazılmış, IYILESTIRICI={} ile sürdürülemez",
            yazan.trim(),
            O::AD
        );
        std::process::exit(1);
    }
}

/// SIRALA=1: her yığını, yakın girdileri kullanan konumlar yan yana gelecek biçimde sıralar. Yığının içeriği aynıdır (gradyan
/// toplamı sıraya bağlı değil); amaç GPU önbelleğinin (3060'ta 3 MB L2) girdi satırlarını yeniden kullanabilmesi.
/// `yigin` 0 ise dokunmaz.
#[derive(Clone)]
struct Sirali<R> {
    ic: R,
    yigin: usize,
    duzen: [usize; 32],
}

/// Şah kovaları ve aynalar, sonra piyon yapısı (4 + 1 + 1 + 4 + 48 bit; piyonlar sıradaki tarafın gözünden, renk ayrımsız)
fn sira_anahtari(pos: &ChessBoard, duzen: &[usize; 32]) -> u64 {
    let sah = |k: u8| {
        let (r, f) = (usize::from(k / 8), usize::from(k % 8));
        (duzen[r * 4 + if f > 3 { 7 - f } else { f }] as u64, u64::from(f > 3))
    };
    let ((kb, ab), (ko, ao)) = (sah(pos.our_ksq()), sah(pos.opp_ksq()));
    let piyon = pos.into_iter().filter(|(p, _)| p & 7 == 0).fold(0u64, |a, (_, k)| a | 1 << k);
    // kova sayısı en çok 32
    kb << 59 | ab << 58 | ao << 57 | ko << 52 | (piyon >> 8 & 0xffff_ffff_ffff) << 4
}

fn sirala(yigin: &[ChessBoard], duzen: &[usize; 32], sira: &mut Vec<(u64, u32)>, cikti: &mut Vec<ChessBoard>) {
    sira.clear();
    sira.extend(yigin.iter().enumerate().map(|(i, p)| (sira_anahtari(p, duzen), i as u32)));
    sira.sort_unstable();
    cikti.clear();
    cikti.extend(sira.iter().map(|&(_, i)| yigin[i as usize]));
}

impl<R: DataReader<ChessBoard>> DataReader<ChessBoard> for Sirali<R> {
    fn read_chunks<F: FnMut(&[ChessBoard]) -> bool>(&self, atla: usize, mut f: F) {
        if self.yigin == 0 {
            return self.ic.read_chunks(atla, f);
        }
        // yığın sınırları ReadMapLoader'ınkiyle aynı: parçaların arası da kesintisiz bölünür
        let (mut artan, mut sira, mut cikti) = (Vec::<ChessBoard>::new(), Vec::new(), Vec::new());
        self.ic.read_chunks(atla, |mut parca| {
            if !artan.is_empty() {
                let n = (self.yigin - artan.len()).min(parca.len());
                artan.extend_from_slice(&parca[..n]);
                parca = &parca[n..];
                if artan.len() < self.yigin {
                    return false;
                }
                sirala(&artan, &self.duzen, &mut sira, &mut cikti);
                artan.clear();
                if f(&cikti) {
                    return true;
                }
            }
            let yiginlar = parca.chunks_exact(self.yigin);
            artan.extend_from_slice(yiginlar.remainder());
            for y in yiginlar {
                sirala(y, &self.duzen, &mut sira, &mut cikti);
                if f(&cikti) {
                    return true;
                }
            }
            false
        });
    }
}

/// Bir konumu t ve k eğitiminin girdi dizilerine yazar (dizilerin sonu -1; kalanı tanımsız)
struct Esleyen {
    taslar: ChessBucketsMirrored,
    tehditler: Arc<tehdit::Tehditler>,
    en_cok: usize,
    vk: bool,
    ters_olcek: f32,
    wdl_orani: f32,
}

impl Esleyen {
    fn esle(&self, pos: &ChessBoard, girdi: [&mut [i32]; 5], hedef: &mut [f32]) {
        #[cfg(target_arch = "x86_64")]
        if is_x86_feature_detected!("popcnt") && is_x86_feature_detected!("bmi1") && is_x86_feature_detected!("lzcnt") {
            // Güvenli: komutlar yukarıda denetlendi
            return unsafe { self.esle_bmi(pos, girdi, hedef) };
        }
        self.esle_ic(pos, girdi, hedef);
    }

    #[cfg(target_arch = "x86_64")]
    #[target_feature(enable = "popcnt,bmi1,lzcnt")]
    fn esle_bmi(&self, pos: &ChessBoard, girdi: [&mut [i32]; 5], hedef: &mut [f32]) {
        self.esle_ic(pos, girdi, hedef);
    }

    #[inline(always)]
    fn esle_ic(&self, pos: &ChessBoard, [stm, ntm, stm_t, ntm_t, kova]: [&mut [i32]; 5], hedef: &mut [f32]) {
        let mut n = 0;
        self.taslar.map_features(pos, |a, b| {
            stm[n] = a as i32;
            ntm[n] = b as i32;
            n += 1;
        });
        if n < stm.len() {
            stm[n] = -1;
            ntm[n] = -1;
        }
        let mut n = 0;
        self.tehditler.gez(pos, |a, b| {
            if n < self.en_cok {
                stm_t[n] = a as i32;
                ntm_t[n] = b as i32;
                n += 1;
            }
        });
        if n < self.en_cok {
            stm_t[n] = -1;
            ntm_t[n] = -1;
        }
        kova[0] = cikis_kovasi(pos, self.vk);
        let puan = 1.0 / (1.0 + (-self.ters_olcek * f32::from(pos.score)).exp());
        let sonuc = f32::from(pos.result) / 2.0;
        hedef[0] = self.wdl_orani * sonuc + (1.0 - self.wdl_orani) * puan;
    }
}

/// c mimarisi + tehdit girdileri. Tehditler ayrı bir seyrek girdi: ağırlıkları int8'e sığsın diye ±127/255 ile kırpılır.
/// katmanli: k mimarisi (çok katmanlı çıkış); girdiler, veri ve eğitim düzeni t ile aynı.
fn egit_tehdit<O: Iyilestirici>(ad: &str, superbatch: usize, veri: &[String], katmanli: bool) {
    let h: usize = sayi("H", 1024);
    let ht: usize = sayi("HT", if katmanli { h / 2 } else { h });
    assert!(!katmanli || ht == h || ht == h / 2, "k mimarisinde HT, H ya da H/2 olmalı");
    let seyrek: f32 = sayi("SEYREK", 0.0);
    assert!(ht > 0 && ht <= h, "HT 1..H arasında olmalı");
    let wdl_orani: f32 = sayi("WDL", 0.25);
    let lr0: f32 = sayi("LR", 0.001);
    let eval_scale: f32 = sayi("EVAL_SCALE", 400.0);
    let olcek: f32 = sayi("OLCEK", 1.0);
    let is: usize = sayi("IS", 2);
    let esleme: u8 = sayi("ESLEME", 6);
    let kayit: usize = sayi("KAYIT", 10);
    let devam: usize = sayi("DEVAM", 0);
    let duzen = kovalar();
    let nk = get_num_buckets(&duzen);
    let (pp, vk, r50) = (piyon_cifti(), vezir_kovasi(), sayac_girdisi());
    let en_cok = if pp { EN_COK_TEHDIT_PP } else { EN_COK_TEHDIT } + if r50 { tehdit::R50_N } else { 0 };
    let nck = CIKIS_KOVA * if vk { 4 } else { 1 };
    let basla = env::var("BASLA").ok().filter(|v| !v.trim().is_empty());
    let (seyrelt_at, seyrelt_esik): (f32, u16) = (sayi("SEYRELT", 0.0), sayi("SEYRELT_ESIK", 1000));
    let isd = env::var("LR_DUZEN").is_ok_and(|v| v.trim() == "isd");
    let tehditler = Arc::new(tehditler());
    let nt = tehditler.sayi();
    eprintln!(
        "mimari {}, H={h}, HT={ht}, tehdit={nt}, superbatch={superbatch}, WDL={wdl_orani}, LR={lr0}, EVAL_SCALE={eval_scale}, OLCEK={olcek}, IS={is}, ESLEME={esleme}, IYILESTIRICI={}, SEYREK={seyrek}",
        if katmanli { "k" } else { "t" },
        O::AD
    );
    eprintln!("şah kovaları: {nk} {duzen:?}");
    eprintln!("piyon çiftleri {pp}, vezirli çıkış kovası {vk} ({nck}), başlangıç {basla:?}, seyreltme {seyrelt_at} (> {seyrelt_esik}), LR düzeni {}", if isd { "ısınma-sabit-düşüş" } else { "kosinüs" });
    if r50 {
        eprintln!("50 hamle sayacı girdileri açık ({} satır)", tehdit::R50_N);
    }
    let dene_kayit: usize = sayi("DENE_KAYIT", 0);
    if devam > 0 && dene_kayit == 0 {
        kayit_denetle::<O>(&format!("checkpoints/{ad}-{devam}"));
    }

    let taslar = ChessBucketsMirrored::new(duzen);
    let girdiler = ModelInputs::default()
        .add_sparse("stm", (768 * nk, 1), 32)
        .add_sparse("ntm", (768 * nk, 1), 32)
        .add_sparse("stm_tehdit", (nt, 1), en_cok)
        .add_sparse("ntm_tehdit", (nt, 1), en_cok)
        .add_sparse("kova", (nck, 1), 1)
        .add_dense("hedef", (1, 1));
    let tanim = ModelDefinition::build(&girdiler, |builder, (((((stm, ntm), stm_t), ntm_t), kova), hedef)| {
        let l0f = builder.new_weights("l0f", Shape::new(h, 768), InitSettings::Zeroed);
        let ortak = l0f.repeat(nk);
        let mut l0 = builder.new_affine("l0", 768 * nk, h);
        if katmanli {
            // Çarpımda iki yarı da sıfıra yakın başlarsa gradyan söner: ağırlıklar etkin girdi sayısına göre başlatılır
            l0.init_with_effective_input_size(32);
        }
        l0.weights = l0.weights + ortak;
        let l0t = builder.new_weights("l0t", Shape::new(ht, nt), InitSettings::Zeroed);
        if katmanli {
            let l1 = builder.new_affine("l1", h, nck * K1);
            let l2 = builder.new_affine("l2", 2 * K1, nck * K2);
            let l3 = builder.new_affine("l3", K2, nck);
            let carpim = |tas, teh| {
                let (bas, son) = (l0.slice(0, h / 2).forward(tas), l0.slice(h / 2, h).forward(tas));
                if ht == h {
                    let t = l0t.matmul(teh);
                    (bas + t.slice_rows(0, h / 2)).crelu() * (son + t.slice_rows(h / 2, h)).crelu()
                } else {
                    (bas + l0t.matmul(teh)).crelu() * son.crelu()
                }
            };
            let x = carpim(stm, stm_t).concat(carpim(ntm, ntm_t));
            let y = l1.forward(x).select(kova);
            let y = y.concat(y.abs_pow(2.0)).crelu();
            let z = l2.forward(y).select(kova).crelu();
            let cikti = l3.forward(z).select(kova);
            let mut kayip = cikti.sigmoid().squared_error(hedef);
            if seyrek > 0.0 {
                kayip = kayip + seyrek * (x.reduce_sum_rows() / (h as f32));
            }
            return (Some(kayip.reduce_sum_batch()), vec![("output".to_string(), cikti)]);
        }
        let l1 = builder.new_affine("l1", 2 * h, nck);
        let katman = |tas, teh| {
            let t = l0t.matmul(teh);
            if ht == h {
                (l0.forward(tas) + t).screlu()
            } else {
                let bas = l0.slice(0, ht).forward(tas) + t;
                bas.concat(l0.slice(ht, h).forward(tas)).screlu()
            }
        };
        let us = katman(stm, stm_t);
        let them = katman(ntm, ntm_t);
        let cikti = l1.forward(us.concat(them)).select(kova);
        let kayip = cikti.sigmoid().squared_error(hedef);
        (Some(kayip.reduce_sum_batch()), vec![("output".to_string(), cikti)])
    });

    let esleyici = {
        let esleyen = Esleyen { taslar, tehditler: tehditler.clone(), en_cok, vk, ters_olcek: 1.0 / eval_scale, wdl_orani };
        ModelInputsMapper::build(&girdiler, move |pos: &ChessBoard, _, (((((stm, ntm), stm_t), ntm_t), kova), hedef)| {
            esleyen.esle(pos, [stm, ntm, stm_t, ntm_t, kova], hedef);
        })
    };

    let kabul: f64 = sayi("DENGE", 1.0); // 1: kapalı; ör. 0.6: konumların %60'ı kalana dek taş sayısı dengelenir
    let denge = (kabul < 1.0 && superbatch > 0 && dene_kayit == 0).then(|| {
        let t = denge_tablosu(&tas_dagilimi(veri), kabul);
        eprintln!("taş sayısı dengesi {kabul}, kabul olasılıkları (2..32): {:.2?}", &t[2..]);
        t
    });
    let suz = move |e: &TrainingDataEntry| {
        filtre(e)
            && (seyrelt_at <= 0.0 || seyrelt(e, seyrelt_esik, seyrelt_at))
            && denge.is_none_or(|t| {
                let p = t[(e.pos.occupied().count() as usize).min(32)];
                p >= 1.0 || ((okuyucu::rastgele() >> 40) as f32 / (1u64 << 24) as f32) < p
            })
    };
    let karma_mb: usize = sayi("KARMA_MB", 1024);
    let okuyucu = if r50 {
        if superbatch > 0 && dene_kayit == 0 {
            veri.iter().for_each(|yol| sayac_denetle(yol));
        }
        Veri::Sayacli(okuyucu::SayacliOkuyucu::new(veri, karma_mb, is, suz))
    } else {
        let yollar: Vec<&str> = veri.iter().map(|s| s.as_str()).collect();
        Veri::Duz(SfBinpackLoader::new_concat_multiple(&yollar, karma_mb, is, suz))
    };
    let yigin: usize = sayi("YIGIN", 16_384);
    let siralama = sayi("SIRALA", 0) != 0;
    let okuyucu = Sirali { ic: okuyucu, yigin: if siralama { yigin } else { 0 }, duzen };
    // hız ölçümü: kayıt ve ağ dosyası yazılmaz
    let kayitsiz = sayi("KAYITSIZ", 0) != 0;
    let parti: usize = sayi("PARTI", (6104 * 16_384 / yigin).max(1));
    let adimlar = TrainingSteps {
        batch_size: yigin,
        batches_per_superbatch: parti,
        start_superbatch: devam + 1,
        end_superbatch: superbatch,
    };
    if sayi("CPU_OLC", 0) != 0 {
        run::measure_max_cpu_throughput(ReadMapLoader::new(okuyucu, esleyici, esleme), adimlar).unwrap();
        return;
    }

    let cihaz = DefaultDevice::new(0).unwrap();
    let mut agirliklar = ModelWeights::new(&tanim, 198273612);
    if let (Some(yol), 0, 0) = (&basla, devam, dene_kayit) {
        agdan_basla(yol, &mut agirliklar, h, ht, nk, &duzen, &tehditler, nck, katmanli, olcek);
    }
    let mut egitici = Optimiser::<_, O>::new(tanim, agirliklar, cihaz.clone(), Default::default()).unwrap();
    // Sınırlar: AdamW kırpmayı kendi adımında, Ranger içteki RAdam adımında yapar (Lookahead sınır içindeki iki
    // ağırlığın ortalamasını alır, dışarı çıkamaz). Burada ayarlanmayanlar iki durumda da varsayılan ±1,98.
    let sonum: f32 = sayi("SONUM", 0.01); // girdi katmanlarının ağırlık sönümü (bullet varsayılanı 0,01)
    let siki = O::sinirli(0.99, sonum);
    egitici.set_params_for_weight("l0w", siki.clone());
    egitici.set_params_for_weight("l0f", siki);
    let i8_sinir = 127.0 / f32::from(QA);
    egitici.set_params_for_weight("l0t", O::sinirli(i8_sinir, sonum));

    let carp = move |_: &_, w: Vec<f32>| w.into_iter().map(|x| x * olcek).collect::<Vec<f32>>();
    let mut bicim = vec![
        SavedFormat::id("l0w")
            .transform(move |store, w| {
                let ortak = store.get("l0f").values.f32().repeat(nk);
                w.into_iter().zip(ortak).map(|(a, b)| a + b).collect()
            })
            .round()
            .quantise::<i16>(QA),
        SavedFormat::id("l0b").round().quantise::<i16>(QA),
    ];
    if katmanli {
        bicim.extend([
            SavedFormat::id("l1w").round().quantise::<i8>(QB).transpose(),
            SavedFormat::id("l1b"),
            SavedFormat::id("l2w").transpose(),
            SavedFormat::id("l2b"),
            SavedFormat::id("l3w").transform(carp).transpose(),
            SavedFormat::id("l3b").transform(carp),
        ]);
    } else {
        bicim.extend([
            SavedFormat::id("l1w").transform(carp).round().quantise::<i16>(QB).transpose(),
            SavedFormat::id("l1b").transform(carp).round().quantise::<i32>(QA as i32 * QB as i32),
        ]);
    }
    bicim.push(SavedFormat::id("l0t").round().quantise::<i8>(QA));

    if dene_kayit > 0 {
        egitici
            .load_weights_from_file(&format!("checkpoints/{ad}-{dene_kayit}/optimiser_state/weights.bin"))
            .expect("kayıt yüklenemedi");
    } else if devam > 0 {
        egitici.load_from_checkpoint(&format!("checkpoints/{ad}-{devam}/optimiser_state")).expect("kayıt yüklenemedi");
    }
    if superbatch == 0 {
        let _ = std::fs::create_dir("checkpoints");
        // eğitimsiz ağ: uzun eğitimden önce eğitici ↔ motor uyumunu denemek için (DENE ile birlikte)
        save_to_checkpoint(&mut egitici, &bicim, &format!("checkpoints/{ad}-0"));
        kayit_damgala::<O>(&format!("checkpoints/{ad}-0"));
    } else if dene_kayit == 0 {
        let _ = std::fs::create_dir("checkpoints");
        let lr_son = lr0 * 0.3f32.powi(5);
        let plan = run::TrainingSchedule {
            steps: adimlar,
            log_rate: 128,
            lr_schedule: if isd {
                IsinmaSabitDusus {
                    ust: lr0,
                    alt: lr_son,
                    isinma: sayi("ISINMA", 2),
                    sabit: (superbatch as f32 * sayi("SABIT", 0.6f32)) as usize,
                    son: superbatch,
                    parti,
                }
                .boxed()
            } else {
                lr::CosineDecayLR { initial_lr: lr0, final_lr: lr_son, final_superbatch: superbatch }.boxed()
            },
            track_grad_norms: false,
        };
        run::train(
            &mut egitici,
            plan,
            ReadMapLoader::new(okuyucu, esleyici.clone(), esleme),
            #[cfg(not(feature = "yeni-bullet"))]
            |_, _, _| {},
            #[cfg(feature = "yeni-bullet")]
            |_, _| {},
            |egitici, adim| {
                let sb = adim.superbatch();
                if kayitsiz {
                    return;
                }
                if sb.is_multiple_of(kayit) || sb == adim.final_superbatch() {
                    save_to_checkpoint(egitici, &bicim, &format!("checkpoints/{ad}-{sb}"));
                    kayit_damgala::<O>(&format!("checkpoints/{ad}-{sb}"));
                    println!("Saved [{ad}-{sb}]");
                }
            },
        )
        .unwrap();
        if kayitsiz {
            return;
        }
    }

    if let Ok(yol) = env::var("DENE") {
        let mut olcucu = ModelEvaluator::new(egitici.definition(), cihaz.clone()).unwrap();
        olcucu.load_device_weights(egitici.weights()).unwrap();
        let havuz = HostPool::new(cihaz.clone());
        let metin = std::fs::read_to_string(&yol).expect("DENE dosyası okunamadı");
        for fen in metin.lines().map(|l| l.split(';').next().unwrap_or("").trim()).filter(|f| !f.is_empty()) {
            let pos = fen_konumu(fen);
            let girdi = esleyici.map(&havuz, &[pos], Default::default(), 1).unwrap().to_device(&cihaz).unwrap();
            let cikti = olcucu.evaluate(&girdi).unwrap().get("output").unwrap().to_host().unwrap();
            println!("{fen}\t{:.1}", cikti.f32()[0] * 154.0);
        }
    }
    let son = if dene_kayit > 0 { dene_kayit } else { superbatch };
    let cikis = if dene_kayit > 0 { format!("{ad}-{dene_kayit}.nnue") } else { format!("{ad}.nnue") };
    cevir(if katmanli { "k" } else { "t" }, h, &format!("checkpoints/{ad}-{son}"), &cikis);
}

/// Motorun ağ dosyasından ("CVN5": t, "CVN6": k, "CVN7": ek özellikli t ya da k) başlangıç ağırlıkları. Nicemlenmiş değerler geri ölçeklenir; ağda
/// olmayan piyon çiftleri, vezir kovaları ya da 50 hamle satırları burada açıksa yeni ağ başlangıçta eskisiyle aynı işlevi hesaplar.
#[allow(clippy::too_many_arguments)]
fn agdan_basla(
    yol: &str,
    w: &mut ModelWeights,
    h: usize,
    ht: usize,
    nk: usize,
    duzen: &[usize; 32],
    yeni: &tehdit::Tehditler,
    nck: usize,
    katmanli: bool,
    olcek: f32,
) {
    let d = std::fs::read(yol).unwrap_or_else(|e| panic!("BASLA: {yol} okunamadı: {e}"));
    let sayi32 = |o: usize| i32::from_le_bytes(d[o..o + 4].try_into().unwrap()) as usize;
    let cvn7 = &d[..4] == b"CVN7";
    assert!(
        if cvn7 { sayi32(20) == 1 + usize::from(katmanli) } else { &d[..4] == if katmanli { b"CVN6" } else { b"CVN5" } },
        "BASLA: {yol} bu mimarinin ağı değil"
    );
    let (bas, oz) = (if katmanli || cvn7 { 128 } else { 64 }, if cvn7 { sayi32(72) } else { 0 });
    let yeni_oz = ozellikler() as usize;
    assert!(oz & !yeni_oz == 0, "BASLA: {yol} ağındaki özellikler ({oz}: 1 PP, 2 VK, 4 R50) eğitimde de açık olmalı ({yeni_oz})");
    let eski = tehdit::Tehditler::new(oz & 1 != 0, oz & 4 != 0);
    let eck = CIKIS_KOVA * if oz & 2 != 0 { 4 } else { 1 };
    assert!(
        [sayi32(4), sayi32(8), sayi32(16), sayi32(56), sayi32(60)] == [h, nk, eck, eski.sayi(), ht]
            && d[24..56].iter().zip(duzen).all(|(a, b)| usize::from(*a) == *b)
            && (!katmanli || [sayi32(64), sayi32(68)] == [K1, K2]),
        "BASLA: {yol} boyutları eğitim ayarlarıyla uyuşmuyor"
    );
    let konum = std::cell::Cell::new(bas);
    let parca = |boy: usize| {
        let o = konum.get();
        konum.set(o + boy);
        &d[o..o + boy]
    };
    let i16lar = |n: usize, bolen: f32| -> Vec<f32> {
        parca(2 * n).chunks_exact(2).map(|x| f32::from(i16::from_le_bytes([x[0], x[1]])) / bolen).collect()
    };
    let i8ler = |n: usize, bolen: f32| -> Vec<f32> { parca(n).iter().map(|&x| f32::from(x as i8) / bolen).collect() };
    let f32ler =
        |n: usize| -> Vec<f32> { parca(4 * n).chunks_exact(4).map(|x| f32::from_le_bytes(x.try_into().unwrap())).collect() };
    let mut koy = |ad: &str, v: Vec<f32>| assert!(w.set(ad, TValue::F32(v)), "BASLA: {ad} boyutu tutmadı");
    let (qa, qb) = (f32::from(QA), f32::from(QB));

    // Taş ağırlıkları: ortak pay (l0f) kovaların ortalaması, kalan kovanın kendisinde; ikisi de ±0,99 sınırının içinde
    let mut l0w = i16lar(768 * nk * h, qa);
    let mut l0f = vec![0f32; 768 * h];
    for (i, f) in l0f.iter_mut().enumerate() {
        let (mut en_az, mut en_cok, mut top) = (f32::MAX, f32::MIN, 0.0);
        for k in 0..nk {
            let x = l0w[k * 768 * h + i];
            (en_az, en_cok, top) = (en_az.min(x), en_cok.max(x), top + x);
        }
        // kalanların hepsi sınıra sığsın: ortak ∈ [en_cok − 0,99, en_az + 0,99]
        let (alt, ust) = ((en_cok - 0.99).max(-0.99), (en_az + 0.99).min(0.99));
        *f = (top / nk as f32).clamp(alt.min(ust), ust);
        for k in 0..nk {
            l0w[k * 768 * h + i] -= *f;
        }
    }
    let tasan = l0w.iter().filter(|x| x.abs() > 0.9901).count();
    koy("l0w", l0w);
    koy("l0f", l0f);
    koy("l0b", i16lar(h, qa));

    // Çıkış katmanları: dosyada kova başta ([kova · çıkış][girdi]), eğiticide çıkış en hızlı değişen eksen. Yeni kova b, eski b / kat'tan
    let kat = nck / eck;
    let kovala = |v: &[f32], cikis: usize, girdi: usize| -> Vec<f32> {
        let mut y = vec![0f32; nck * cikis * girdi];
        for i in 0..girdi {
            for b in 0..nck {
                for j in 0..cikis {
                    y[i * nck * cikis + b * cikis + j] = v[(b / kat * cikis + j) * girdi + i];
                }
            }
        }
        y
    };
    let boz = |v: Vec<f32>, carpan: f32| -> Vec<f32> { v.into_iter().map(|x| x / carpan).collect() };
    if katmanli {
        let k = eck;
        koy("l1w", kovala(&i8ler(k * K1 * h, qb), K1, h));
        koy("l1b", kovala(&f32ler(k * K1), K1, 1));
        koy("l2w", kovala(&f32ler(k * K2 * 2 * K1), K2, 2 * K1));
        koy("l2b", kovala(&f32ler(k * K2), K2, 1));
        koy("l3w", kovala(&boz(f32ler(k * K2), olcek), 1, K2));
        koy("l3b", kovala(&boz(f32ler(k), olcek), 1, 1));
    } else {
        koy("l1w", kovala(&boz(i16lar(eck * 2 * h, qb), olcek), 1, 2 * h));
        let sapma: Vec<f32> = parca(4 * eck)
            .chunks_exact(4)
            .map(|x| i32::from_le_bytes(x.try_into().unwrap()) as f32 / (qa * qb * olcek))
            .collect();
        koy("l1b", kovala(&sapma, 1, 1));
    }

    let eski_t = i8ler(eski.sayi() * ht, qa);
    let mut l0t = vec![0f32; yeni.sayi() * ht];
    let esleme = tehdit::Tehditler::eslesme(&eski, yeni);
    for &(e, y) in &esleme {
        l0t[y * ht..(y + 1) * ht].copy_from_slice(&eski_t[e * ht..(e + 1) * ht]);
    }
    koy("l0t", l0t);
    assert!(konum.get() == d.len(), "BASLA: {yol} boyu tutmadı ({} / {})", konum.get(), d.len());
    eprintln!("BASLA: {yol} ({} tehdit satırı taşındı, sınırı aşan ağırlık {tasan})", esleme.len());
}

/// Her FEN için sıralı tehdit girdi numaraları ve (VK'de) çıkış kovası: sıradaki taraf | rakip [| kova] (motordaki cengine/tehdit-test.c ile aynı biçim)
fn tehdit_yaz(yol: &str) {
    let t = tehditler();
    eprintln!("tehdit sayisi {}", t.sayi());
    let out = std::io::stdout();
    let mut out = std::io::BufWriter::new(out.lock());
    for fen in std::fs::read_to_string(yol).unwrap().lines().map(|l| l.split(';').next().unwrap()) {
        let pos = fen_konumu(fen);
        let (mut a, mut b) = (Vec::new(), Vec::new());
        t.gez(&pos, |x, y| {
            a.push(x);
            b.push(y);
        });
        a.sort_unstable();
        b.sort_unstable();
        for x in &a {
            write!(out, "{x} ").unwrap();
        }
        write!(out, "| ").unwrap();
        for x in &b {
            write!(out, "{x} ").unwrap();
        }
        if vezir_kovasi() {
            write!(out, "| {}", cikis_kovasi(&pos, true)).unwrap();
        }
        writeln!(out).unwrap();
    }
}

/// bullet'in convert_to_bulletformat'ı (orada gizli)
fn donustur(e: &TrainingDataEntry) -> ChessBoard {
    let r = |c| e.pos.pieces_bb(c).bits();
    let t = |pt| e.pos.pieces_bb_color(Color::Black, pt).bits() | e.pos.pieces_bb_color(Color::White, pt).bits();
    let bbs = [
        r(Color::White),
        r(Color::Black),
        t(PieceType::Pawn),
        t(PieceType::Knight),
        t(PieceType::Bishop),
        t(PieceType::Rook),
        t(PieceType::Queen),
        t(PieceType::King),
    ];
    let siyah = e.pos.side_to_move() == Color::Black;
    let sonuc = f32::from(1 + e.result) / 2.0;
    let (puan, sonuc) = if siyah { (-e.score, 1.0 - sonuc) } else { (e.score, sonuc) };
    ChessBoard::from_raw(bbs, usize::from(siyah), puan, sonuc).expect("bozuk binpack")
}

/// bullet'in shuffle'ı
fn karistir(v: &mut [ChessBoard], tohum: u128) {
    let mut r = oorandom::Rand64::new(tohum);
    for i in (0..v.len()).rev() {
        let j = r.rand_range(0..i as u64 + 1) as usize;
        v.swap(i, j);
    }
}

/// Tek iş parçacığında veri hattının her aşamasının hızı (GPU kullanılmaz). Bütün hat: egit ... CPU_OLC=1.
fn cpu_asamalari(yol: &str, en_cok_konum: usize) {
    let sn = std::time::Instant::now;
    let yaz = |ad: &str, n: usize, t: std::time::Instant| {
        let s = t.elapsed().as_secs_f64();
        println!("{ad:<34} {:>7.3} M konum/sn  ({:.0} ns/konum)", n as f64 / s / 1e6, 1e9 * s / n as f64);
    };
    let (t, mut r, mut n, mut gecen) = (sn(), okuyucu(yol), 0, 0);
    while r.has_next() && n < en_cok_konum {
        gecen += usize::from(filtre(&r.next()));
        n += 1;
    }
    yaz("okuma + filtre (okunan)", n, t);
    yaz("okuma + filtre (gecen)", gecen, t);
    let (mut r, mut girisler) = (okuyucu(yol), Vec::new());
    while r.has_next() && girisler.len() < 100_000 {
        girisler.push(r.next());
    }
    let mut ozet = 0u64;
    let t = sn();
    for _ in 0..10 {
        for e in &girisler {
            ozet ^= donustur(e).occ();
        }
    }
    yaz("donusum", 10 * girisler.len(), t);
    for mb in [32usize, 512] {
        let mut v = vec![donustur(&girisler[0]); mb * 1024 * 1024 / size_of::<ChessBoard>()];
        let t = sn();
        karistir(&mut v, 12345);
        yaz(&format!("karma ({mb} MB)"), v.len(), t);
        ozet ^= v[7].occ();
    }
    println!("    ozet {ozet:x}");
    let konumlar = std::cell::RefCell::new(Vec::<ChessBoard>::new());
    let t = sn();
    SfBinpackLoader::new_concat_multiple(&[yol], 64, 1, filtre).read_chunks(0, |x| {
        konumlar.borrow_mut().extend_from_slice(x);
        true
    });
    let konumlar = konumlar.into_inner();
    yaz("okuma + filtre + donusum + karma", konumlar.len(), t);
    for pp in [false, true] {
        let e = Esleyen {
            taslar: ChessBucketsMirrored::new(kovalar()),
            tehditler: Arc::new(tehdit::Tehditler::new(pp, false)),
            en_cok: if pp { EN_COK_TEHDIT_PP } else { EN_COK_TEHDIT },
            vk: vezir_kovasi(),
            ters_olcek: 1.0 / 400.0,
            wdl_orani: 0.25,
        };
        let (mut tas, mut teh, mut ozet) = (0usize, 0usize, 0u64);
        let (mut a, mut b, mut c, mut d) = ([0; 32], [0; 32], [0; EN_COK_TEHDIT_PP], [0; EN_COK_TEHDIT_PP]);
        let t = sn();
        for pos in &konumlar {
            let mut hedef = [0f32];
            e.esle(pos, [&mut a, &mut b, &mut c, &mut d, &mut [0]], &mut hedef);
            ozet = ozet.wrapping_add(c[0] as u64 ^ u64::from(hedef[0].to_bits()));
        }
        yaz(if pp { "girdi esleme (PP=1)" } else { "girdi esleme (PP=0)" }, konumlar.len(), t);
        for pos in &konumlar {
            tas += pos.into_iter().count();
            e.tehditler.gez(pos, |_, _| teh += 1);
        }
        let m = konumlar.len() as f64;
        println!("    ortalama tas {:.1}, tehdit {:.1} (ozet {ozet:x})", tas as f64 / m, teh as f64 / m);
    }
}

fn egit(mimari: &str, ad: &str, superbatch: usize, veri: &[String]) {
    let secim = iyilestirici();
    if mimari == "t" || mimari == "k" {
        let katmanli = mimari == "k";
        return match secim.as_str() {
            "adamw" => egit_tehdit::<adam::AdamW<ExecutionContext>>(ad, superbatch, veri, katmanli),
            "ranger" => egit_tehdit::<ranger::Ranger<ExecutionContext>>(ad, superbatch, veri, katmanli),
            _ => panic!("IYILESTIRICI adamw ya da ranger olmalı ({secim} verildi)"),
        };
    }
    assert!(secim == "adamw", "IYILESTIRICI={secim} yalnız t ve k mimarilerinde var");
    assert!(matches!(mimari, "a" | "b" | "c"), "mimari a, b, c, t ya da k olmalı");
    let b = mimari == "b";
    let h: usize = sayi("H", if mimari == "a" { 512 } else { 1024 });
    let wdl_orani: f32 = sayi("WDL", 0.25);
    let lr0: f32 = sayi("LR", 0.001);
    let eval_scale: f32 = sayi("EVAL_SCALE", 400.0);
    let olcek: f32 = sayi("OLCEK", 1.0);
    let is: usize = sayi("IS", 2);
    let kayit: usize = sayi("KAYIT", 10);
    let devam: usize = sayi("DEVAM", 0);
    eprintln!(
        "mimari {mimari}, H={h}, superbatch={superbatch}, WDL={wdl_orani}, LR={lr0}, EVAL_SCALE={eval_scale}, OLCEK={olcek}, IS={is}"
    );

    let schedule = TrainingSchedule {
        net_id: ad.to_string(),
        eval_scale,
        steps: TrainingSteps {
            batch_size: 16_384,
            batches_per_superbatch: sayi("PARTI", 6104),
            start_superbatch: devam + 1,
            end_superbatch: superbatch,
        },
        wdl_scheduler: wdl::ConstantWDL { value: wdl_orani },
        lr_scheduler: lr::CosineDecayLR {
            initial_lr: lr0,
            final_lr: lr0 * 0.3f32.powi(5),
            final_superbatch: superbatch,
        },
        save_rate: kayit,
    };
    let settings = LocalSettings { threads: 2, test_set: None, output_directory: "checkpoints", batch_queue_size: 32 };
    let yollar: Vec<&str> = veri.iter().map(|s| s.as_str()).collect();
    let loader = SfBinpackLoader::new_concat_multiple(&yollar, 1024, is, filtre);

    let carp = move |_: &_, w: Vec<f32>| w.into_iter().map(|x| x * olcek).collect::<Vec<f32>>();
    if mimari == "c" {
        let duzen = kovalar();
        let nk = get_num_buckets(&duzen);
        eprintln!("şah kovaları: {nk} {duzen:?}");
        let mut trainer = ValueTrainerBuilder::default()
            .dual_perspective()
            .optimiser(AdamW)
            .inputs(ChessBucketsMirrored::new(duzen))
            .output_buckets(MaterialCount::<CIKIS_KOVA>)
            .save_format(&[
                // ortak (kovasız) ağırlık her kovaya eklenir: motor [kova][768][H] bekler
                SavedFormat::id("l0w")
                    .transform(move |store, w| {
                        let ortak = store.get("l0f").values.f32().repeat(nk);
                        w.into_iter().zip(ortak).map(|(a, b)| a + b).collect()
                    })
                    .round()
                    .quantise::<i16>(QA),
                SavedFormat::id("l0b").round().quantise::<i16>(QA),
                SavedFormat::id("l1w").transform(carp).round().quantise::<i16>(QB).transpose(),
                SavedFormat::id("l1b").transform(carp).round().quantise::<i32>(QA as i32 * QB as i32),
            ])
            .loss_fn(|output, target| output.sigmoid().squared_error(target))
            .build(|builder, stm, ntm, kova| {
                let l0f = builder.new_weights("l0f", Shape::new(h, 768), InitSettings::Zeroed);
                let ortak = l0f.repeat(nk);
                let mut l0 = builder.new_affine("l0", 768 * nk, h);
                l0.weights = l0.weights + ortak;
                let l1 = builder.new_affine("l1", 2 * h, CIKIS_KOVA);
                let us = l0.forward(stm).screlu();
                let them = l0.forward(ntm).screlu();
                l1.forward(us.concat(them)).select(kova)
            });
        // iki ağırlık toplanınca da int16 sınırında kalsın (|l0w + l0f| ≤ 1,98)
        let siki = AdamWParams { max_weight: 0.99, min_weight: -0.99, ..Default::default() };
        trainer.optimiser.set_params_for_weight("l0w", siki);
        trainer.optimiser.set_params_for_weight("l0f", siki);
        let dene_kayit: usize = sayi("DENE_KAYIT", 0);
        if dene_kayit > 0 {
            trainer.load_from_checkpoint(&format!("checkpoints/{ad}-{dene_kayit}"));
        } else {
            if devam > 0 {
                trainer.load_from_checkpoint(&format!("checkpoints/{ad}-{devam}"));
            }
            trainer.run(&schedule, &settings, &loader);
        }
        if let Ok(yol) = env::var("DENE") {
            // satır başı FEN ("ornek" çıktısı da olur: FEN;puan;sonuç)
            let metin = std::fs::read_to_string(&yol).expect("DENE dosyası okunamadı");
            for fen in metin.lines().map(|l| l.split(';').next().unwrap_or("").trim()).filter(|f| !f.is_empty()) {
                let ham = trainer.eval(&format!("{fen} | 0 | 0.5"));
                println!("{fen}\t{:.1}", ham * 154.0);
            }
        }
        if dene_kayit > 0 {
            cevir(mimari, h, &format!("checkpoints/{ad}-{dene_kayit}"), &format!("{ad}-{dene_kayit}.nnue"));
            return;
        }
    } else if !b {
        let mut trainer = ValueTrainerBuilder::default()
            .dual_perspective()
            .optimiser(AdamW)
            .inputs(Chess768)
            .save_format(&[
                SavedFormat::id("l0w").round().quantise::<i16>(QA),
                SavedFormat::id("l0b").round().quantise::<i16>(QA),
                SavedFormat::id("l1w").transform(carp).round().quantise::<i16>(QB),
                SavedFormat::id("l1b").transform(carp).round().quantise::<i32>(QA as i32 * QB as i32),
            ])
            .loss_fn(|output, target| output.sigmoid().squared_error(target))
            .build(|builder, stm, ntm| {
                let l0 = builder.new_affine("l0", 768, h);
                let l1 = builder.new_affine("l1", 2 * h, 1);
                let us = l0.forward(stm).crelu();
                let them = l0.forward(ntm).crelu();
                l1.forward(us.concat(them))
            });
        if devam > 0 {
            trainer.load_from_checkpoint(&format!("checkpoints/{ad}-{devam}"));
        }
        trainer.run(&schedule, &settings, &loader);
    } else {
        let mut trainer = ValueTrainerBuilder::default()
            .dual_perspective()
            .optimiser(AdamW)
            .inputs(Chess768)
            .output_buckets(MaterialCount::<CIKIS_KOVA>)
            .save_format(&[
                SavedFormat::id("l0w").round().quantise::<i16>(QA),
                SavedFormat::id("l0b").round().quantise::<i16>(QA),
                // motor kova başına 2H ağırlığı art arda bekler: [kova][2H]
                SavedFormat::id("l1w").transform(carp).round().quantise::<i16>(QB).transpose(),
                SavedFormat::id("l1b").transform(carp).round().quantise::<i32>(QA as i32 * QB as i32),
            ])
            .loss_fn(|output, target| output.sigmoid().squared_error(target))
            .build(|builder, stm, ntm, kova| {
                let l0 = builder.new_affine("l0", 768, h);
                let l1 = builder.new_affine("l1", 2 * h, CIKIS_KOVA);
                let us = l0.forward(stm).screlu();
                let them = l0.forward(ntm).screlu();
                l1.forward(us.concat(them)).select(kova)
            });
        if devam > 0 {
            trainer.load_from_checkpoint(&format!("checkpoints/{ad}-{devam}"));
        }
        trainer.run(&schedule, &settings, &loader);
    }

    // Son kaydı motorun ağ dosyasına çevir
    cevir(mimari, h, &format!("checkpoints/{ad}-{superbatch}"), &format!("{ad}.nnue"));
}

/// bullet kontrol noktasındaki quantised.bin'i motorun ağ dosyasına ("CVN1", "CVN3"–"CVN7") çevirir.
fn cevir(mimari: &str, h: usize, kayit_dizini: &str, cikis: &str) {
    let q = std::fs::read(format!("{kayit_dizini}/quantised.bin")).expect("quantised.bin bulunamadı");
    let duzen = kovalar();
    let nk = if matches!(mimari, "c" | "t" | "k") { get_num_buckets(&duzen) } else { 1 };
    let ozellik = ozellikler();
    let ck = if ozellik & 2 != 0 && matches!(mimari, "t" | "k") { 4 * CIKIS_KOVA } else { CIKIS_KOVA };
    let (nt, ht) = match mimari {
        "t" => (tehditler().sayi(), sayi("HT", h)),
        "k" => (tehditler().sayi(), sayi("HT", h / 2)),
        _ => (0, 0),
    };
    let govde = match mimari {
        "a" => 2 * (768 * h + h + 2 * h) + 4,
        "k" => 2 * (768 * nk * h + h) + ck * (K1 * h + 4 * (K1 + 2 * K1 * K2 + 2 * K2 + 1)) + nt * ht,
        _ => 2 * (768 * nk * h + h + 2 * h * ck) + 4 * ck + nt * ht,
    };
    assert!(q.len() >= govde, "quantised.bin beklenenden kısa ({} < {govde})", q.len());
    let mut dosya = Vec::new();
    if mimari == "t" || mimari == "k" {
        // "CVN5": CVN4 başlığı + int32 tehdit sayısı + int32 HT; tehdit ağırlıkları (int8) en sonda
        // "CVN6": aktivasyon 2, CVN5 başlığından sonra int32 K1, int32 K2, 56 bayt boş; çıkış katmanları cengine/katman.h'de
        // "CVN7": CVN6 başlığı (t'de K1 = K2 = 0), boşluğun ilk int32'si özellikler (1 piyon çiftleri, 2 vezirli çıkış kovası, 4 50 hamle sayacı)
        let k = mimari == "k";
        dosya.extend_from_slice(if ozellik != 0 { b"CVN7" } else if k { b"CVN6" } else { b"CVN5" });
        for v in [h as i32, nk as i32, 1, ck as i32, if mimari == "k" { 2 } else { 1 }] {
            dosya.extend_from_slice(&v.to_le_bytes());
        }
        dosya.extend(duzen.iter().map(|&k| k as u8));
        dosya.extend_from_slice(&(nt as i32).to_le_bytes());
        dosya.extend_from_slice(&(ht as i32).to_le_bytes());
        if k || ozellik != 0 {
            dosya.extend_from_slice(&(if k { K1 as i32 } else { 0 }).to_le_bytes());
            dosya.extend_from_slice(&(if k { K2 as i32 } else { 0 }).to_le_bytes());
            dosya.extend_from_slice(&ozellik.to_le_bytes());
            dosya.extend_from_slice(&[0u8; 52]);
        }
    } else if mimari == "c" {
        // "CVN4": int32 H, int32 şah kovası, int32 ayna (1), int32 çıkış kovası, int32 aktivasyon (1), uint8 düzen[32]
        dosya.extend_from_slice(b"CVN4");
        for v in [h as i32, nk as i32, 1, CIKIS_KOVA as i32, 1] {
            dosya.extend_from_slice(&v.to_le_bytes());
        }
        dosya.extend(duzen.iter().map(|&k| k as u8));
    } else if mimari == "b" {
        // "CVN3": int32 H, int32 şah kovası (1), int32 ayna (0), int32 çıkış kovası, int32 aktivasyon (1 = SCReLU)
        dosya.extend_from_slice(b"CVN3");
        for v in [h as i32, 1, 0, CIKIS_KOVA as i32, 1] {
            dosya.extend_from_slice(&v.to_le_bytes());
        }
    } else {
        dosya.extend_from_slice(b"CVN1");
        dosya.extend_from_slice(&(h as i32).to_le_bytes());
    }
    dosya.extend_from_slice(&q[..govde]);
    std::fs::write(cikis, &dosya).unwrap();
    eprintln!("yazıldı: {cikis} ({} bayt)", dosya.len());
}

fn main() {
    let a: Vec<String> = env::args().collect();
    match a.get(1).map(|s| s.as_str()) {
        Some("egit") if a.len() >= 6 => egit(&a[2], &a[3], a[4].parse().expect("superbatch sayı olmalı"), &a[5..]),
        Some("ornek") if a.len() >= 4 => ornek(&a[2], a[3].parse().unwrap(), a.get(4).and_then(|s| s.parse().ok()).unwrap_or(1)),
        Some("cevir") if a.len() >= 5 => {
            assert!(matches!(a[2].as_str(), "a" | "b" | "c" | "t" | "k"), "mimari a, b, c, t ya da k olmalı");
            cevir(&a[2], sayi("H", if a[2] == "a" { 512 } else { 1024 }), &a[3], &a[4])
        }
        Some("tehdit") if a.len() >= 3 => tehdit_yaz(&a[2]),
        Some("cpuolc") if a.len() >= 3 => cpu_asamalari(&a[2], a.get(3).and_then(|s| s.parse().ok()).unwrap_or(3_000_000)),
        Some("say") if a.len() >= 3 => say(&a[2], a.get(3).and_then(|s| s.parse().ok()).unwrap_or(u64::MAX)),
        _ => {
            eprintln!("kullanım:\n  vezir-egit egit <a|b|c|t|k> <ad> <superbatch> <veri.binpack>...\n  vezir-egit ornek <veri.binpack> <adet> [atla]\n  vezir-egit say <veri.binpack> [en_cok]\n  vezir-egit cpuolc <veri.binpack> [en_cok]\n  vezir-egit cevir <a|b|c|t|k> <kayit_dizini> <cikis.nnue>");
            std::process::exit(2);
        }
    }
}

#[cfg(test)]
mod testler {
    use super::*;

    #[test]
    fn isinma_sabit_dusus() {
        let l = IsinmaSabitDusus { ust: 4e-4, alt: 1e-6, isinma: 2, sabit: 72, son: 120, parti: 100 };
        assert!((l.lr(0, 2) - 2e-4).abs() < 1e-9 && l.lr(0, 1) > 0.0);
        assert!(l.lr(0, 3) == 4e-4 && l.lr(99, 72) == 4e-4);
        assert!((l.lr(0, 97) - (1e-6 + 0.5 * (4e-4 - 1e-6))).abs() < 1e-8);
        assert!(l.lr(99, 120) < 2e-6);
        let mut onceki = f32::MAX;
        for t in 7200..12000 {
            let x = l.lr(t % 100, t / 100 + 1);
            assert!(x <= onceki);
            onceki = x;
        }
    }

    #[test]
    fn piyon_cifti_eslesmesi() {
        let (e, y) = (tehdit::Tehditler::new(false, false), tehdit::Tehditler::new(true, false));
        assert!(e.sayi() == 53564 && y.sayi() == 54800);
        let l = tehdit::Tehditler::eslesme(&e, &y);
        let tek = |f: fn(&(usize, usize)) -> usize| l.iter().map(f).collect::<std::collections::HashSet<_>>().len();
        assert!(tek(|x| x.0) == l.len() && tek(|x| x.1) == l.len());
    }

    #[test]
    fn r50_satirlari() {
        assert!([0, 13, 14, 23, 24, 83, 84, 100, 255].map(tehdit::r50_kova) == [0, 0, 1, 1, 2, 7, 8, 8, 8]);
        for (epp, er, pp) in [(false, false, false), (false, false, true), (true, false, true), (true, true, true)] {
            let (e, y) = (tehdit::Tehditler::new(epp, er), tehdit::Tehditler::new(pp, true));
            let taban = if pp { 54800 } else { 53564 };
            assert!(y.sayi() == taban + 8);
            let l = tehdit::Tehditler::eslesme(&e, &y);
            let tek = |f: fn(&(usize, usize)) -> usize| l.iter().map(f).collect::<std::collections::HashSet<_>>().len();
            assert!(tek(|x| x.0) == l.len() && tek(|x| x.1) == l.len());
            assert!(epp != pp || l.len() == e.sayi()); // aynı düzenden hiçbir satır kaybolmaz
            assert!(l.iter().all(|x| (x.1 >= taban) == (er && x.0 >= taban)));
            let fen = |s| fen_konumu(&format!("r3k3/pp3p2/8/3Pp3/8/8/PP3PPP/R3K2R b KQq - {s} 40"));
            let say = |s| {
                let mut v = Vec::new();
                y.gez(&fen(s), |a, b| v.push((a, b)));
                v
            };
            let (az, cok) = (say(13), say(37));
            assert!(cok[..az.len()] == az && cok[az.len()..] == [0, 1, 2].map(|i| (taban + i, taban + i)));
        }
    }

    /// Yazılan binpack'ten okunan konumlar: zincirli hamlelerde sayaç, puan ve sonuç FEN'den kurulanla aynı
    #[test]
    fn sayacli_okuyucu() {
        use sfbinpack::chess::{coords::Square, r#move::Move, position::Position};
        // iki taraf da kalesini gidip getirir (sayaç 5'ten 65'e çıkar), 60. hamlede bir piyon sürülür (sayaç sıfırlanır)
        let mut p = Position::from_fen("r3k3/p7/8/8/8/8/7P/4K2R w - - 5 30").unwrap();
        let kare = |s: &str| Square::new(u32::from(s.as_bytes()[0] - b'a') + 8 * u32::from(s.as_bytes()[1] - b'1'));
        let mut l = Vec::new();
        for i in 0..90 {
            let kale = |a: &str| p.piece_at(kare(a)).piece_type() == PieceType::Rook;
            let h = match i {
                60 => "h2h3",
                _ if i % 2 == 0 => if kale("h1") { "h1g1" } else { "g1h1" },
                _ => if kale("a8") { "a8b8" } else { "b8a8" },
            };
            let mv = Move::normal(kare(&h[..2]), kare(&h[2..]));
            l.push(TrainingDataEntry { pos: p, mv, score: 7 * i as i16 - 100, ply: p.ply(), result: if i % 2 == 0 { 1 } else { -1 } });
            p.do_move(mv);
        }
        let yol = env::temp_dir().join(format!("vezir-r50-{}.binpack", std::process::id()));
        let mut w = sfbinpack::CompressedTrainingDataEntryWriter::new(File::create(&yol).unwrap()).unwrap();
        l.iter().for_each(|e| w.write_entry(e).unwrap());
        drop(w);
        let mut beklenen: Vec<_> = l
            .iter()
            .map(|e| {
                let mut k = fen_konumu(&e.pos.fen().unwrap());
                (k.score, k.result) = (e.score, (e.result + 1) as u8);
                k
            })
            .collect();
        let o = okuyucu::SayacliOkuyucu::new(&[yol.to_str().unwrap().to_string()], 1, 2, |_: &TrainingDataEntry| true);
        let mut gelen = Vec::new();
        o.read_chunks(0, |k| {
            gelen.extend_from_slice(k);
            true
        });
        std::fs::remove_file(&yol).unwrap();
        let sirala = |v: &mut Vec<ChessBoard>| {
            v.sort_by_key(|k| (k.score, k.extra[0]));
            v.dedup();
        };
        sirala(&mut beklenen);
        sirala(&mut gelen);
        assert!(beklenen.len() == 90 && beklenen.iter().any(|k| k.extra[0] == 65) && gelen == beklenen);
    }

    #[test]
    fn siralama_yiginlari_korur() {
        #[derive(Clone)]
        struct Parcali(Vec<ChessBoard>);
        impl DataReader<ChessBoard> for Parcali {
            fn read_chunks<F: FnMut(&[ChessBoard]) -> bool>(&self, _: usize, mut f: F) {
                // düzensiz boylarda parçalar
                let (mut kalan, mut n) = (&self.0[..], 1);
                while !kalan.is_empty() {
                    let (a, b) = kalan.split_at(n.min(kalan.len()));
                    if f(a) {
                        return;
                    }
                    (kalan, n) = (b, n * 7 % 523 + 1);
                }
            }
        }
        let konumlar: Vec<ChessBoard> = (0..5000i32)
            .map(|i| {
                let (sah, piyon) = (i * 7 % 64, 8 + i * 13 % 48);
                let mut bb = [0u64; 8];
                (bb[0], bb[7], bb[2]) = (1 << sah, 1 << sah | 1 << (sah ^ 63), 0);
                bb[1] = 1 << (sah ^ 63);
                if (bb[0] | bb[1]) >> piyon & 1 == 0 {
                    bb[0] |= 1 << piyon;
                    bb[2] |= 1 << piyon;
                }
                ChessBoard::from_raw(bb, 0, i as i16, 0.5).unwrap()
            })
            .collect();
        let duzen = VARSAYILAN_KOVALAR;
        let (mut kac, mut degisen) = (0, false);
        Sirali { ic: Parcali(konumlar.clone()), yigin: 256, duzen }.read_chunks(0, |y| {
            assert!(y.len() == 256 && y.is_sorted_by_key(|p| sira_anahtari(p, &duzen)));
            let mut no: Vec<i16> = y.iter().map(|p| p.score).collect();
            degisen |= !no.is_sorted();
            no.sort_unstable();
            assert!(no.iter().enumerate().all(|(i, &x)| x as usize == kac * 256 + i));
            kac += 1;
            false
        });
        assert!(kac == 5000 / 256 && degisen);
    }

    #[test]
    fn tas_dengesi() {
        // açılışı fazla, oyun sonu az bir dağılım
        let mut d = [0u64; 33];
        (2..=32).for_each(|n| d[n] = 1000 + 400 * n as u64);
        for kabul in [0.4, 0.6, 0.9] {
            let t = denge_tablosu(&d, kabul);
            assert!(t.iter().all(|&p| (0.0..=1.0).contains(&p)));
            let (kalan, top) = (2..=32).fold((0.0, 0.0), |(a, b), n| (a + f64::from(t[n]) * d[n] as f64, b + d[n] as f64));
            assert!((kalan / top - kabul).abs() < 1e-3, "{kabul}: {}", kalan / top);
        }
        assert!(istenen_siklik(0) == 0.0 && istenen_siklik(16) == 1.0 && istenen_siklik(32) == 0.75 && (istenen_siklik(12) - 0.725).abs() < 1e-9);
        // kırpılmayan yerlerde sonuç tam istenen sıklıkta
        let t = denge_tablosu(&d, 0.4);
        let y = |n: usize| f64::from(t[n]) * d[n] as f64 / istenen_siklik(n);
        assert!((y(20) / y(30) - 1.0).abs() < 1e-3);
    }

    #[test]
    fn seyreltme_orani() {
        let mut e = TrainingDataEntry { pos: Default::default(), mv: Default::default(), score: 1001, ply: 20, result: 0 };
        let n = (0..200_000).filter(|_| seyrelt(&e, 1000, 0.7)).count();
        assert!((59_000..61_000).contains(&n), "{n}");
        e.score = -1000;
        assert!((0..1000).all(|_| seyrelt(&e, 1000, 0.7)));
    }
}
