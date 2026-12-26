//! Tehdit girdileri: "şu karedeki şu taş, şu karedeki şu taşa saldırıyor ya da onu koruyor".
//! Tanım motorun cengine/tehdit.h dosyasındakiyle birebir aynı olmalı (denetim: `vezir-egit tehdit <fen_dosyasi>` ile
//! motorun `cengine/tehdit-test.c` çıktısı karşılaştırılır; toplam uyum için dene-karsilastir.ps1).

use bullet_lib::game::formats::bulletformat::ChessBoard;

pub const SAH: usize = 5;

/// 50 hamle sayacı (R50): tehdit satırlarının sonunda R50_N satır. i. satır, sayaç R50_ESIK + i * R50_ADIM'a varınca etkin olur
/// ve sonrasında etkin kalır: az görülen yüksek kovalar, öğrenmedikleri kadarını alttakilerden devralır. Motorda cengine/nnue.h.
pub const R50_N: usize = 8;
const R50_ESIK: usize = 14;
const R50_ADIM: usize = 10;
/// Sayacın etkin satır sayısı (0 = eşiğin altı)
pub fn r50_kova(sayac: u8) -> usize {
    match usize::from(sayac) {
        s if s < R50_ESIK => 0,
        s => ((s - R50_ESIK) / R50_ADIM + 1).min(R50_N),
    }
}
const TUR_SAYISI: usize = 6;

/// Boş tahtada ya da verilen dolulukta saldırılan kareler. tur: 0 piyon .. 4 vezir; renk 0 yukarı, 1 aşağı gider.
fn isinlar(kare: usize, dolu: u64, yonler: &[(i32, i32)]) -> u64 {
    let mut a = 0;
    for &(df, dr) in yonler {
        let (mut f, mut r) = ((kare % 8) as i32 + df, (kare / 8) as i32 + dr);
        while (0..8).contains(&f) && (0..8).contains(&r) {
            let b = 1u64 << (r * 8 + f);
            a |= b;
            if dolu & b != 0 {
                break;
            }
            f += df;
            r += dr;
        }
    }
    a
}
const CAPRAZ: [(i32, i32); 4] = [(1, 1), (1, -1), (-1, 1), (-1, -1)];
const DUZ: [(i32, i32); 4] = [(1, 0), (-1, 0), (0, 1), (0, -1)];

fn adimlar(kare: usize, adim: &[(i32, i32)]) -> u64 {
    let (f, r) = ((kare % 8) as i32, (kare / 8) as i32);
    adim.iter()
        .filter(|(df, dr)| (0..8).contains(&(f + df)) && (0..8).contains(&(r + dr)))
        .fold(0, |a, (df, dr)| a | 1u64 << ((r + dr) * 8 + f + df))
}

fn bos_tahta(renk: usize, tur: usize, kare: usize) -> u64 {
    match tur {
        0 if kare / 8 == 0 || kare / 8 == 7 => 0,
        0 => adimlar(kare, if renk == 0 { &[(-1, 1), (1, 1)] } else { &[(-1, -1), (1, -1)] }),
        1 => adimlar(kare, &[(1, 2), (2, 1), (2, -1), (1, -2), (-1, -2), (-2, -1), (-2, 1), (-1, 2)]),
        2 => isinlar(kare, 0, &CAPRAZ),
        3 => isinlar(kare, 0, &DUZ),
        4 => isinlar(kare, 0, &CAPRAZ) | isinlar(kare, 0, &DUZ),
        _ => 0,
    }
}

/// Başka bir girdiyle hep aynı bilgiyi taşıyan (ya da hiç öğrenilemeyecek) çiftler yazılmaz
fn cift_var(saldiran: usize, hedef: usize, piyon_cifti: bool) -> bool {
    !(piyon_cifti && saldiran == 0 && hedef == 0)
        && saldiran != SAH
        && hedef != SAH
        && !(saldiran == 0 && (hedef == 2 || hedef == 4))
        && !((saldiran == 2 || saldiran == 3) && hedef == 4)
}

