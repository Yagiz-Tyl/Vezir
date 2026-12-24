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
//!       t ve k'de superbatch 0 verilirse eğitim yapılmaz: rastgele başlangıç ağı yazılır (uzun eğitimden önce uyum denetimi).
//!       DENE_KAYIT=N ile eğitim yapılmaz: checkpoints/<ad>-N yüklenir, DENE değerleri yazılır, <ad>-N.nnue üretilir
//!       (motorun UCI "eval" komutuyla karşılaştırma: tools/bullet-egitim/dene-karsilastir.ps1).
//!   vezir-egit ornek <veri.binpack> <adet> [atla]   → "FEN;puan;sonuç" satırları (filtreden geçenler, sıradaki taraf açısından)
//!   vezir-egit say <veri.binpack> [en_cok]          → toplam ve filtreden geçen konum sayısı
//!   vezir-egit tehdit <fen_dosyasi>                 → her FEN için tehdit girdi numaraları (motorla karşılaştırmak için)
//!   vezir-egit cevir <a|b|c|t> <kayit_dizini> <cikis.nnue>  → bir kontrol noktasını motorun ağ dosyasına çevirir
//!       (H, HT ve c/t için KOVALAR ortamdan; eğitimdekiyle aynı olmalı)
//!
//! Ağ dosyası biçimleri motorun cengine/nnue.h dosyasındakiyle aynıdır.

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
        loader::sfbinpack::{MoveType, PieceType, SfBinpackLoader, TrainingDataEntry},
    },
};
use bullet_trainer::{
    model::{ModelDefinition, ModelEvaluator, ModelInputs, ModelInputsMapper, ModelWeights},
    optimiser::{Optimiser, OptimiserState, adam, ranger},
    reader::ReadMapLoader,
    run::{self, DefaultDevice, HostPool},
};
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

fn say(yol: &str, en_cok: u64) {
    let mut r = okuyucu(yol);
    let (mut top, mut gecen) = (0u64, 0u64);
    while r.has_next() && top < en_cok {
        let e = r.next();
        top += 1;
        if filtre(&e) {
            gecen += 1;
        }
        if top % 100_000_000 == 0 {
            eprintln!("{} M konum okundu, {} M filtreden geçti", top / 1_000_000, gecen / 1_000_000);
        }
    }
    println!("toplam {top}, filtreden gecen {gecen} (%{:.1})", 100.0 * gecen as f64 / top.max(1) as f64);
}

/// Bir konumda aynı anda etkin olabilecek tehdit sayısının üst sınırı (aşan konumda fazlası atılır; veride görülen en
/// büyük değer bunun çok altında)
const EN_COK_TEHDIT: usize = 96;

/// t ve k eğitiminde seçilebilen iyileştiriciler (IYILESTIRICI ortam değişkeni)
trait Iyilestirici: OptimiserState<ExecutionContext> {
    const AD: &'static str;
    /// ağırlıkları [-sinir, sinir] aralığında kırpan ayar (diğer alanlar varsayılan)
    fn sinirli(sinir: f32) -> Self::Params;
}

impl Iyilestirici for adam::AdamW<ExecutionContext> {
    const AD: &'static str = "adamw";
    fn sinirli(sinir: f32) -> Self::Params {
        AdamWParams { max_weight: sinir, min_weight: -sinir, ..Default::default() }
    }
}

