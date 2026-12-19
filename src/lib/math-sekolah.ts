// math-sekolah-suite (Wave F flagship): penyelesaian berlangkah Bahasa
// Indonesia untuk topik sekolah. Setiap fungsi mengembalikan hasil akhir
// DAN langkah pengerjaan yang bisa ditampilkan satu-satu (papan tulis),
// bukan hanya jawaban. Semua murni dan teruji; faktorial memakai BigInt.

export interface Langkah { judul: string; isi: string }
export interface Penyelesaian { hasil: string; langkah: Langkah[] }

export function fmt(n: number, maksDesimal = 4): string {
  if (!Number.isFinite(n)) return '—';
  const r = Math.round(n * 10 ** maksDesimal) / 10 ** maksDesimal;
  return r.toLocaleString('id-ID', { maximumFractionDigits: maksDesimal });
}
export function fpb(a: number, b: number): number {
  a = Math.abs(Math.round(a)); b = Math.abs(Math.round(b));
  while (b) { [a, b] = [b, a % b]; }
  return a;
}
export function kpk(a: number, b: number): number {
  return a === 0 || b === 0 ? 0 : Math.abs(a * b) / fpb(a, b);
}
/** Faktorisasi prima: Map prima -> pangkat, plus urutan pembagian. */
export function faktorisasi(n: number): { pangkat: Map<number, number>; pembagian: { dari: number; prima: number; hasil: number }[] } {
  let sisa = Math.abs(Math.round(n));
  const pangkat = new Map<number, number>();
  const pembagian: { dari: number; prima: number; hasil: number }[] = [];
  for (let p = 2; p * p <= sisa; p += p === 2 ? 1 : 2) {
    while (sisa % p === 0) {
      pembagian.push({ dari: sisa, prima: p, hasil: sisa / p });
      pangkat.set(p, (pangkat.get(p) ?? 0) + 1);
      sisa /= p;
    }
  }
  if (sisa > 1) {
    pembagian.push({ dari: sisa, prima: sisa, hasil: 1 });
    pangkat.set(sisa, (pangkat.get(sisa) ?? 0) + 1);
  }
  return { pangkat, pembagian };
}
const sup = (p: number) => String(p).split('').map((d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(d)]).join('');
export function bentukPangkat(pangkat: Map<number, number>): string {
  return [...pangkat.entries()].map(([p, e]) => (e === 1 ? `${p}` : `${p}${sup(e)}`)).join(' × ') || '1';
}

export function selesaiFaktorisasi(n: number): Penyelesaian {
  n = Math.round(n);
  if (n < 2) return { hasil: `${n} bukan bilangan komposit/prima yang difaktorkan (mulai dari 2).`, langkah: [] };
  const { pangkat, pembagian } = faktorisasi(n);
  const prima = pangkat.size === 1 && pangkat.get(n) === 1;
  return {
    hasil: prima ? `${n} adalah bilangan prima.` : `${n} = ${bentukPangkat(pangkat)}`,
    langkah: [
      { judul: 'Bagi dengan bilangan prima terkecil', isi: pembagian.map((d) => `${d.dari} ÷ ${d.prima} = ${d.hasil}`).join('\n') },
      { judul: 'Kumpulkan faktor primanya', isi: pembagian.map((d) => d.prima).join(' × ') + ` = ${n}` },
      { judul: 'Tulis sebagai pangkat', isi: `${n} = ${bentukPangkat(pangkat)}${prima ? ' — hanya punya faktor 1 dan dirinya, jadi prima.' : ''}` },
    ],
  };
}