#[derive(Clone, Copy, Default)]
struct Cift {
    taban: u32,
    satir: u8,
}

pub struct Tehditler {
    cift: [[Cift; 12]; 12],
    kume: [[(u64, u32); 64]; 24],
    /// Bir kareden d yönüne tüm ışın (uzun menzilli taşların doluluğa göre saldırısı için)
    isin: [[u64; 64]; 8],
    /// Piyon çiftleri (PP): aynı ya da komşu dosyadaki iki piyon; numaralar tehditlerden sonra, simetrik, -1 yok.
    /// piyon = (rakip ? 48 : 0) + kare − 8. Piyon → piyon tehditleri bunların alt kümesi olduğundan o zaman yazılmaz.
    piyon: Option<Box<[[i32; 96]; 96]>>,
    /// 50 hamle sayacı satırlarının ilki (R50 kapalıysa yok)
    r50: Option<usize>,
    toplam: usize,
}

const YONLER: [(i32, i32); 8] = [(1, 0), (0, 1), (1, 1), (-1, 1), (-1, 0), (0, -1), (-1, -1), (1, -1)]; // ilk 4: artan kare

impl Tehditler {
    pub fn new(piyon_cifti: bool, r50: bool) -> Self {
        let mut kume = [[(0u64, 0u32); 64]; 24];
        let mut adet = [0u32; 24];
        for satir in 0..24 {
            for kare in 0..64 {
                let mut a = bos_tahta(satir % 12 / TUR_SAYISI, satir % TUR_SAYISI, kare);
                if satir >= 12 {
                    a &= !((1u64 << kare) | ((1u64 << kare) - 1)); // yalnız büyük kareler
                }
                kume[satir][kare] = (a, adet[satir]);
                adet[satir] += a.count_ones();
            }
        }
        let mut cift = [[Cift::default(); 12]; 12];
        let mut toplam = 0;
        for a in 0..12 {
            for h in 0..12 {
                let (at, ht, ayni_renk) = (a % 6, h % 6, a / 6 == h / 6);
                if !cift_var(at, ht, piyon_cifti) || (at == ht && !ayni_renk && a >= 6) {
                    continue;
                }
                let satir = if at == ht && ayni_renk && at != 0 { a + 12 } else { a };
                cift[a][h] = Cift { taban: toplam, satir: satir as u8 };
                toplam += adet[satir];
            }
        }
        let isin = std::array::from_fn(|d| std::array::from_fn(|k| isinlar(k, 0, &YONLER[d..d + 1])));
        let piyon = piyon_cifti.then(|| {
            let mut no = Box::new([[-1i32; 96]; 96]);
            for u in 0..96usize {
                for v in u..96 {
                    if u % 48 != v % 48 && (u % 8).abs_diff(v % 8) <= 1 {
                        no[u][v] = toplam as i32;
                        no[v][u] = toplam as i32;
                        toplam += 1;
                    }
                }
            }
            no
        });
        let toplam = toplam as usize;
        Self { cift, kume, isin, piyon, r50: r50.then_some(toplam), toplam: toplam + if r50 { R50_N } else { 0 } }
    }

