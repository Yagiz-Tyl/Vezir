//! 50 hamle sayacını (R50=1) da taşıyan binpack okuyucusu. bullet'inki sayacı konuma koymaz; burada ChessBoard'un boş duran
//! `extra` baytlarının ilkine yazılır. Düzen bullet'inkiyle aynı: dosyalar sırayla ve baştan sona dönerek okunur, konumlar
//! büyük bir arabellekte karıştırılır. Sayaç kaydın kökünde durur, zincirdeki hamlelerde sfbinpack ilerletir.

use std::{
    cell::Cell,
    fs::File,
    hash::{BuildHasher, RandomState},
    io::BufReader,
    sync::{Arc, Mutex, mpsc},
    thread,
};

use bullet_lib::{
    game::formats::bulletformat::ChessBoard,
    value::loader::sfbinpack::{Color, PieceType, TrainingDataEntry},
};
use bullet_trainer::reader::DataReader;
use sfbinpack::{ChunkReader, read_chunk_into};

/// Kayıttaki konumun 50 hamle sayacı
pub fn sayac(e: &TrainingDataEntry) -> u8 {
    e.pos.rule50_counter().min(255) as u8
}

/// Kaydı bullet'in konumuna çevirir (from_raw beyazın gözünden bekler), sayaç extra[0]'a
pub fn cevir(e: &TrainingDataEntry) -> ChessBoard {
    let tur = |t| (e.pos.pieces_bb_color(Color::White, t) | e.pos.pieces_bb_color(Color::Black, t)).bits();
    let bbs = [
        e.pos.pieces_bb(Color::White).bits(),
        e.pos.pieces_bb(Color::Black).bits(),
        tur(PieceType::Pawn),
        tur(PieceType::Knight),
        tur(PieceType::Bishop),
        tur(PieceType::Rook),
        tur(PieceType::Queen),
        tur(PieceType::King),
    ];
    let siyah = e.pos.side_to_move() == Color::Black;
    let (puan, sonuc) = if siyah { (-e.score, -e.result) } else { (e.score, e.result) };
    let mut k = ChessBoard::from_raw(bbs, usize::from(siyah), puan, f32::from(1 + sonuc) / 2.0).expect("bozuk binpack kaydı");
    k.extra[0] = sayac(e);
    k
}

#[derive(Clone)]
pub struct SayacliOkuyucu<T> {
    yollar: Vec<String>,
    arabellek: usize,
    is: usize,
    filtre: T,
}

impl<T: Fn(&TrainingDataEntry) -> bool> SayacliOkuyucu<T> {
    pub fn new(yollar: &[String], arabellek_mb: usize, is: usize, filtre: T) -> Self {
        // bullet'inkiyle aynı boy: karıştırılan ve o sırada kullanılan iki arabellek toplam arabellek_mb
        let arabellek = arabellek_mb * 1024 * 1024 / size_of::<ChessBoard>() / 2;
        Self { yollar: yollar.to_vec(), arabellek, is: is.max(1), filtre }
    }
}

impl<T: Fn(&TrainingDataEntry) -> bool + Clone + Send + Sync + 'static> DataReader<ChessBoard> for SayacliOkuyucu<T> {
    /// Dosya → ham parçalar → `is` çevirici → karıştırma arabelleği → f. f durdurunca kanallar kapanır, iş parçacıkları biter.
    fn read_chunks<F: FnMut(&[ChessBoard]) -> bool>(&self, _: usize, mut f: F) {
        let (parca_ver, parca_al) = mpsc::sync_channel::<Vec<u8>>(2 * self.is);
        let yollar = self.yollar.clone();
        thread::spawn(move || {
            loop {
                let mut okunan = false;
                for yol in &yollar {
                    let mut r = BufReader::new(File::open(yol).unwrap_or_else(|e| panic!("açılamadı: {yol}: {e}")));
                    let mut parca = Vec::new();
                    while read_chunk_into(&mut r, &mut parca).expect("binpack okunamadı") {
                        okunan = true;
                        if parca_ver.send(std::mem::take(&mut parca)).is_err() {
                            return;
                        }
                    }
                }
                assert!(okunan, "veri dosyaları boş");
            }
        });

        let (konum_ver, konum_al) = mpsc::sync_channel::<Vec<ChessBoard>>(4 * self.is);
        let parca_al = Arc::new(Mutex::new(parca_al));
        for _ in 0..self.is {
            let (parca_al, konum_ver, filtre) = (parca_al.clone(), konum_ver.clone(), self.filtre.clone());
            thread::spawn(move || {
                loop {
                    let Ok(parca) = parca_al.lock().unwrap().recv() else { return };
                    let (mut r, mut l) = (ChunkReader::default(), Vec::new());
                    while r.has_next(&parca) {
                        let e = r.next(&parca);
                        if filtre(&e) {
                            l.push(cevir(&e));
                        }
                    }
                    if konum_ver.send(l).is_err() {
                        return;
                    }
                }
            });
        }
        drop((konum_ver, parca_al));

        let (dolu_ver, dolu_al) = mpsc::sync_channel::<Vec<ChessBoard>>(0);
        let boy = self.arabellek;
        thread::spawn(move || {
            let mut a = Vec::with_capacity(boy);
            for l in konum_al {
                for k in l {
                    a.push(k);
                    if a.len() == boy {
                        karistir(&mut a);
                        if dolu_ver.send(std::mem::replace(&mut a, Vec::with_capacity(boy))).is_err() {
                            return;
                        }
                    }
                }
            }
        });
        for a in dolu_al {
            if f(&a) {
                break;
            }
        }
    }
}

/// xorshift64, iş parçacığı başına rastgele tohum
pub fn rastgele() -> u64 {
    thread_local!(static RAST: Cell<u64> = Cell::new(RandomState::new().hash_one(0) | 1));
    RAST.with(|r| {
        let mut x = r.get();
        x ^= x << 13;
        x ^= x >> 7;
        x ^= x << 17;
        r.set(x);
        x
    })
}

fn karistir(a: &mut [ChessBoard]) {
    for i in (1..a.len()).rev() {
        a.swap(i, ((u128::from(rastgele()) * (i as u128 + 1)) >> 64) as usize);
    }
}