export function selesaiFpbKpk(a: number, b: number): Penyelesaian {
  a = Math.round(a); b = Math.round(b);
  const fa = faktorisasi(a), fb = faktorisasi(b);
  const prima = [...new Set([...fa.pangkat.keys(), ...fb.pangkat.keys()])].sort((x, y) => x - y);
  const ambilFpb = prima.filter((p) => fa.pangkat.has(p) && fb.pangkat.has(p))
    .map((p) => `${p}${sup(Math.min(fa.pangkat.get(p)!, fb.pangkat.get(p)!))}`);
  const ambilKpk = prima.map((p) => `${p}${sup(Math.max(fa.pangkat.get(p) ?? 0, fb.pangkat.get(p) ?? 0))}`);
  // Euclid sebagai pembanding
  const euclid: string[] = [];
  let [x, y] = [Math.abs(a), Math.abs(b)];
  while (y) { euclid.push(`${x} = ${Math.floor(x / y)} × ${y} + ${x % y}`); [x, y] = [y, x % y]; }
  return {
    hasil: `FPB(${a}, ${b}) = ${fpb(a, b)} · KPK(${a}, ${b}) = ${kpk(a, b)}`,
    langkah: [
      { judul: 'Faktorisasi prima kedua bilangan', isi: `${a} = ${bentukPangkat(fa.pangkat)}\n${b} = ${bentukPangkat(fb.pangkat)}` },
      { judul: 'FPB: prima bersama, pangkat terkecil', isi: ambilFpb.length ? `${ambilFpb.join(' × ')} = ${fpb(a, b)}` : `Tidak ada prima bersama, jadi FPB = 1 (relatif prima).` },
      { judul: 'KPK: semua prima, pangkat terbesar', isi: `${ambilKpk.join(' × ')} = ${kpk(a, b)}` },
      { judul: 'Cek silang dengan algoritma Euclid', isi: euclid.join('\n') + `\nSisa terakhir bukan nol = ${fpb(a, b)} ✓ dan FPB × KPK = ${fpb(a, b)} × ${kpk(a, b)} = ${fpb(a, b) * kpk(a, b)} = ${a} × ${b} ✓` },
    ],
  };
}

export type OperasiPecahan = '+' | '-' | '×' | '÷';
export function selesaiPecahan(a: number, b: number, op: OperasiPecahan, c: number, d: number): Penyelesaian {
  if (b === 0 || d === 0) return { hasil: 'Penyebut tidak boleh nol.', langkah: [] };
  let pembilang: number, penyebut: number;
  const langkah: Langkah[] = [];
  if (op === '+' || op === '-') {
    const k = kpk(b, d);
    langkah.push({ judul: 'Samakan penyebut (KPK penyebut)', isi: `KPK(${b}, ${d}) = ${k}\n${a}/${b} = ${a * (k / b)}/${k} dan ${c}/${d} = ${c * (k / d)}/${k}` });
    pembilang = op === '+' ? a * (k / b) + c * (k / d) : a * (k / b) - c * (k / d);
    penyebut = k;
    langkah.push({ judul: op === '+' ? 'Jumlahkan pembilang' : 'Kurangkan pembilang', isi: `${a * (k / b)} ${op} ${c * (k / d)} = ${pembilang}, jadi ${pembilang}/${penyebut}` });
  } else if (op === '×') {
    pembilang = a * c; penyebut = b * d;
    langkah.push({ judul: 'Kalikan pembilang dan penyebut', isi: `(${a} × ${c}) / (${b} × ${d}) = ${pembilang}/${penyebut}` });
  } else {
    if (c === 0) return { hasil: 'Tidak bisa membagi dengan nol.', langkah: [] };
    langkah.push({ judul: 'Balik pecahan kedua, lalu kalikan', isi: `${a}/${b} ÷ ${c}/${d} = ${a}/${b} × ${d}/${c}` });
    pembilang = a * d; penyebut = b * c;
    langkah.push({ judul: 'Kalikan', isi: `(${a} × ${d}) / (${b} × ${c}) = ${pembilang}/${penyebut}` });
  }
  const g = fpb(pembilang, penyebut) || 1;
  const ps = pembilang / g, qs = penyebut / g;
  if (g > 1) langkah.push({ judul: 'Sederhanakan (bagi FPB)', isi: `FPB(${Math.abs(pembilang)}, ${Math.abs(penyebut)}) = ${g}, jadi ${pembilang}/${penyebut} = ${ps}/${qs}` });
  const campuran = qs !== 0 && Math.abs(ps) > Math.abs(qs)
    ? ` = ${Math.trunc(ps / qs)} ${Math.abs(ps % qs)}/${Math.abs(qs)} (pecahan campuran)` : '';
  return { hasil: `${a}/${b} ${op} ${c}/${d} = ${ps}/${qs}${campuran} ≈ ${fmt(ps / qs)}`, langkah };
}