    /// Eski numaralardan yenilere: (eski, yeni) listesi. Eskide piyon çiftleri yoksa piyon → piyon tehdidi aynı iki piyonun çiftine gider;
    /// listede olmayan yeni girdilerin ağırlığı sıfırdan başlar.
    pub fn eslesme(eski: &Self, yeni: &Self) -> Vec<(usize, usize)> {
        let mut l = Vec::new();
        for a in 0..12 {
            for h in 0..12 {
                let (at, ht) = (a % 6, h % 6);
                if !cift_var(at, ht, eski.piyon.is_some()) || (at == ht && a / 6 != h / 6 && a >= 6) {
                    continue;
                }
                let e = eski.cift[a][h];
                for ak in 0..64 {
                    let (kume, ilk) = eski.kume[e.satir as usize][ak];
                    let mut kalan = kume;
                    let mut n = (e.taban + ilk) as usize;
                    while kalan != 0 {
                        let hk = kalan.trailing_zeros() as usize;
                        kalan &= kalan - 1;
                        match &yeni.piyon {
                            Some(no) if at == 0 && ht == 0 => {
                                // son yatayda piyon olmaz: o satırlar hiç kullanılmaz
                                if (8..56).contains(&hk) {
                                    l.push((n, no[a / 6 * 48 + ak - 8][h / 6 * 48 + hk - 8] as usize));
                                }
                            }
                            _ => l.push((n, yeni.cift[a][h].taban as usize + n - e.taban as usize)),
                        }
                        n += 1;
                    }
                }
            }
        }
        if let (Some(e), Some(y)) = (&eski.piyon, &yeni.piyon) {
            for u in 0..96 {
                l.extend((u..96).filter(|&v| e[u][v] >= 0).map(|v| (e[u][v] as usize, y[u][v] as usize)));
            }
        }
        if let (Some(e), Some(y)) = (eski.r50, yeni.r50) {
            l.extend((0..R50_N).map(|i| (e + i, y + i)));
        }
        l
    }

    pub fn sayi(&self) -> usize {
        self.toplam
    }

    #[inline(always)]
    fn uzun(&self, kare: usize, dolu: u64, yonler: std::ops::Range<usize>) -> u64 {
        let mut a = 0;
        for d in yonler {
            let isin = self.isin[d][kare];
            let engel = isin & dolu;
            // engel yoksa 63 (artan yönler) ya da 0 (azalan yönler): o kareden o yöne ışın zaten boş
            let ilk = if d < 4 { (engel | 1 << 63).trailing_zeros() } else { 63 - (engel | 1).leading_zeros() };
            a |= isin & !self.isin[d][ilk as usize & 63];
        }
        a
    }

    #[inline(always)]
    fn numara(&self, mut a: usize, mut ak: usize, mut h: usize, mut hk: usize) -> usize {
        if a % 6 == h % 6 {
            let yer = if a / 6 == h / 6 { a % 6 != 0 && ak > hk } else { a >= 6 };
            if yer {
                (a, ak, h, hk) = (h, hk, a, ak);
            }
        }
        let c = self.cift[a][h];
        let (kume, ilk) = self.kume[c.satir as usize][ak];
        debug_assert!(kume >> hk & 1 == 1);
        (c.taban + ilk + (kume & ((1u64 << hk) - 1)).count_ones()) as usize
    }

