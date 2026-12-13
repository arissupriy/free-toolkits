// faraid — mesin waris-faraid (ISL-6, spec §2.3, delta D-7).
// Fiqh klasik jumhur/Syafi'i, pecahan rasional BigInt eksak
// (bukan float): jumlah bagian + sisa eksplisit tepat 1.
// Cakupan v1: suami; istri 1-4 (bagian bersama rata); anak
// L/P; cucu L/P dari anak laki-laki satu tingkat; ayah; ibu;
// kakek ayah-dari-ayah; nenek ibu-dari-ibu + ibu-dari-ayah;
// saudara kandung/seayah/seibu L/P. Fardhu, ashabah
// bi-nafsihi/bi-ghayrihi/ma'a ghayrihi, hijab beralasan,
// 'aul, radd ke ahli waris nasab (pasangan tidak menerima
// radd), umariyyatain, urutan potong jenazah -> utang ->
// wasiat -> waris (wasiat >1/3 diperingatkan, bukan diblokir
// diam-diam).
//
// Beda pendapat tidak dihitung diam-diam:
// - Kakek bersama saudara kandung/seayah yang tidak terhalang
//   -> ditolak berpanel dua pendapat (Abu Bakr/Hanafi: kakek
//   menghalangi saudara; Zaid bin Tsabit/jumhur: muqasamah).
//   Kakek tanpa saudara itu dihitung pengganti ayah.
// - Musyarakah (suami + ibu/nenek + >=2 saudara seibu +
//   saudara kandung laki-laki): ditolak berpanel (sebagian
//   ulama membagi 1/3 bersama saudara seibu, sebagian memberi
//   saudara kandung sisa yang habis).
// Di luar v1 (dinyatakan di halaman): paman/keponakan/dzawil
// arham, cucu dari anak perempuan, buyut, munasakhat, khuntsa,
// janin, mafqud, halangan beda agama/pembunuhan (input
// diasumsikan ahli waris berhak), ahli waris pengganti/wasiat
// wajibah KHI bukan mode hitung, harta bersama dipisah manual.
// Alat bantu hitung, bukan putusan hukum/fatwa.

// ---------- Pecahan BigInt eksak ----------
export interface Pecahan { n: bigint; d: bigint }

const absB = (x: bigint) => (x < 0n ? -x : x);
function gcdB(a: bigint, b: bigint): bigint {
  a = absB(a); b = absB(b);
  while (b !== 0n) { const t = a % b; a = b; b = t; }
  return a === 0n ? 1n : a;
}
export function pec(n: bigint | number, d: bigint | number = 1n): Pecahan {
  let nn = BigInt(n); let dd = BigInt(d);
  if (dd === 0n) throw new Error('penyebut nol');
  if (dd < 0n) { nn = -nn; dd = -dd; }
  const g = gcdB(nn, dd);
  return { n: nn / g, d: dd / g };
}
export const tambahP = (a: Pecahan, b: Pecahan): Pecahan => pec(a.n * b.d + b.n * a.d, a.d * b.d);
export const kurangP = (a: Pecahan, b: Pecahan): Pecahan => pec(a.n * b.d - b.n * a.d, a.d * b.d);
export const kaliP = (a: Pecahan, b: Pecahan): Pecahan => pec(a.n * b.n, a.d * b.d);
export const bagiP = (a: Pecahan, b: Pecahan): Pecahan => pec(a.n * b.d, a.d * b.n);
export const bandingP = (a: Pecahan, b: Pecahan): number => {
  const x = a.n * b.d - b.n * a.d;
  return x > 0n ? 1 : x < 0n ? -1 : 0;
};
export const teksPecahan = (p: Pecahan): string =>
  p.n === 0n ? '0' : p.d === 1n ? p.n.toString() : `${p.n}/${p.d}`;
const NOL = pec(0); const SATU = pec(1);

// ---------- Ahli waris v1 ----------
export type KunciWaris =
  | 'suami' | 'istri' | 'anakL' | 'anakP' | 'cucuL' | 'cucuP'
  | 'ayah' | 'ibu' | 'kakek' | 'nenekIbu' | 'nenekAyah'
  | 'saudaraKandungL' | 'saudaraKandungP'
  | 'saudaraSeayahL' | 'saudaraSeayahP'
  | 'saudaraSeibuL' | 'saudaraSeibuP';