export function selesaiLinear(a: number, b: number, c: number): Penyelesaian {
  // a x + b = c
  if (a === 0) return { hasil: b === c ? 'Semua x memenuhi (0x + b = b).' : 'Tidak ada penyelesaian (a = 0 tetapi b ≠ c).', langkah: [] };
  const x = (c - b) / a;
  return {
    hasil: `x = ${fmt(x)}`,
    langkah: [
      { judul: 'Tulis persamaannya', isi: `${fmt(a)}x ${b >= 0 ? '+' : '−'} ${fmt(Math.abs(b))} = ${fmt(c)}` },
      { judul: 'Pindahkan konstanta ke kanan', isi: `${fmt(a)}x = ${fmt(c)} ${b >= 0 ? '−' : '+'} ${fmt(Math.abs(b))} = ${fmt(c - b)}` },
      { judul: 'Bagi kedua ruas dengan koefisien x', isi: `x = ${fmt(c - b)} ÷ ${fmt(a)} = ${fmt(x)}` },
      { judul: 'Periksa dengan substitusi', isi: `${fmt(a)} × ${fmt(x)} ${b >= 0 ? '+' : '−'} ${fmt(Math.abs(b))} = ${fmt(a * x + b)} ✓ sama dengan ruas kanan.` },
    ],
  };
}

export function selesaiKuadrat(a: number, b: number, c: number): Penyelesaian & { titik: { x: number; y: number }[]; puncak: { x: number; y: number } } {
  if (a === 0) return { hasil: 'a = 0 bukan persamaan kuadrat (itu linear).', langkah: [], titik: [], puncak: { x: 0, y: 0 } };
  const D = b * b - 4 * a * c;
  const xp = -b / (2 * a), yp = a * xp * xp + b * xp + c;
  const langkah: Langkah[] = [
    { judul: 'Kenali koefisien', isi: `a = ${fmt(a)}, b = ${fmt(b)}, c = ${fmt(c)} untuk ${fmt(a)}x² ${b >= 0 ? '+' : '−'} ${fmt(Math.abs(b))}x ${c >= 0 ? '+' : '−'} ${fmt(Math.abs(c))} = 0` },
    { judul: 'Hitung diskriminan D = b² − 4ac', isi: `D = ${fmt(b)}² − 4 × ${fmt(a)} × ${fmt(c)} = ${fmt(b * b)} − ${fmt(4 * a * c)} = ${fmt(D)}` },
  ];
  let hasil: string;
  if (D > 0) {
    const r = Math.sqrt(D);
    const x1 = (-b + r) / (2 * a), x2 = (-b - r) / (2 * a);
    langkah.push({ judul: 'D > 0: dua akar real berbeda', isi: `x = (−b ± √D) / 2a = (${fmt(-b)} ± ${fmt(r)}) / ${fmt(2 * a)}` });
    langkah.push({ judul: 'Hitung kedua akar', isi: `x₁ = (${fmt(-b)} + ${fmt(r)}) / ${fmt(2 * a)} = ${fmt(x1)}\nx₂ = (${fmt(-b)} − ${fmt(r)}) / ${fmt(2 * a)} = ${fmt(x2)}` });
    hasil = `x₁ = ${fmt(x1)}, x₂ = ${fmt(x2)}`;
  } else if (D === 0) {
    langkah.push({ judul: 'D = 0: akar kembar', isi: `x = −b / 2a = ${fmt(-b)} / ${fmt(2 * a)} = ${fmt(xp)}` });
    hasil = `x = ${fmt(xp)} (kembar)`;
  } else {
    langkah.push({ judul: 'D < 0: tidak ada akar real', isi: 'Parabola tidak memotong sumbu-x. Akar kompleks: x = (' + fmt(-b) + ' ± ' + fmt(Math.sqrt(-D)) + 'i) / ' + fmt(2 * a) });
    hasil = 'Tidak ada akar real (D < 0)';
  }
  langkah.push({ judul: 'Titik puncak & sumbu simetri', isi: `Sumbu simetri x = −b/2a = ${fmt(xp)}\nPuncak (${fmt(xp)}, ${fmt(yp)}) — ${a > 0 ? 'minimum (parabola membuka ke atas)' : 'maksimum (parabola membuka ke bawah)'}` });
  const rentang = Math.max(4, Math.abs(xp) + 3);
  const titik = Array.from({ length: 41 }, (_, i) => {
    const x = xp - rentang + (2 * rentang * i) / 40;
    return { x, y: a * x * x + b * x + c };
  });
  return { hasil, langkah, titik, puncak: { x: xp, y: yp } };
}