    /// Konumdaki her tehdit (ve açıksa piyon çifti, 50 hamle satırı) için (sıradaki tarafın girdisi, rakibin girdisi)
    #[inline(always)]
    pub fn gez(&self, pos: &ChessBoard, mut f: impl FnMut(usize, usize)) {
        let pp = self.piyon.is_some();
        let mut tas = [0u8; 64];
        let mut dolu = 0u64;
        let mut tur = [0u64; TUR_SAYISI]; // iki rengin taşları birlikte
        let mut rakip = 0u64;
        for (p, k) in pos.into_iter() {
            let (t, b) = (usize::from(p & 7), 1u64 << k);
            dolu |= b;
            tur[t] |= b;
            if p & 8 != 0 {
                rakip |= b;
            }
            tas[usize::from(k)] = (t + if p & 8 != 0 { 6 } else { 0 }) as u8; // 0–5 sıradaki taraf, 6–11 rakip
        }
        let ayna = |sah: u8| if sah % 8 > 3 { 7usize } else { 0 };
        let (bx, rx) = (ayna(pos.our_ksq()), 56 ^ ayna(pos.opp_ksq()));
        // her saldıran türün yazılan hedefleri (cift_var)
        let hedefler: [u64; SAH] =
            std::array::from_fn(|a| (0..SAH).filter(|&h| cift_var(a, h, pp)).fold(0, |x, h| x | tur[h]));
        let mut saldiranlar = dolu & !tur[SAH];
        while saldiranlar != 0 {
            let ak = saldiranlar.trailing_zeros() as usize;
            let alt = (1u64 << ak) - 1; // daha küçük kareler
            saldiranlar &= saldiranlar - 1;
            let a = usize::from(tas[ak]);
            let at = a % 6;
            // f–d eksenleri: YONLER içinde düz = 0,1,4,5; çapraz = 2,3,6,7
            let saldiri = match at {
                0 | 1 => self.kume[a][ak].0,
                2 => self.uzun(ak, dolu, 2..4) | self.uzun(ak, dolu, 6..8),
                3 => self.uzun(ak, dolu, 0..2) | self.uzun(ak, dolu, 4..6),
                _ => self.uzun(ak, dolu, 0..8),
            };
            // karşılıklı çiftin (aynı tür; piyonda yalnız karşı renk) öbür yarısı yazılmaz
            let es = if at == 0 { tur[0] & if a < 6 { rakip } else { !rakip } } else { tur[at] };
            let mut kalan = saldiri & hedefler[at] & !(es & alt);
            let ta = (a + 6) % 12;
            while kalan != 0 {
                let hk = kalan.trailing_zeros() as usize;
                kalan &= kalan - 1;
                let h = usize::from(tas[hk]);
                f(self.numara(a, ak ^ bx, h, hk ^ bx), self.numara(ta, ak ^ rx, (h + 6) % 12, hk ^ rx));
            }
        }
        if let Some(no) = &self.piyon {
            const A: u64 = 0x0101_0101_0101_0101;
            let mut ilk = tur[0];
            while ilk != 0 {
                let k1 = ilk.trailing_zeros() as usize;
                ilk &= ilk - 1;
                let d = k1 % 8;
                let komsu = A << d | if d > 0 { A << (d - 1) } else { 0 } | if d < 7 { A << (d + 1) } else { 0 };
                let r1 = usize::from(tas[k1] >= 6);
                let (biz, onlar) = (&no[r1 * 48 + (k1 ^ bx) - 8], &no[(1 - r1) * 48 + (k1 ^ rx) - 8]);
                let mut kalan = ilk & komsu; // ilk'te artık yalnız k1'den büyük kareler var
                while kalan != 0 {
                    let k2 = kalan.trailing_zeros() as usize;
                    kalan &= kalan - 1;
                    let r2 = usize::from(tas[k2] >= 6);
                    f(biz[r2 * 48 + (k2 ^ bx) - 8] as usize, onlar[(1 - r2) * 48 + (k2 ^ rx) - 8] as usize);
                }
            }
        }
        if let Some(ilk) = self.r50 {
            (ilk..ilk + r50_kova(pos.extra[0])).for_each(|i| f(i, i));
        }
    }
}

#[cfg(test)]
mod testler {
    use super::*;

