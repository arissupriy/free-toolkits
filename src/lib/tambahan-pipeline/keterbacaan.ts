// keterbacaan-teks (TAM-3, spec §5.5.2): skor keterbacaan
// Bahasa Indonesia sebagai INDIKATOR RELATIF. Rumus adaptasi
// Indonesia berstatus UNVERIFIED (U6 rencana Fase 6): tidak ada
// standar resmi yang diklaim, dan Flesch Inggris mentah TIDAK
// dipakai karena dikalibrasi untuk bahasa Inggris (kata Inggris
// jauh lebih pendek per suku kata daripada kata Indonesia).
// Yang ditampilkan selalu komponennya — rata-rata kata/kalimat,
// suku kata/kata, kata sulit, kalimat panjang — skor hanya
// ringkasan berbobot dari komponen itu untuk membandingkan
// teks dengan teks, bukan memvonis kualitas.

const VOKAL = 'aiueo';
const DIFTONG = new Set(['ai', 'au', 'ei', 'oi']);

/**
 * Hitung suku kata satu kata Indonesia (heuristik vokal):
 * tiap vokal = satu suku kata, kecuali diftong ai/au/ei/oi yang
 * menyatu bila di akhir kata (pan-dai, ka-lau) atau di suku
 * terbuka (sau-da-ra, kai-dah). Diftong di suku tertutup akhir
 * terpisah (ma-in, da-un, ba-ik, a-ir). Hiatus lain (ia, ua,
 * ea, aa, ...) selalu terpisah (di-a, bu-at, ke-a-da-an).
 * Kata tanpa vokal (singkatan "KTP") dihitung 1.
 */
export function hitungSukuKata(kata: string): number {
  const w = kata.toLowerCase().replace(/[^a-zà-ÿ]/g, '');
  if (!w) return 0;
  let n = 0;
  for (let i = 0; i < w.length; i++) {
    if (!VOKAL.includes(w[i])) continue;
    const pasangan = w.slice(i, i + 2);
    if (DIFTONG.has(pasangan)) {
      const sesudah = w.slice(i + 2);
      const diAkhir = sesudah.length === 0;
      // suku terbuka: konsonan lalu vokal (sau-da-ra)
      const terbuka = /^[^aiueo][aiueo]/.test(sesudah);
      if (diAkhir || terbuka) { n++; i++; continue; }
    }
    n++;
  }
  return Math.max(1, n);
}

export interface KalimatAnalisis {
  teks: string;
  kata: number;
  sukuKata: number;
  kataSulit: string[];
  tingkat: 'mudah' | 'sedang' | 'sulit';
}

export interface HasilKeterbacaan {
  cukup: boolean;
  totalKata: number;
  totalKalimat: number;
  totalSukuKata: number;
  rataKataPerKalimat: number;
  rataSukuPerKata: number;
  kataSulit: { kata: string; suku: number; alasan: string }[];
  persenKataSulit: number;
  kalimatPanjang: number;
  persenKalimatPanjang: number;
  kalimat: KalimatAnalisis[];
  /** 0..100 indikator relatif; null bila teks terlalu pendek. */
  skor: number | null;
  label: string;
  saran: string[];
}

const ABREV = /\b(dr|drs|ir|no|jl|prof|st|h|hj|s\.pd|m\.pd|s\.kom|rp|dll|dsb|dst|a\.n|u\.p)\./gi;