export function selesaiPersen(nilai: number, persen: number, mode: 'dari' | 'diskon' | 'naik'): Penyelesaian {
  const bagian = (nilai * persen) / 100;
  if (mode === 'dari') return {
    hasil: `${fmt(persen)}% dari ${fmt(nilai)} = ${fmt(bagian)}`,
    langkah: [
      { judul: 'Persen artinya per seratus', isi: `${fmt(persen)}% = ${fmt(persen)}/100 = ${fmt(persen / 100)}` },
      { judul: 'Kalikan dengan nilainya', isi: `${fmt(persen / 100)} × ${fmt(nilai)} = ${fmt(bagian)}` },
    ],
  };
  const akhir = mode === 'diskon' ? nilai - bagian : nilai + bagian;
  return {
    hasil: mode === 'diskon' ? `Harga akhir = ${fmt(akhir)} (hemat ${fmt(bagian)})` : `Nilai akhir = ${fmt(akhir)} (naik ${fmt(bagian)})`,
    langkah: [
      { judul: mode === 'diskon' ? 'Hitung besar diskon' : 'Hitung besar kenaikan', isi: `${fmt(persen)}% × ${fmt(nilai)} = ${fmt(bagian)}` },
      { judul: mode === 'diskon' ? 'Kurangkan dari harga awal' : 'Tambahkan ke nilai awal', isi: `${fmt(nilai)} ${mode === 'diskon' ? '−' : '+'} ${fmt(bagian)} = ${fmt(akhir)}` },
      { judul: 'Cara cepat satu langkah', isi: `${fmt(nilai)} × ${fmt(mode === 'diskon' ? 1 - persen / 100 : 1 + persen / 100)} = ${fmt(akhir)}` },
    ],
  };
}

export function selesaiStatistik(data: number[]): Penyelesaian {
  const bersih = data.filter((n) => Number.isFinite(n));
  if (!bersih.length) return { hasil: 'Masukkan data angka dulu.', langkah: [] };
  const urut = [...bersih].sort((a, b) => a - b);
  const jumlah = bersih.reduce((s, n) => s + n, 0);
  const rata = jumlah / bersih.length;
  const tengah = Math.floor(urut.length / 2);
  const median = urut.length % 2 ? urut[tengah] : (urut[tengah - 1] + urut[tengah]) / 2;
  const frek = new Map<number, number>();
  bersih.forEach((n) => frek.set(n, (frek.get(n) ?? 0) + 1));
  const maksFrek = Math.max(...frek.values());
  const modus = [...frek.entries()].filter(([, f]) => f === maksFrek).map(([n]) => n);
  return {
    hasil: `Rata-rata ${fmt(rata)} · Median ${fmt(median)} · Modus ${maksFrek > 1 ? modus.map((n) => fmt(n)).join(', ') : 'tidak ada'} · Jangkauan ${fmt(urut[urut.length - 1] - urut[0])}`,
    langkah: [
      { judul: 'Urutkan data', isi: urut.map((n) => fmt(n)).join(', ') + `  (${urut.length} data)` },
      { judul: 'Rata-rata = jumlah ÷ banyak data', isi: `(${bersih.map((n) => fmt(n)).join(' + ')}) ÷ ${bersih.length} = ${fmt(jumlah)} ÷ ${bersih.length} = ${fmt(rata)}` },
      { judul: 'Median = nilai tengah data terurut', isi: urut.length % 2 ? `Data ke-${tengah + 1} = ${fmt(median)}` : `Rata-rata dua data tengah: (${fmt(urut[tengah - 1])} + ${fmt(urut[tengah])}) ÷ 2 = ${fmt(median)}` },
      { judul: 'Modus = paling sering muncul', isi: maksFrek > 1 ? `${modus.map((n) => fmt(n)).join(', ')} muncul ${maksFrek} kali` : 'Semua nilai muncul sekali, jadi tidak ada modus.' },
      { judul: 'Jangkauan = terbesar − terkecil', isi: `${fmt(urut[urut.length - 1])} − ${fmt(urut[0])} = ${fmt(urut[urut.length - 1] - urut[0])}` },
    ],
  };
}