    impl Tehditler {
        /// `gez`in tanım gibi okunan hali: testte karşılaştırılır
        fn gez_yalin(&self, pos: &ChessBoard, mut f: impl FnMut(usize, usize)) {
            let mut tas = [0u8; 64];
            let (mut dolu, mut hedefler) = (0u64, 0u64);
            let mut liste = [(0u8, 0u8); 32];
            let mut n = 0;
            for (p, k) in pos.into_iter() {
                let t = usize::from(p & 7) + if p & 8 != 0 { 6 } else { 0 }; // 0–5 sıradaki taraf, 6–11 rakip
                tas[usize::from(k)] = t as u8;
                dolu |= 1 << k;
                if t % 6 != SAH {
                    hedefler |= 1 << k;
                    liste[n] = (t as u8, k);
                    n += 1;
                }
            }
            let ayna = |sah: u8| if sah % 8 > 3 { 7usize } else { 0 };
            let (bx, rx) = (ayna(pos.our_ksq()), 56 ^ ayna(pos.opp_ksq()));
            // f–d eksenleri: YONLER içinde düz = 0,1,4,5; çapraz = 2,3,6,7
            for &(a, ak) in &liste[..n] {
                let (a, ak) = (usize::from(a), usize::from(ak));
                let saldiri = match a % 6 {
                    0 | 1 => self.kume[a][ak].0,
                    2 => self.uzun(ak, dolu, 2..4) | self.uzun(ak, dolu, 6..8),
                    3 => self.uzun(ak, dolu, 0..2) | self.uzun(ak, dolu, 4..6),
                    _ => self.uzun(ak, dolu, 0..8),
                };
                let mut kalan = saldiri & hedefler;
                while kalan != 0 {
                    let hk = kalan.trailing_zeros() as usize;
                    kalan &= kalan - 1;
                    let h = usize::from(tas[hk]);
                    if !cift_var(a % 6, h % 6, self.piyon.is_some()) || (a % 6 == h % 6 && (a % 6 != 0 || a / 6 != h / 6) && ak > hk) {
                        continue; // yok, ya da karşılıklı çiftin öbür yarısı
                    }
                    let ters = |t: usize| (t + 6) % 12;
                    f(self.numara(a, ak ^ bx, h, hk ^ bx), self.numara(ters(a), ak ^ rx, ters(h), hk ^ rx));
                }
            }
            if let Some(no) = &self.piyon {
                let piyonlar = || liste[..n].iter().filter(|x| x.0 % 6 == 0).map(|&(t, k)| (usize::from(t / 6), usize::from(k)));
                for (i, (r1, k1)) in piyonlar().enumerate() {
                    for (r2, k2) in piyonlar().skip(i + 1) {
                        let bizden = no[r1 * 48 + (k1 ^ bx) - 8][r2 * 48 + (k2 ^ bx) - 8];
                        if bizden >= 0 {
                            f(bizden as usize, no[(1 - r1) * 48 + (k1 ^ rx) - 8][(1 - r2) * 48 + (k2 ^ rx) - 8] as usize);
                        }
                    }
                }
            }
        }
    }

    /// Hızlı `gez`, yalın haliyle aynı girdileri aynı sırada vermeli (rastgele dizilmiş tahtalar)
    #[test]
    fn hizli_gez_ayni() {
        let mut x = 88172645463325252u64;
        let mut rast = |n: u64| {
            x ^= x << 13;
            x ^= x >> 7;
            x ^= x << 17;
            (x >> 20) % n
        };
        for pp in [false, true] {
            let t = Tehditler::new(pp, false);
            let mut toplam = 0;
            for _ in 0..200_000 {
                let mut bbs = [0u64; 8];
                let mut dolu = 0u64;
                let mut koy = |r: usize, t: usize, k: u64, bbs: &mut [u64; 8]| {
                    if dolu >> k & 1 == 0 {
                        dolu |= 1 << k;
                        bbs[r] |= 1 << k;
                        bbs[2 + t] |= 1 << k;
                    }
                };
                let (s1, mut s2) = (rast(64), rast(64));
                if s1 == s2 {
                    s2 ^= 1;
                }
                koy(0, SAH, s1, &mut bbs);
                koy(1, SAH, s2, &mut bbs);
                let taslar = rast(31);
                for _ in 0..taslar {
                    let t = [0, 0, 0, 1, 2, 3, 4][rast(7) as usize];
                    let k = if t == 0 { 8 + rast(48) } else { rast(64) };
                    koy(rast(2) as usize, t, k, &mut bbs);
                }
                let pos = ChessBoard::from_raw(bbs, rast(2) as usize, 0, 0.5).unwrap();
                let (mut a, mut b) = (Vec::new(), Vec::new());
                t.gez(&pos, |x, y| a.push((x, y)));
                t.gez_yalin(&pos, |x, y| b.push((x, y)));
                assert_eq!(a, b);
                toplam += a.len();
            }
            assert!(toplam > 1_000_000);
        }
    }
}