impl Iyilestirici for ranger::Ranger<ExecutionContext> {
    const AD: &'static str = "ranger";
    fn sinirli(sinir: f32) -> Self::Params {
        ranger::RangerParams { max_weight: sinir, min_weight: -sinir, ..Default::default() }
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
    let tehditler = Arc::new(tehdit::Tehditler::new());
    let nt = tehditler.sayi();
    eprintln!(
        "mimari {}, H={h}, HT={ht}, tehdit={nt}, superbatch={superbatch}, WDL={wdl_orani}, LR={lr0}, EVAL_SCALE={eval_scale}, OLCEK={olcek}, IS={is}, ESLEME={esleme}, IYILESTIRICI={}, SEYREK={seyrek}",
        if katmanli { "k" } else { "t" },
        O::AD
    );
    eprintln!("şah kovaları: {nk} {duzen:?}");
    let dene_kayit: usize = sayi("DENE_KAYIT", 0);
    if devam > 0 && dene_kayit == 0 {
        kayit_denetle::<O>(&format!("checkpoints/{ad}-{devam}"));
    }

    let taslar = ChessBucketsMirrored::new(duzen);
    let girdiler = ModelInputs::default()
        .add_sparse("stm", (768 * nk, 1), 32)
        .add_sparse("ntm", (768 * nk, 1), 32)
        .add_sparse("stm_tehdit", (nt, 1), EN_COK_TEHDIT)
        .add_sparse("ntm_tehdit", (nt, 1), EN_COK_TEHDIT)
        .add_sparse("kova", (CIKIS_KOVA, 1), 1)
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
            let l1 = builder.new_affine("l1", h, CIKIS_KOVA * K1);
            let l2 = builder.new_affine("l2", 2 * K1, CIKIS_KOVA * K2);
            let l3 = builder.new_affine("l3", K2, CIKIS_KOVA);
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
        let l1 = builder.new_affine("l1", 2 * h, CIKIS_KOVA);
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
        let tehditler = tehditler.clone();
        let ters_olcek = 1.0 / eval_scale;
        ModelInputsMapper::build(&girdiler, move |pos: &ChessBoard, _, (((((stm, ntm), stm_t), ntm_t), kova), hedef)| {
            let mut n = 0;
            taslar.map_features(pos, |a, b| {
                stm[n] = a as i32;
                ntm[n] = b as i32;
                n += 1;
            });
            if n < stm.len() {
                stm[n] = -1;
                ntm[n] = -1;
            }
            let mut n = 0;
            tehditler.gez(pos, |a, b| {
                if n < EN_COK_TEHDIT {
                    stm_t[n] = a as i32;
                    ntm_t[n] = b as i32;
                    n += 1;
                }
            });
            if n < EN_COK_TEHDIT {
                stm_t[n] = -1;
                ntm_t[n] = -1;
            }
            kova[0] = i32::from(MaterialCount::<CIKIS_KOVA>.bucket(pos));
            let puan = 1.0 / (1.0 + (-ters_olcek * f32::from(pos.score)).exp());
            let sonuc = f32::from(pos.result) / 2.0;
            hedef[0] = wdl_orani * sonuc + (1.0 - wdl_orani) * puan;
        })
    };

    let cihaz = DefaultDevice::new(0).unwrap();
    let agirliklar = ModelWeights::new(&tanim, 198273612);
    let mut egitici = Optimiser::<_, O>::new(tanim, agirliklar, cihaz.clone(), Default::default()).unwrap();
    // Sınırlar: AdamW kırpmayı kendi adımında, Ranger içteki RAdam adımında yapar (Lookahead sınır içindeki iki
    // ağırlığın ortalamasını alır, dışarı çıkamaz). Burada ayarlanmayanlar iki durumda da varsayılan ±1,98.
    let siki = O::sinirli(0.99);
    egitici.set_params_for_weight("l0w", siki.clone());
    egitici.set_params_for_weight("l0f", siki);
    let i8_sinir = 127.0 / f32::from(QA);
    egitici.set_params_for_weight("l0t", O::sinirli(i8_sinir));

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
        // eğitimsiz ağ: uzun eğitimden önce eğitici ↔ motor uyumunu denemek için (DENE ile birlikte)
        save_to_checkpoint(&mut egitici, &bicim, &format!("checkpoints/{ad}-0"));
        kayit_damgala::<O>(&format!("checkpoints/{ad}-0"));
    } else if dene_kayit == 0 {
        let _ = std::fs::create_dir("checkpoints");
        let yollar: Vec<&str> = veri.iter().map(|s| s.as_str()).collect();
        let okuyucu = SfBinpackLoader::new_concat_multiple(&yollar, 1024, is, filtre);
        let plan = run::TrainingSchedule {
            steps: TrainingSteps {
                batch_size: 16_384,
                batches_per_superbatch: sayi("PARTI", 6104),
                start_superbatch: devam + 1,
                end_superbatch: superbatch,
            },
            log_rate: 128,
            lr_schedule: lr::CosineDecayLR {
                initial_lr: lr0,
                final_lr: lr0 * 0.3f32.powi(5),
                final_superbatch: superbatch,
            }
            .boxed(),
            track_grad_norms: false,
        };
        run::train(
            &mut egitici,
            plan,
            ReadMapLoader::new(okuyucu, esleyici.clone(), esleme),
            |_, _, _| {},
            |egitici, adim| {
                let sb = adim.superbatch();
                if sb.is_multiple_of(kayit) || sb == adim.final_superbatch() {
                    save_to_checkpoint(egitici, &bicim, &format!("checkpoints/{ad}-{sb}"));
                    kayit_damgala::<O>(&format!("checkpoints/{ad}-{sb}"));
                    println!("Saved [{ad}-{sb}]");
                }
            },
        )
        .unwrap();
    }

    if let Ok(yol) = env::var("DENE") {
        let mut olcucu = ModelEvaluator::new(egitici.definition(), cihaz.clone()).unwrap();
        olcucu.load_device_weights(egitici.weights()).unwrap();
        let havuz = HostPool::new(cihaz.clone());
        let metin = std::fs::read_to_string(&yol).expect("DENE dosyası okunamadı");
        for fen in metin.lines().map(|l| l.split(';').next().unwrap_or("").trim()).filter(|f| !f.is_empty()) {
            let pos: ChessBoard = format!("{fen} | 0 | 0.5").parse().unwrap();
            let girdi = esleyici.map(&havuz, &[pos], Default::default(), 1).unwrap().to_device(&cihaz).unwrap();
            let cikti = olcucu.evaluate(&girdi).unwrap().get("output").unwrap().to_host().unwrap();
            println!("{fen}\t{:.1}", cikti.f32()[0] * 154.0);
        }
    }
    let son = if dene_kayit > 0 { dene_kayit } else { superbatch };
    let cikis = if dene_kayit > 0 { format!("{ad}-{dene_kayit}.nnue") } else { format!("{ad}.nnue") };
    cevir(if katmanli { "k" } else { "t" }, h, &format!("checkpoints/{ad}-{son}"), &cikis);
}