/** Pecah teks jadi kalimat (singkatan umum tidak memotong). */
export function pisahKalimat(teks: string): string[] {
  const aman = teks.replace(ABREV, (m) => m.replace(/\./g, ''));
  return aman.split(/(?<=[.!?…])\s+|\n{2,}/)
    .map((s) => s.replace(//g, '.').trim())
    .filter((s) => /[\p{L}\p{N}]/u.test(s));
}

export function kataDari(teks: string): string[] {
  return teks.match(/[\p{L}][\p{L}'’-]*/gu) ?? [];
}

/** Kata sulit: >=4 suku kata (kata Indonesia panjang) — alasan eksplisit. */
export function alasanSulit(kata: string): string | null {
  const suku = hitungSukuKata(kata);
  if (suku >= 5) return `${suku} suku kata — sangat panjang, pertimbangkan kata yang lebih pendek bila ada padanannya`;
  if (suku === 4) return '4 suku kata — kata panjang; wajar untuk istilah teknis, berat bila menumpuk';
  return null;
}

export function analisisKeterbacaan(teks: string): HasilKeterbacaan {
  const kalimatMentah = pisahKalimat(teks);
  const semuaKata = kataDari(teks);
  const totalKata = semuaKata.length;
  const kalimat: KalimatAnalisis[] = kalimatMentah.map((k) => {
    const kata = kataDari(k);
    const sulit = kata.filter((w) => alasanSulit(w));
    const tingkat = kata.length > 25 || sulit.length / Math.max(1, kata.length) > 0.3
      ? 'sulit' : kata.length > 15 || sulit.length / Math.max(1, kata.length) > 0.18
        ? 'sedang' : 'mudah';
    return {
      teks: k, kata: kata.length,
      sukuKata: kata.reduce((a, w) => a + hitungSukuKata(w), 0),
      kataSulit: sulit, tingkat,
    };
  });
  const totalSukuKata = semuaKata.reduce((a, w) => a + hitungSukuKata(w), 0);
  const petaSulit = new Map<string, { kata: string; suku: number; alasan: string }>();
  for (const w of semuaKata) {
    const alasan = alasanSulit(w);
    if (alasan && !petaSulit.has(w.toLowerCase())) {
      petaSulit.set(w.toLowerCase(), { kata: w, suku: hitungSukuKata(w), alasan });
    }
  }
  const jumlahSulit = semuaKata.filter((w) => alasanSulit(w)).length;
  const kalimatPanjang = kalimat.filter((k) => k.kata > 25).length;
  const rataKata = kalimat.length ? totalKata / kalimat.length : 0;
  const rataSuku = totalKata ? totalSukuKata / totalKata : 0;
  const persenSulit = totalKata ? (jumlahSulit / totalKata) * 100 : 0;
  const persenPanjang = kalimat.length ? (kalimatPanjang / kalimat.length) * 100 : 0;
  const cukup = totalKata >= 30 && kalimat.length >= 3;

  // Skor relatif: penalti komponen terhadap patokan prosa umum
  // Indonesia (kalimat ~13 kata, ~2,25 suku/kata — kata
  // Indonesia berimbuhan jauh lebih panjang daripada kata
  // Inggris, jadi patokan Flesch tidak bisa dipinjam).
  // Kalibrasi bobot dari korpus contoh berlabel di tes TAM-3
  // (teks anak sederhana ~95, contoh campuran ~69, birokrasi
  // berat ~4). Bukan standar resmi (U6).
  let skor: number | null = null;
  let label = 'Teks terlalu pendek';
  if (cukup) {
    const penaltiKalimat = Math.max(0, rataKata - 13) * 1.5;
    const penaltiSuku = Math.max(0, rataSuku - 2.25) * 32;
    const penaltiSulit = persenSulit * 0.45;
    const penaltiPanjang = persenPanjang * 0.2;
    skor = Math.round(Math.min(100, Math.max(0,
      100 - penaltiKalimat - penaltiSuku - penaltiSulit - penaltiPanjang)));
    label = skor >= 80 ? 'Sangat mudah dibaca'
      : skor >= 65 ? 'Mudah dibaca'
      : skor >= 50 ? 'Sedang'
      : skor >= 35 ? 'Sulit — perlu penyederhanaan'
      : 'Sangat sulit — pecah dan sederhanakan';
  }

  const saran: string[] = [];
  if (!cukup) {
    saran.push(`Teks baru ${totalKata} kata / ${kalimat.length} kalimat — skor butuh minimal 30 kata dan 3 kalimat agar bermakna. Komponen di bawah tetap ditampilkan apa adanya.`);
  } else {
    const terpanjang = [...kalimat].sort((a, b) => b.kata - a.kata)[0];
    if (terpanjang && terpanjang.kata > 25) {
      saran.push(`Kalimat terpanjang ${terpanjang.kata} kata: “${terpanjang.teks.slice(0, 140)}${terpanjang.teks.length > 140 ? '…' : ''}” — coba potong di koma atau kata penghubung (dan, tetapi, sehingga, karena) menjadi dua kalimat.`);
    }
    if (rataKata > 20) saran.push(`Rata-rata ${rataKata.toFixed(1).replace('.', ',')} kata per kalimat itu panjang untuk pembaca umum; targetkan mayoritas kalimat di bawah 20 kata.`);
    if (persenSulit > 15) saran.push(`${persenSulit.toFixed(0)}% kata berkategori sulit (≥4 suku kata). Istilah teknis yang memang perlu jangan diganti membabi buta — tetapi kata panjang non-teknis biasanya punya padanan lebih pendek.`);
    if (kalimatPanjang > 0) saran.push(`${kalimatPanjang} kalimat melebihi 25 kata (sorotan merah). Satu kalimat satu gagasan utama biasanya lebih mudah diikuti.`);
    if (!saran.length) saran.push('Struktur kalimat dan pilihan kata sudah ringan. Skor ini indikator relatif — tetap baca keras-keras sekali untuk memeriksa alurnya.');
  }

  return {
    cukup, totalKata, totalKalimat: kalimat.length, totalSukuKata,
    rataKataPerKalimat: rataKata, rataSukuPerKata: rataSuku,
    kataSulit: [...petaSulit.values()].sort((a, b) => b.suku - a.suku),
    persenKataSulit: persenSulit, kalimatPanjang,
    persenKalimatPanjang: persenPanjang, kalimat, skor, label, saran,
  };
}

export function laporanKeterbacaan(h: HasilKeterbacaan, md = false): string {
  const b = md ? '**' : '';
  const baris = [
    md ? '# Laporan Keterbacaan Teks' : 'LAPORAN KETERBACAAN TEKS',
    '',
    `${b}Skor indikator relatif:${b} ${h.skor === null ? '— (teks terlalu pendek)' : `${h.skor}/100 — ${h.label}`}`,
    'Catatan: bukan standar resmi Indonesia; rumus Flesch Inggris tidak dipakai. Skor membandingkan teks dengan teks.',
    '',
    `${b}Komponen:${b}`,
    `- ${h.totalKata} kata · ${h.totalKalimat} kalimat · ${h.totalSukuKata} suku kata`,
    `- Rata-rata ${h.rataKataPerKalimat.toFixed(1).replace('.', ',')} kata/kalimat`,
    `- Rata-rata ${h.rataSukuPerKata.toFixed(2).replace('.', ',')} suku kata/kata`,
    `- Kata sulit (≥4 suku kata): ${h.persenKataSulit.toFixed(1).replace('.', ',')}%`,
    `- Kalimat >25 kata: ${h.kalimatPanjang} (${h.persenKalimatPanjang.toFixed(0)}%)`,
    '',
    `${b}Saran:${b}`,
    ...h.saran.map((s) => `- ${s}`),
  ];
  if (h.kataSulit.length) {
    baris.push('', `${b}Kata sulit terdaftar:${b}`,
      ...h.kataSulit.slice(0, 40).map((k) => `- ${k.kata} (${k.suku} suku kata)`));
  }
  baris.push('', 'Dihasilkan lokal di browser — free-toolkits (arc.ai.id)');
  return baris.join('\n') + '\n';
}

export const CONTOH_KETERBACAAN = `Pagi ini warga kampung kami bergotong royong membersihkan selokan yang tersumbat. Anak-anak ikut membantu membawa karung dan sapu lidi. Dalam dua jam, air yang semula menggenang mulai mengalir lancar lagi.

Kegiatan sederhana seperti ini membuat lingkungan terasa lebih sehat dan akrab. Tetangga yang jarang bertemu jadi saling menyapa. Ketua RT berharap kerja bakti bisa dilakukan setiap bulan.

Namun, pelaksanaan program pemberdayaan masyarakat yang berkelanjutan memerlukan perencanaan yang komprehensif, koordinasi antarpemangku kepentingan, serta mekanisme pemantauan dan evaluasi yang terstruktur agar kebermanfaatannya dapat dipertanggungjawabkan secara transparan kepada seluruh pihak yang terlibat dalam penyelenggaraan kegiatan tersebut.`;