export interface MetaWaris {
  kunci: KunciWaris; label: string; maks: number; grup: string;
}
export const AHLI_WARIS: MetaWaris[] = [
  { kunci: 'suami', label: 'Suami', maks: 1, grup: 'Pasangan' },
  { kunci: 'istri', label: 'Istri', maks: 4, grup: 'Pasangan' },
  { kunci: 'anakL', label: 'Anak laki-laki', maks: 20, grup: 'Keturunan' },
  { kunci: 'anakP', label: 'Anak perempuan', maks: 20, grup: 'Keturunan' },
  { kunci: 'cucuL', label: 'Cucu laki-laki (dari anak laki-laki)', maks: 20, grup: 'Keturunan' },
  { kunci: 'cucuP', label: 'Cucu perempuan (dari anak laki-laki)', maks: 20, grup: 'Keturunan' },
  { kunci: 'ayah', label: 'Ayah', maks: 1, grup: 'Orang tua & kakek-nenek' },
  { kunci: 'ibu', label: 'Ibu', maks: 1, grup: 'Orang tua & kakek-nenek' },
  { kunci: 'kakek', label: 'Kakek (ayah dari ayah)', maks: 1, grup: 'Orang tua & kakek-nenek' },
  { kunci: 'nenekIbu', label: 'Nenek (ibu dari ibu)', maks: 1, grup: 'Orang tua & kakek-nenek' },
  { kunci: 'nenekAyah', label: 'Nenek (ibu dari ayah)', maks: 1, grup: 'Orang tua & kakek-nenek' },
  { kunci: 'saudaraKandungL', label: 'Saudara laki-laki kandung', maks: 20, grup: 'Saudara' },
  { kunci: 'saudaraKandungP', label: 'Saudara perempuan kandung', maks: 20, grup: 'Saudara' },
  { kunci: 'saudaraSeayahL', label: 'Saudara laki-laki seayah', maks: 20, grup: 'Saudara' },
  { kunci: 'saudaraSeayahP', label: 'Saudara perempuan seayah', maks: 20, grup: 'Saudara' },
  { kunci: 'saudaraSeibuL', label: 'Saudara laki-laki seibu', maks: 20, grup: 'Saudara' },
  { kunci: 'saudaraSeibuP', label: 'Saudara perempuan seibu', maks: 20, grup: 'Saudara' },
];
const LABEL = new Map(AHLI_WARIS.map((m) => [m.kunci, m.label]));

export type SusunanWaris = Partial<Record<KunciWaris, number>>;

export interface BarisWaris {
  kunci: KunciWaris | 'sisa';
  label: string;
  jumlah: number; // orang dalam kelompok ini (sisa: 0)
  total: Pecahan; // bagian kelompok
  perOrang: Pecahan;
  status: 'berhak' | 'terhalang' | 'sisa';
  dasar: string; // fardhu/ashabah/'aul/radd/hijab, satu-dua kalimat
}

export type HasilFaraid =
  | { status: 'kosong' }
  | { status: 'invalid'; pesan: string[] }
  | { status: 'ditolak'; kode: 'kakek-saudara' | 'musyarakah';
      judul: string; pendapat: string[]; arahan: string }
  | { status: 'ok'; baris: BarisWaris[]; catatan: string[];
      aul: boolean; radd: boolean; umariyyatain: boolean };