/// Her FEN için sıralı tehdit girdi numaraları: sıradaki taraf | rakip (motordaki cengine/tehdit-test.c ile aynı biçim)
fn tehdit_yaz(yol: &str) {
    let t = tehdit::Tehditler::new();
    eprintln!("tehdit sayisi {}", t.sayi());
    let out = std::io::stdout();
    let mut out = std::io::BufWriter::new(out.lock());
    for fen in std::fs::read_to_string(yol).unwrap().lines().map(|l| l.split(';').next().unwrap()) {
        let pos: ChessBoard = format!("{fen} | 0 | 0.5").parse().unwrap();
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
        writeln!(out).unwrap();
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

/// bullet kontrol noktasındaki quantised.bin'i motorun ağ dosyasına ("CVN1", "CVN3"–"CVN6") çevirir.
fn cevir(mimari: &str, h: usize, kayit_dizini: &str, cikis: &str) {
    let q = std::fs::read(format!("{kayit_dizini}/quantised.bin")).expect("quantised.bin bulunamadı");
    let duzen = kovalar();
    let nk = if matches!(mimari, "c" | "t" | "k") { get_num_buckets(&duzen) } else { 1 };
    let (nt, ht) = match mimari {
        "t" => (tehdit::Tehditler::new().sayi(), sayi("HT", h)),
        "k" => (tehdit::Tehditler::new().sayi(), sayi("HT", h / 2)),
        _ => (0, 0),
    };
    let govde = match mimari {
        "a" => 2 * (768 * h + h + 2 * h) + 4,
        "k" => 2 * (768 * nk * h + h) + CIKIS_KOVA * (K1 * h + 4 * (K1 + 2 * K1 * K2 + 2 * K2 + 1)) + nt * ht,
        _ => 2 * (768 * nk * h + h + 2 * h * CIKIS_KOVA) + 4 * CIKIS_KOVA + nt * ht,
    };
    assert!(q.len() >= govde, "quantised.bin beklenenden kısa ({} < {govde})", q.len());
    let mut dosya = Vec::new();
    if mimari == "t" || mimari == "k" {
        // "CVN5": CVN4 başlığı + int32 tehdit sayısı + int32 HT; tehdit ağırlıkları (int8) en sonda
        // "CVN6": aktivasyon 2, CVN5 başlığından sonra int32 K1, int32 K2, 56 bayt boş; çıkış katmanları cengine/katman.h'de
        dosya.extend_from_slice(if mimari == "k" { b"CVN6" } else { b"CVN5" });
        for v in [h as i32, nk as i32, 1, CIKIS_KOVA as i32, if mimari == "k" { 2 } else { 1 }] {
            dosya.extend_from_slice(&v.to_le_bytes());
        }
        dosya.extend(duzen.iter().map(|&k| k as u8));
        dosya.extend_from_slice(&(nt as i32).to_le_bytes());
        dosya.extend_from_slice(&(ht as i32).to_le_bytes());
        if mimari == "k" {
            dosya.extend_from_slice(&(K1 as i32).to_le_bytes());
            dosya.extend_from_slice(&(K2 as i32).to_le_bytes());
            dosya.extend_from_slice(&[0u8; 56]);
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
        Some("say") if a.len() >= 3 => say(&a[2], a.get(3).and_then(|s| s.parse().ok()).unwrap_or(u64::MAX)),
        _ => {
            eprintln!("kullanım:\n  vezir-egit egit <a|b|c|t|k> <ad> <superbatch> <veri.binpack>...\n  vezir-egit ornek <veri.binpack> <adet> [atla]\n  vezir-egit say <veri.binpack> [en_cok]\n  vezir-egit cevir <a|b|c|t|k> <kayit_dizini> <cikis.nnue>");
            std::process::exit(2);
        }
    }
}