export function faktorialBig(n: number): bigint {
  let r = 1n;
  for (let i = 2n; i <= BigInt(n); i++) r *= i;
  return r;
}
export function selesaiFaktorial(n: number, r: number): Penyelesaian {
  n = Math.round(n); r = Math.round(r);
  if (n < 0 || n > 1000) return { hasil: 'n harus 0–1000.', langkah: [] };
  const urutan = n <= 12
    ? Array.from({ length: n }, (_, i) => n - i).join(' × ')
    : `${n} × ${n - 1} × … × 2 × 1`;
  const langkah: Langkah[] = [
    { judul: 'Faktorial: kalikan turun sampai 1', isi: `${n}! = ${urutan} = ${faktorialBig(n).toLocaleString('id-ID')}` },
  ];
  let hasil = `${n}! = ${faktorialBig(n).toLocaleString('id-ID')}`;
  if (r >= 0 && r <= n) {
    const P = faktorialBig(n) / faktorialBig(n - r);
    const C = P / faktorialBig(r);
    langkah.push({ judul: 'Permutasi: urutan diperhatikan', isi: `P(${n}, ${r}) = ${n}! / (${n}−${r})! = ${P.toLocaleString('id-ID')}` });
    langkah.push({ judul: 'Kombinasi: urutan tidak diperhatikan', isi: `C(${n}, ${r}) = ${n}! / (${r}! × (${n}−${r})!) = ${C.toLocaleString('id-ID')}\nCek: C = P ÷ ${r}! = ${P.toLocaleString('id-ID')} ÷ ${faktorialBig(r).toLocaleString('id-ID')} ✓` });
    hasil += ` · P(${n},${r}) = ${P.toLocaleString('id-ID')} · C(${n},${r}) = ${C.toLocaleString('id-ID')}`;
  }
  langkah.push({ judul: 'Kenapa BigInt?', isi: 'Faktorial tumbuh sangat cepat; 21! sudah melewati bilangan bulat aman JavaScript, jadi dihitung persis dengan BigInt.' });
  return { hasil, langkah };
}