export function hitungFaraid(susunan: SusunanWaris): HasilFaraid {
  const c = (k: KunciWaris) => susunan[k] ?? 0;
  const pesan: string[] = [];
  for (const m of AHLI_WARIS) {
    const v = c(m.kunci);
    if (!Number.isInteger(v) || v < 0 || v > m.maks) {
      pesan.push(`${m.label}: jumlah harus bilangan bulat 0–${m.maks}.`);
    }
  }
  if (c('suami') > 0 && c('istri') > 0) {
    pesan.push('Suami dan istri tidak dapat bersamaan menjadi ahli waris satu pewaris — pilih salah satu sesuai siapa yang wafat.');
  }
  if (pesan.length) return { status: 'invalid', pesan };
  const totalOrang = AHLI_WARIS.reduce((s, m) => s + c(m.kunci), 0);
  if (totalOrang === 0) return { status: 'kosong' };

  const anakL = c('anakL'), anakP = c('anakP'), cucuL = c('cucuL'), cucuP = c('cucuP');
  const ayah = c('ayah'), ibu = c('ibu'), kakek = c('kakek');
  const skL = c('saudaraKandungL'), skP = c('saudaraKandungP');
  const saL = c('saudaraSeayahL'), saP = c('saudaraSeayahP');
  const siL = c('saudaraSeibuL'), siP = c('saudaraSeibuP');
  const saudaraSemua = skL + skP + saL + saP + siL + siP;
  const adaKeturunan = anakL + anakP + cucuL + cucuP > 0;
  const keturunanLaki = anakL > 0 || cucuL > 0;
  // Keturunan perempuan yang menerima fardhu (untuk ma'a ghayrihi):
  const keturunanPerempuanFardhu =
    (anakL === 0 && anakP > 0) || (anakL === 0 && cucuL === 0 && cucuP > 0 && anakP < 2);

  // --- Penolakan beda pendapat ---
  const saudaraKandungSeayah = skL + skP + saL + saP;
  if (kakek > 0 && ayah === 0 && saudaraKandungSeayah > 0 && !keturunanLaki) {
    return {
      status: 'ditolak', kode: 'kakek-saudara',
      judul: 'Kakek bersama saudara kandung/seayah — beda pendapat klasik, tidak dihitung sepihak',
      pendapat: [
        'Pendapat Abu Bakr dan mazhab Hanafi: kakek berkedudukan seperti ayah, sehingga saudara kandung/seayah terhalang oleh kakek.',
        'Pendapat Zaid bin Tsabit dan jumhur (Maliki, Syafi\'i, Hanbali): kakek berbagi dengan saudara (muqasamah), mengambil yang terbaik baginya di antara bagian setara saudara, sepertiga sisa, atau seperenam harta, dengan rincian lanjutan.',
      ],
      arahan: 'Karena hasilnya berbeda menurut pendapat yang diikuti, tool ini menolak memberi angka untuk kombinasi ini. Musyawarahkan dengan ulama/penyuluh KUA atau ajukan penetapan ahli waris ke Pengadilan Agama. Kakek tanpa saudara kandung/seayah tetap dapat dihitung di sini sebagai pengganti ayah.',
    };
  }
  if (c('suami') > 0 && (ibu > 0 || c('nenekIbu') + c('nenekAyah') > 0)
      && siL + siP >= 2 && skL > 0 && !adaKeturunan && ayah === 0 && kakek === 0) {
    return {
      status: 'ditolak', kode: 'musyarakah',
      judul: 'Kasus musyarakah — beda pendapat klasik, tidak dihitung sepihak',
      pendapat: [
        'Sebagian ulama (antara lain Syafi\'i dan Maliki): saudara kandung laki-laki ikut berbagi sepertiga bagian saudara seibu secara rata (musyarakah).',
        'Sebagian ulama lain (antara lain Hanafi dan Hanbali): saudara kandung laki-laki adalah ashabah yang menerima sisa, dan pada susunan ini sisa habis oleh bagian pasti sehingga ia tidak mendapat bagian.',
      ],
      arahan: 'Karena hasilnya berbeda menurut pendapat yang diikuti, tool ini menolak memberi angka untuk kombinasi ini. Musyawarahkan dengan ulama/penyuluh KUA atau ajukan penetapan ahli waris ke Pengadilan Agama.',
    };
  }

  // --- Hijab (terhalang penuh) + alasan ---
  const terhalang = new Map<KunciWaris, string>();
  const halangi = (k: KunciWaris, alasan: string) => {
    if (c(k) > 0 && !terhalang.has(k)) terhalang.set(k, alasan);
  };
  if (anakL > 0) {
    halangi('cucuL', 'Terhalang oleh anak laki-laki yang lebih dekat.');
    halangi('cucuP', 'Terhalang oleh anak laki-laki yang lebih dekat.');
  }
  if (ayah > 0) halangi('kakek', 'Terhalang oleh ayah yang lebih dekat.');
  if (ibu > 0) {
    halangi('nenekIbu', 'Terhalang oleh ibu yang lebih dekat.');
    halangi('nenekAyah', 'Terhalang oleh ibu.');
  }
  if (ayah > 0) halangi('nenekAyah', 'Terhalang oleh ayah (anaknya) yang lebih dekat.');
  // Saudara kandung/seayah: terhalang keturunan laki-laki dan ayah.
  // (Kakek + saudara sudah ditolak di atas bila tidak terhalang.)
  const penghalangSaudara = anakL > 0 ? 'anak laki-laki'
    : cucuL > 0 ? 'cucu laki-laki dari anak laki-laki'
    : ayah > 0 ? 'ayah' : null;
  if (penghalangSaudara) {
    for (const k of ['saudaraKandungL', 'saudaraKandungP', 'saudaraSeayahL', 'saudaraSeayahP'] as KunciWaris[]) {
      halangi(k, `Terhalang oleh ${penghalangSaudara}.`);
    }
  }
  // Saudara seibu: terhalang keturunan (L/P), ayah, kakek.
  const penghalangSeibu = adaKeturunan ? 'keturunan pewaris'
    : ayah > 0 ? 'ayah' : kakek > 0 ? 'kakek' : null;
  if (penghalangSeibu) {
    halangi('saudaraSeibuL', `Terhalang oleh ${penghalangSeibu}.`);
    halangi('saudaraSeibuP', `Terhalang oleh ${penghalangSeibu}.`);
  }
  const bebas = (k: KunciWaris) => c(k) > 0 && !terhalang.has(k);
  // Saudara perempuan kandung menjadi ashabah ma'a ghayrihi?
  const skPMaa = bebas('saudaraKandungP') && skL === 0 && keturunanPerempuanFardhu;
  if (skL > 0 && bebas('saudaraKandungL')) {
    halangi('saudaraSeayahL', 'Terhalang oleh saudara laki-laki kandung yang lebih kuat.');
    halangi('saudaraSeayahP', 'Terhalang oleh saudara laki-laki kandung yang lebih kuat.');
  } else if (skPMaa) {
    halangi('saudaraSeayahL', 'Terhalang oleh saudara perempuan kandung yang menjadi ashabah bersama anak/cucu perempuan.');
    halangi('saudaraSeayahP', 'Terhalang oleh saudara perempuan kandung yang menjadi ashabah bersama anak/cucu perempuan.');
  }
  // Cucu perempuan terhalang 2+ anak perempuan (tanpa cucu laki-laki).
  if (anakL === 0 && cucuL === 0 && anakP >= 2) {
    halangi('cucuP', 'Terhalang oleh dua anak perempuan atau lebih yang menghabiskan 2/3, tanpa cucu laki-laki yang menjadikannya ashabah.');
  }
  // Saudara perempuan seayah terhalang 2+ saudara perempuan kandung
  // (tanpa saudara laki-laki seayah yang menjadikannya ashabah).
  if (bebas('saudaraSeayahP') && saL === 0 && skL === 0 && skP >= 2 && !keturunanPerempuanFardhu) {
    halangi('saudaraSeayahP', 'Terhalang oleh dua saudara perempuan kandung atau lebih yang menghabiskan 2/3, tanpa saudara laki-laki seayah.');
  }

  // --- Fardhu ---
  const fardhu = new Map<KunciWaris, { bagian: Pecahan; dasar: string }>();
  const setFardhu = (k: KunciWaris, bagian: Pecahan, dasar: string) => {
    if (bebas(k)) fardhu.set(k, { bagian, dasar });
  };
  const pasangan: KunciWaris | null = c('suami') > 0 ? 'suami' : c('istri') > 0 ? 'istri' : null;
  if (pasangan === 'suami') {
    setFardhu('suami', adaKeturunan ? pec(1, 4) : pec(1, 2),
      adaKeturunan ? 'Fardhu suami 1/4 karena ada keturunan.' : 'Fardhu suami 1/2 karena tidak ada keturunan.');
  } else if (pasangan === 'istri') {
    setFardhu('istri', adaKeturunan ? pec(1, 8) : pec(1, 4),
      `${adaKeturunan ? 'Fardhu istri 1/8' : 'Fardhu istri 1/4'} bersama${c('istri') > 1 ? ` dibagi rata ${c('istri')} istri` : ''}${adaKeturunan ? ' karena ada keturunan' : ' karena tidak ada keturunan'}.`);
  }

  const umariyyatain = pasangan !== null && ayah > 0 && ibu > 0
    && !adaKeturunan && saudaraSemua < 2;
  if (ibu > 0) {
    if (umariyyatain) {
      const sisaPasangan = kurangP(SATU, fardhu.get(pasangan!)!.bagian);
      setFardhu('ibu', kaliP(sisaPasangan, pec(1, 3)),
        'Umariyyatain: ibu mendapat 1/3 dari sisa sesudah bagian pasangan, ayah mengambil sisanya.');
    } else if (adaKeturunan || saudaraSemua >= 2) {
      setFardhu('ibu', pec(1, 6),
        adaKeturunan ? 'Fardhu ibu 1/6 karena ada keturunan.'
          : 'Fardhu ibu 1/6 karena ada dua saudara atau lebih (meski saudara terhalang ayah, ibu tetap turun).');
    } else {
      setFardhu('ibu', pec(1, 3), 'Fardhu ibu 1/3 karena tidak ada keturunan dan tidak ada dua saudara.');
    }
  }

  // Ayah/kakek efektif (kakek hanya bila ayah tidak ada).
  const ascLaki: KunciWaris | null = ayah > 0 ? 'ayah' : kakek > 0 ? 'kakek' : null;
  const namaAsc = ascLaki === 'ayah' ? 'Ayah' : 'Kakek';
  if (ascLaki && (keturunanLaki || keturunanPerempuanFardhu)) {
    setFardhu(ascLaki, pec(1, 6),
      keturunanLaki
        ? `Fardhu ${namaAsc.toLowerCase()} 1/6 karena ada keturunan laki-laki.`
        : `Fardhu ${namaAsc.toLowerCase()} 1/6 ditambah sisa sebagai ashabah karena keturunan hanya perempuan.`);
  }

  // Nenek: 1/6 bersama rata yang tidak terhalang.
  const nenekBebas = (['nenekIbu', 'nenekAyah'] as KunciWaris[]).filter(bebas);
  for (const k of nenekBebas) {
    setFardhu(k, pec(1, 6 * nenekBebas.length),
      nenekBebas.length > 1 ? 'Fardhu nenek 1/6 bersama dibagi rata dua nenek.' : 'Fardhu nenek 1/6.');
  }

  // Anak perempuan fardhu (tanpa anak laki-laki).
  if (anakL === 0 && anakP > 0) {
    setFardhu('anakP', anakP === 1 ? pec(1, 2) : pec(2, 3),
      anakP === 1 ? 'Fardhu anak perempuan tunggal 1/2.'
        : `Fardhu ${anakP} anak perempuan 2/3 bersama dibagi rata.`);
  }
  // Cucu perempuan fardhu (tanpa anak laki-laki & cucu laki-laki).
  if (anakL === 0 && cucuL === 0 && bebas('cucuP')) {
    if (anakP === 0) {
      setFardhu('cucuP', cucuP === 1 ? pec(1, 2) : pec(2, 3),
        cucuP === 1 ? 'Fardhu cucu perempuan tunggal 1/2 (kedudukan anak perempuan).'
          : `Fardhu ${cucuP} cucu perempuan 2/3 bersama dibagi rata.`);
    } else if (anakP === 1) {
      setFardhu('cucuP', pec(1, 6),
        'Fardhu cucu perempuan 1/6 bersama, melengkapi 2/3 bersama anak perempuan.');
    }
  }
  // Saudara perempuan kandung fardhu.
  if (bebas('saudaraKandungP') && skL === 0 && !keturunanPerempuanFardhu) {
    setFardhu('saudaraKandungP', skP === 1 ? pec(1, 2) : pec(2, 3),
      skP === 1 ? 'Fardhu saudara perempuan kandung tunggal 1/2.'
        : `Fardhu ${skP} saudara perempuan kandung 2/3 bersama dibagi rata.`);
  }
  // Saudara perempuan seayah fardhu.
  if (bebas('saudaraSeayahP') && saL === 0 && !keturunanPerempuanFardhu) {
    if (skL === 0 && skP === 0) {
      setFardhu('saudaraSeayahP', saP === 1 ? pec(1, 2) : pec(2, 3),
        saP === 1 ? 'Fardhu saudara perempuan seayah tunggal 1/2.'
          : `Fardhu ${saP} saudara perempuan seayah 2/3 bersama dibagi rata.`);
    } else if (skL === 0 && skP === 1) {
      setFardhu('saudaraSeayahP', pec(1, 6),
        'Fardhu saudara perempuan seayah 1/6 bersama, melengkapi 2/3 bersama saudara perempuan kandung.');
    }
  }
  // Saudara seibu fardhu (rata tanpa beda laki-laki/perempuan).
  const seibu = siL + siP;
  if (seibu > 0 && (bebas('saudaraSeibuL') || bebas('saudaraSeibuP'))) {
    const totalSeibu = seibu === 1 ? pec(1, 6) : pec(1, 3);
    for (const k of ['saudaraSeibuL', 'saudaraSeibuP'] as KunciWaris[]) {
      if (bebas(k)) {
        setFardhu(k, kaliP(totalSeibu, pec(c(k), seibu)),
          seibu === 1 ? 'Fardhu saudara seibu tunggal 1/6.'
            : `Fardhu saudara seibu ${seibu} orang 1/3 bersama dibagi rata (laki-laki dan perempuan sama).`);
      }
    }
  }

  // --- Ashabah: kelompok penerima sisa menurut prioritas ---
  interface KelompokAshabah { anggota: { kunci: KunciWaris; bobot: number }[]; dasar: string }
  let ashabah: KelompokAshabah | null = null;
  if (anakL > 0) {
    ashabah = {
      anggota: [{ kunci: 'anakL', bobot: 2 * anakL },
        ...(anakP > 0 ? [{ kunci: 'anakP' as KunciWaris, bobot: anakP }] : [])],
      dasar: anakP > 0
        ? 'Ashabah bi-ghayrihi: sisa dibagi anak laki-laki dan perempuan dengan perbandingan 2:1.'
        : 'Ashabah bi-nafsihi: anak laki-laki mengambil seluruh sisa.',
    };
  } else if (bebas('cucuL')) {
    ashabah = {
      anggota: [{ kunci: 'cucuL', bobot: 2 * cucuL },
        ...(bebas('cucuP') ? [{ kunci: 'cucuP' as KunciWaris, bobot: cucuP }] : [])],
      dasar: bebas('cucuP')
        ? 'Ashabah bi-ghayrihi: sisa dibagi cucu laki-laki dan perempuan dari anak laki-laki dengan perbandingan 2:1.'
        : 'Ashabah bi-nafsihi: cucu laki-laki dari anak laki-laki mengambil sisa.',
    };
  } else if (ascLaki && !keturunanLaki) {
    ashabah = {
      anggota: [{ kunci: ascLaki, bobot: 1 }],
      dasar: keturunanPerempuanFardhu
        ? `Ashabah bi-nafsihi: ${namaAsc.toLowerCase()} mengambil sisa sesudah fardhu 1/6-nya.`
        : `Ashabah bi-nafsihi: ${namaAsc.toLowerCase()} mengambil seluruh sisa${ascLaki === 'kakek' ? ' (kakek pengganti ayah, tanpa saudara kandung/seayah)' : ''}.`,
    };
  } else if (bebas('saudaraKandungL')) {
    ashabah = {
      anggota: [{ kunci: 'saudaraKandungL', bobot: 2 * skL },
        ...(bebas('saudaraKandungP') ? [{ kunci: 'saudaraKandungP' as KunciWaris, bobot: skP }] : [])],
      dasar: bebas('saudaraKandungP')
        ? 'Ashabah bi-ghayrihi: sisa dibagi saudara kandung laki-laki dan perempuan dengan perbandingan 2:1.'
        : 'Ashabah bi-nafsihi: saudara laki-laki kandung mengambil sisa.',
    };
  } else if (skPMaa) {
    ashabah = {
      anggota: [{ kunci: 'saudaraKandungP', bobot: skP }],
      dasar: 'Ashabah ma\'a ghayrihi: saudara perempuan kandung mengambil sisa bersama anak/cucu perempuan.',
    };
  } else if (bebas('saudaraSeayahL')) {
    ashabah = {
      anggota: [{ kunci: 'saudaraSeayahL', bobot: 2 * saL },
        ...(bebas('saudaraSeayahP') ? [{ kunci: 'saudaraSeayahP' as KunciWaris, bobot: saP }] : [])],
      dasar: bebas('saudaraSeayahP')
        ? 'Ashabah bi-ghayrihi: sisa dibagi saudara seayah laki-laki dan perempuan dengan perbandingan 2:1.'
        : 'Ashabah bi-nafsihi: saudara laki-laki seayah mengambil sisa.',
    };
  } else if (bebas('saudaraSeayahP') && keturunanPerempuanFardhu) {
    ashabah = {
      anggota: [{ kunci: 'saudaraSeayahP', bobot: saP }],
      dasar: 'Ashabah ma\'a ghayrihi: saudara perempuan seayah mengambil sisa bersama anak/cucu perempuan.',
    };
  }

  // --- Jumlah fardhu -> 'aul / sisa ashabah / radd / sisa eksplisit ---
  const jumlahFardhu = [...fardhu.values()].reduce((s, f) => tambahP(s, f.bagian), NOL);
  const total = new Map<KunciWaris, Pecahan>();
  const dasarAkhir = new Map<KunciWaris, string>();
  for (const [k, f] of fardhu) { total.set(k, f.bagian); dasarAkhir.set(k, f.dasar); }
  const catatan: string[] = [];
  let aul = false; let radd = false;
  let sisaEksplisit = NOL;

  if (bandingP(jumlahFardhu, SATU) > 0) {
    aul = true;
    for (const [k, f] of fardhu) {
      total.set(k, bagiP(f.bagian, jumlahFardhu));
      dasarAkhir.set(k, `${f.dasar} Jumlah bagian pasti melebihi harta, maka berlaku 'aul: penyebut dinaikkan dan semua bagian dikurangi sebanding.`);
    }
    catatan.push(`'Aul: jumlah fardhu ${teksPecahan(jumlahFardhu)} melebihi 1, semua bagian pasti dikurangi sebanding; ashabah tidak menerima sisa.`);
    if (ashabah) {
      for (const a of ashabah.anggota) {
        if (!total.has(a.kunci)) {
          total.set(a.kunci, NOL);
          dasarAkhir.set(a.kunci, 'Ashabah, tetapi sisa habis karena \'aul menaikkan penyebut.');
        }
      }
    }
  } else if (bandingP(jumlahFardhu, SATU) < 0) {
    const sisa = kurangP(SATU, jumlahFardhu);
    if (ashabah) {
      const bobotTotal = ashabah.anggota.reduce((s, a) => s + a.bobot, 0);
      for (const a of ashabah.anggota) {
        const tambahan = kaliP(sisa, pec(a.bobot, bobotTotal));
        total.set(a.kunci, tambahP(total.get(a.kunci) ?? NOL, tambahan));
        const sebelum = dasarAkhir.get(a.kunci);
        dasarAkhir.set(a.kunci, sebelum ? `${sebelum} ${ashabah.dasar}` : ashabah.dasar);
      }
    } else {
      // Radd: sisa kembali ke ahli waris nasab penerima fardhu,
      // pasangan tidak menerima radd (jumhur).
      const penerima = [...fardhu.entries()]
        .filter(([k]) => k !== 'suami' && k !== 'istri');
      const jumlahNasab = penerima.reduce((s, [, f]) => tambahP(s, f.bagian), NOL);
      if (penerima.length > 0 && bandingP(jumlahNasab, NOL) > 0) {
        radd = true;
        for (const [k, f] of penerima) {
          const tambahan = kaliP(sisa, bagiP(f.bagian, jumlahNasab));
          total.set(k, tambahP(f.bagian, tambahan));
          dasarAkhir.set(k, `${f.dasar} Sisa dikembalikan secara radd sebanding bagian pasti (pasangan tidak menerima radd).`);
        }
        catatan.push('Radd: tidak ada ashabah, sisa dikembalikan kepada ahli waris nasab penerima bagian pasti sebanding bagiannya; pasangan tidak menerima radd.');
      } else {
        sisaEksplisit = sisa;
        catatan.push('Sisa tidak diradd ke pasangan dan tidak ada ahli waris nasab penerima radd pada susunan ini — sisa ditampilkan eksplisit untuk musyawarah/baitul mal, tidak hilang.');
      }
    }
  } else if (ashabah) {
    for (const a of ashabah.anggota) {
      if (!total.has(a.kunci)) {
        total.set(a.kunci, NOL);
        dasarAkhir.set(a.kunci, 'Ashabah, tetapi bagian pasti sudah menghabiskan harta sehingga sisa nol.');
      }
    }
  }
  if (umariyyatain) catatan.push('Umariyyatain: ibu 1/3 dari sisa sesudah pasangan, ayah mengambil sisanya.');

  const baris: BarisWaris[] = [];
  for (const m of AHLI_WARIS) {
    const n = c(m.kunci);
    if (n === 0) continue;
    if (terhalang.has(m.kunci)) {
      baris.push({ kunci: m.kunci, label: m.label, jumlah: n, total: NOL, perOrang: NOL,
        status: 'terhalang', dasar: terhalang.get(m.kunci)! });
    } else {
      const t = total.get(m.kunci) ?? NOL;
      baris.push({ kunci: m.kunci, label: m.label, jumlah: n, total: t,
        perOrang: bagiP(t, pec(n)), status: 'berhak',
        dasar: dasarAkhir.get(m.kunci) ?? 'Tidak menerima bagian pada susunan ini.' });
    }
  }
  if (bandingP(sisaEksplisit, NOL) > 0) {
    baris.push({ kunci: 'sisa', label: 'Sisa — baitul mal / musyawarah', jumlah: 0,
      total: sisaEksplisit, perOrang: sisaEksplisit, status: 'sisa',
      dasar: 'Sisa eksplisit: tidak diradd ke pasangan dan tidak ada penerima radd nasab pada susunan ini.' });
  }
  return { status: 'ok', baris, catatan, aul, radd, umariyyatain };
}

