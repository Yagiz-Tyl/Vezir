//! Vezir ağ eğiticisi (bullet, GPU). Stockfish biçimli .binpack verisinden Vezir'in ağ dosyasını üretir.
//!
//!   vezir-egit egit <mimari> <ad> <superbatch> <veri1.binpack> [veri2.binpack ...]
//!       mimari: a  = (768 → H) × 2 → CReLU → 1          (CVN1, motorun bugünkü biçimi; H varsayılan 512)
//!               b  = (768 → H) × 2 → SCReLU → 8 çıkış kovası (CVN3; H varsayılan 1024)
//!       Ortam değişkenleri: H, WDL (sonucun ağırlığı, varsayılan 0.25), LR (0.001), EVAL_SCALE (400),
//!       OLCEK (çıkış katmanını çarpar, puan ölçeğini motora uydurmak için; varsayılan 1.0),
//!       IS (veri okuma iş parçacığı, varsayılan 2), KAYIT (kaç superbatch'te bir kayıt, varsayılan 10),
//!       DEVAM=N (checkpoints/<ad>-N kaydından sürdür, N+1. superbatch'ten devam; aynı ayarlarla).
//!       Bir superbatch = 6104 × 16384 ≈ 100 M konum.
//!   vezir-egit ornek <veri.binpack> <adet> [atla]   → "FEN;puan;sonuç" satırları (filtreden geçenler, sıradaki taraf açısından)
//!   vezir-egit say <veri.binpack> [en_cok]          → toplam ve filtreden geçen konum sayısı
//!   vezir-egit cevir <a|b> <kayit_dizini> <cikis.nnue>  → bir kontrol noktasını motorun ağ dosyasına çevirir (H ortamdan)
//!
//! Ağ dosyası biçimleri motorun cengine/nnue.h dosyasındakiyle aynıdır.

use std::{env, fs::File, io::Write};

use bullet_lib::{
    game::{inputs::Chess768, outputs::MaterialCount},
    nn::optimiser::AdamW,
    trainer::{
        save::SavedFormat,
        schedule::{TrainingSchedule, TrainingSteps, lr, wdl},
        settings::LocalSettings,
    },
    value::{
        ValueTrainerBuilder,
        loader::sfbinpack::{MoveType, PieceType, SfBinpackLoader, TrainingDataEntry},
    },
};
use sfbinpack::CompressedTrainingDataEntryReader;

const QA: i16 = 255;
const QB: i16 = 64;
const CIKIS_KOVA: usize = 8;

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

fn egit(mimari: &str, ad: &str, superbatch: usize, veri: &[String]) {
    let b = mimari == "b";
    let h: usize = sayi("H", if b { 1024 } else { 512 });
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
            batches_per_superbatch: 6104,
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
    if !b {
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
    cevir(b, h, &format!("checkpoints/{ad}-{superbatch}"), &format!("{ad}.nnue"));
}

/// bullet kontrol noktasındaki quantised.bin'i motorun ağ dosyasına ("CVN1" ya da "CVN3") çevirir.
fn cevir(b: bool, h: usize, kayit_dizini: &str, cikis: &str) {
    let q = std::fs::read(format!("{kayit_dizini}/quantised.bin")).expect("quantised.bin bulunamadı");
    let govde = if b { 2 * (768 * h + h + 2 * h * CIKIS_KOVA) + 4 * CIKIS_KOVA } else { 2 * (768 * h + h + 2 * h) + 4 };
    assert!(q.len() >= govde, "quantised.bin beklenenden kısa ({} < {govde})", q.len());
    let mut dosya = Vec::new();
    if b {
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
            let b = a[2] == "b";
            cevir(b, sayi("H", if b { 1024 } else { 512 }), &a[3], &a[4])
        }
        Some("say") if a.len() >= 3 => say(&a[2], a.get(3).and_then(|s| s.parse().ok()).unwrap_or(u64::MAX)),
        _ => {
            eprintln!("kullanım:\n  vezir-egit egit <a|b> <ad> <superbatch> <veri.binpack>...\n  vezir-egit ornek <veri.binpack> <adet> [atla]\n  vezir-egit say <veri.binpack> [en_cok]\n  vezir-egit cevir <a|b> <kayit_dizini> <cikis.nnue>");
            std::process::exit(2);
        }
    }
}