export function selesaiBarisan(a: number, bedaAtauRasio: number, n: number, jenis: 'aritmetika' | 'geometri'): Penyelesaian {
  n = Math.max(1, Math.round(n));
  const suku = (i: number) => jenis === 'aritmetika' ? a + (i - 1) * bedaAtauRasio : a * bedaAtauRasio ** (i - 1);
  const awal = Array.from({ length: Math.min(6, n) }, (_, i) => fmt(suku(i + 1))).join(', ');
  const un = suku(n);
  const sn = jenis === 'aritmetika'
    ? (n / 2) * (2 * a + (n - 1) * bedaAtauRasio)
    : bedaAtauRasio === 1 ? a * n : (a * (bedaAtauRasio ** n - 1)) / (bedaAtauRasio - 1);
  const nama = jenis === 'aritmetika' ? `beda b = ${fmt(bedaAtauRasio)}` : `rasio r = ${fmt(bedaAtauRasio)}`;
  return {
    hasil: `U${n} = ${fmt(un)} · S${n} (jumlah ${n} suku pertama) = ${fmt(sn)}`,
    langkah: [
      { judul: `Kenali barisannya (${nama})`, isi: `Suku awal: ${awal}${n > 6 ? ', …' : ''}` },
      jenis === 'aritmetika'
        ? { judul: 'Suku ke-n: Un = a + (n−1)b', isi: `U${n} = ${fmt(a)} + (${n}−1) × ${fmt(bedaAtauRasio)} = ${fmt(a)} + ${fmt((n - 1) * bedaAtauRasio)} = ${fmt(un)}` }
        : { judul: 'Suku ke-n: Un = a × r^(n−1)', isi: `U${n} = ${fmt(a)} × ${fmt(bedaAtauRasio)}^${n - 1} = ${fmt(un)}` },
      jenis === 'aritmetika'
        ? { judul: 'Jumlah: Sn = n/2 × (2a + (n−1)b)', isi: `S${n} = ${n}/2 × (2×${fmt(a)} + ${n - 1}×${fmt(bedaAtauRasio)}) = ${fmt(sn)}` }
        : { judul: 'Jumlah: Sn = a(r^n − 1)/(r − 1)', isi: bedaAtauRasio === 1 ? `r = 1, jadi S${n} = ${n} × ${fmt(a)} = ${fmt(sn)}` : `S${n} = ${fmt(a)} × (${fmt(bedaAtauRasio)}^${n} − 1) / (${fmt(bedaAtauRasio)} − 1) = ${fmt(sn)}` },
    ],
  };
}

/** Soal latihan acak per topik (rng dapat disuntik untuk tes). */
export function buatSoal(topik: string, rng: () => number = Math.random): { soal: string; jawaban: number; pembahasan: string } {
  const bulat = (min: number, maks: number) => min + Math.floor(rng() * (maks - min + 1));
  switch (topik) {
    case 'fpb-kpk': {
      const a = bulat(6, 36), b = bulat(6, 36);
      return { soal: `Berapa FPB dari ${a} dan ${b}?`, jawaban: fpb(a, b), pembahasan: selesaiFpbKpk(a, b).hasil };
    }
    case 'pecahan': {
      const b = bulat(2, 9), d = bulat(2, 9), a = bulat(1, 8), c = bulat(1, 8);
      const nilai = a / b + c / d;
      return { soal: `Berapa ${a}/${b} + ${c}/${d}? (jawab desimal, mis. 1,25)`, jawaban: Math.round(nilai * 10000) / 10000, pembahasan: selesaiPecahan(a, b, '+', c, d).hasil };
    }
    case 'linear': {
      const x = bulat(-9, 15), a = bulat(2, 9), b = bulat(-10, 20);
      return { soal: `Jika ${a}x ${b >= 0 ? '+' : '−'} ${Math.abs(b)} = ${a * x + b}, berapa x?`, jawaban: x, pembahasan: selesaiLinear(a, b, a * x + b).hasil };
    }
    case 'persen': {
      const nilai = bulat(2, 40) * 5000, persen = [10, 20, 25, 40, 50][bulat(0, 4)];
      return { soal: `Harga ${nilai.toLocaleString('id-ID')} didiskon ${persen}%. Berapa harga akhirnya?`, jawaban: nilai * (1 - persen / 100), pembahasan: selesaiPersen(nilai, persen, 'diskon').hasil };
    }
    case 'barisan': {
      const a = bulat(1, 20), beda = bulat(2, 9), n = bulat(5, 15);
      return { soal: `Barisan aritmetika mulai ${a} dengan beda ${beda}. Berapa suku ke-${n}?`, jawaban: a + (n - 1) * beda, pembahasan: selesaiBarisan(a, beda, n, 'aritmetika').hasil };
    }
    default: {
      const n = bulat(4, 8);
      return { soal: `Berapa ${n}! (faktorial)?`, jawaban: Number(faktorialBig(n)), pembahasan: selesaiFaktorial(n, 0).hasil };
    }
  }
}