// ---------- Harta: jenazah -> utang -> wasiat -> waris ----------
export interface HasilHarta {
  harta: number; jenazahDibayar: number; utangDibayar: number;
  wasiatDibayar: number; bersih: number;
  batasWasiat: Pecahan; // 1/3 sisa sesudah jenazah+utang (eksak)
  peringatan: string[];
}
export function hitungHartaBersih(input: {
  harta?: number | null; jenazah?: number | null;
  utang?: number | null; wasiat?: number | null;
}): HasilHarta | null {
  const ambil = (x: number | null | undefined) =>
    x === null || x === undefined ? 0 : x;
  const harta = ambil(input.harta), jenazah = ambil(input.jenazah);
  const utang = ambil(input.utang), wasiat = ambil(input.wasiat);
  for (const v of [harta, jenazah, utang, wasiat]) {
    if (!Number.isFinite(v) || v < 0 || !Number.isInteger(v)) return null;
  }
  const peringatan: string[] = [];
  let sisa = harta;
  const bayar = (nama: string, minta: number) => {
    const dibayar = Math.min(minta, sisa);
    if (minta > sisa) {
      peringatan.push(`${nama} melebihi harta yang tersisa pada urutannya — yang dapat dibayar dari harta ini hanya sebagian, kekurangannya tidak ditutupi diam-diam.`);
    }
    sisa -= dibayar;
    return dibayar;
  };
  const jenazahDibayar = bayar('Biaya jenazah', jenazah);
  const utangDibayar = bayar('Utang', utang);
  const batasWasiat = pec(BigInt(sisa), 3n);
  if (wasiat > 0 && bandingP(pec(wasiat), batasWasiat) > 0) {
    peringatan.push('Wasiat melebihi sepertiga sisa sesudah biaya jenazah dan utang. Kelebihan di atas sepertiga pada umumnya memerlukan persetujuan para ahli waris — angka wasiat tetap dikurangkan sesuai isianmu agar terlihat, bukan diblokir diam-diam; musyawarahkan sebelum membagi.');
  }
  const wasiatDibayar = bayar('Wasiat', wasiat);
  return { harta, jenazahDibayar, utangDibayar, wasiatDibayar,
    bersih: sisa, batasWasiat, peringatan };
}

// ---------- Alokasi rupiah & persen (sisa terbesar) ----------
// Pecahan eksak adalah sumber kebenaran. Rupiah/persen dibulatkan
// dengan metode sisa terbesar (largest remainder): lantai dulu,
// sisa rupiah/perseratus persen dibagikan satu-satu ke sisa
// pecahan terbesar; seri diputus urutan baris. Total persis sama
// dengan harta bersih / 100,00%.
export function alokasiSisaTerbesar(bagian: Pecahan[], totalUnit: number): number[] {
  if (!Number.isInteger(totalUnit) || totalUnit < 0) return bagian.map(() => 0);
  const total = BigInt(totalUnit);
  const lantai = bagian.map((p) => (p.n * total) / p.d);
  const sisaPecahan = bagian.map((p, i) => ({
    i, sisa: pec(p.n * total - lantai[i] * p.d, p.d),
  }));
  let teralokasi = lantai.reduce((s, x) => s + x, 0n);
  const urut = [...sisaPecahan].sort((a, b) =>
    bandingP(b.sisa, a.sisa) || a.i - b.i);
  const hasil = lantai.map((x) => Number(x));
  let idx = 0;
  while (teralokasi < total && urut.length > 0) {
    hasil[urut[idx % urut.length].i] += 1;
    teralokasi += 1n; idx += 1;
  }
  return hasil;
}
export const alokasiRupiah = (bagian: Pecahan[], bersih: number) =>
  alokasiSisaTerbesar(bagian, bersih);
/** Persen dalam perseratus (10000 = 100,00%), total tepat 10000. */
export const alokasiPersen = (bagian: Pecahan[]) =>
  alokasiSisaTerbesar(bagian, 10000);

export function formatPersen(perseratus: number): string {
  const utuh = Math.floor(perseratus / 100);
  const des = String(perseratus % 100).padStart(2, '0');
  return `${utuh},${des}%`;
}
export { LABEL as LABEL_WARIS };

/** Format rupiah penuh ber pemisah ribuan titik. */
export function formatRupiah(n: number): string {
  return 'Rp' + Math.round(Math.abs(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}
/** Parse input rupiah berformat ribuan; kosong -> null. */
export function parseRupiah(teks: string): number | null {
  const digit = String(teks ?? '').replace(/[^\d]/g, '');
  if (!digit) return null;
  const n = Number(digit);
  return Number.isFinite(n) ? n : null;
}
