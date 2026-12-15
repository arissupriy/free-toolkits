// Logika murni TAM-2 (Fase 6): pdf-booklet spec §5.2.8,
// potong-halaman-pdf §5.2.9, bandingkan-pdf §5.2.7.
// Tanpa DOM/pdf-lib agar urutan booklet, geometri crop
// (termasuk rotasi halaman), dan diff teks dikunci unit
// test fixture. Engine tulis ada di pdf-tam2-engine.ts,
// render kanvas bersama di pdf-pipeline/page-canvas.ts.

export const PT_PER_MM = 72 / 25.4;
export const mmKePt = (mm: number) => mm * PT_PER_MM;
export const ptKeMm = (pt: number) => pt / PT_PER_MM;

/** Kertas booklet/N-up (pt, potret). F4 = 210×330 mm. */
export const KERTAS = {
  A4: { label: 'A4', w: 595.28, h: 841.89 },
  F4: { label: 'F4', w: mmKePt(210), h: mmKePt(330) },
  Letter: { label: 'Letter', w: 612, h: 792 },
} as const;
export type KertasId = keyof typeof KERTAS;
export type ModeBooklet = 'booklet' | '2up' | '4up';
export type Orientasi = 'potret' | 'lanskap';

export function ukuranLembar(kertas: KertasId, orientasi: Orientasi) {
  const k = KERTAS[kertas];
  return orientasi === 'lanskap' ? { w: k.h, h: k.w } : { w: k.w, h: k.h };
}

/** Satu sisi lembar hasil: sel berisi nomor halaman 1-based
 * atau null (halaman kosong tambahan). */
export interface SisiLembar {
  sel: Array<number | null>;
  /** booklet: 'depan' | 'belakang'; N-up: null. */
  sisi: 'depan' | 'belakang' | null;
}

/**
 * Urutan booklet jilid tengah (saddle-stitch): dokumen
 * digenapkan ke kelipatan 4 dengan halaman kosong di akhir.
 * Lembar i (0-based) dari tumpukan terluar:
 *   depan    [N-2i,   2i+1]
 *   belakang [2i+2,   N-2i-1]
 * Fixture 8: [8,1][2,7][6,3][4,5]; 12 dan 16 di unit test.
 */
export function sisiBooklet(jumlahHalaman: number): SisiLembar[] {
  if (!Number.isInteger(jumlahHalaman) || jumlahHalaman < 1) return [];
  const n = Math.ceil(jumlahHalaman / 4) * 4;
  const sisi: SisiLembar[] = [];
  const sel = (p: number) => (p <= jumlahHalaman ? p : null);
  for (let i = 0; i < n / 4; i++) {
    sisi.push({ sel: [sel(n - 2 * i), sel(2 * i + 1)], sisi: 'depan' });
    sisi.push({ sel: [sel(2 * i + 2), sel(n - 2 * i - 1)], sisi: 'belakang' });
  }
  return sisi;
}

/** N-up berurutan: 2-up = 2 sel, 4-up = 4 sel per lembar. */
export function sisiNup(jumlahHalaman: number, perLembar: 2 | 4): SisiLembar[] {
  if (!Number.isInteger(jumlahHalaman) || jumlahHalaman < 1) return [];
  const sisi: SisiLembar[] = [];
  for (let dari = 1; dari <= jumlahHalaman; dari += perLembar) {
    const sel: Array<number | null> = [];
    for (let k = 0; k < perLembar; k++) {
      sel.push(dari + k <= jumlahHalaman ? dari + k : null);
    }
    sisi.push({ sel, sisi: null });
  }
  return sisi;
}

export function sisiUntukMode(mode: ModeBooklet, jumlahHalaman: number): SisiLembar[] {
  if (mode === 'booklet') return sisiBooklet(jumlahHalaman);
  return sisiNup(jumlahHalaman, mode === '2up' ? 2 : 4);
}

/** Halaman kosong yang ditambahkan mode booklet (0 untuk N-up
 * di luar sel terakhir yang memang kosong). */
export function halamanKosongBooklet(jumlahHalaman: number): number {
  if (jumlahHalaman < 1) return 0;
  return Math.ceil(jumlahHalaman / 4) * 4 - jumlahHalaman;
}

/** Petunjuk duplex yang benar per mode+orientasi lembar.
 * Booklet/2-up dua sel berdampingan: lipatan di tengah sisi
 * panjang lembar lanskap -> balik sisi pendek. 4-up potret
 * dibaca seperti halaman biasa -> balik sisi panjang. */
export function petunjukDuplex(mode: ModeBooklet, orientasi: Orientasi): string {
  if (mode === 'booklet') {
    return orientasi === 'lanskap'
      ? 'Cetak bolak-balik (duplex) dengan balik sisi pendek (short-edge), lalu lipat tumpukan di tengah dan jilid di lipatan. Urutan halaman sudah disusun untuk jilid tengah — jangan urutkan ulang.'
      : 'Cetak bolak-balik (duplex) dengan balik sisi panjang (long-edge), lalu lipat di tengah. Untuk booklet halaman potret, lembar lanskap biasanya lebih pas — coba orientasi Lanskap.';
  }
  if (mode === '2up') {
    return orientasi === 'lanskap'
      ? 'Cetak bolak-balik dengan balik sisi pendek (short-edge) agar halaman belakang tidak terbalik atas-bawah. Tanpa duplex: cetak sisi ganjil, balik tumpukan, lalu cetak sisi genap.'
      : 'Cetak bolak-balik dengan balik sisi panjang (long-edge). Tanpa duplex: cetak sisi ganjil, balik tumpukan, lalu cetak sisi genap.';
  }
  return orientasi === 'potret'
    ? 'Cetak bolak-balik dengan balik sisi panjang (long-edge) seperti dokumen biasa. Tanpa duplex: cetak sisi ganjil, balik tumpukan, lalu cetak sisi genap.'
    : 'Cetak bolak-balik dengan balik sisi pendek (short-edge). Tanpa duplex: cetak sisi ganjil, balik tumpukan, lalu cetak sisi genap.';
}

/**
 * Penempatan drawPage pdf-lib untuk halaman sumber berotasi.
 * embedPages mengabaikan /Rotate dan memakai CropBox sebagai
 * bounding box; konten lokal 0..embW × 0..embH. Agar hasil
 * tampil seperti sumber (viewer memutar CW sebesar rotasi),
 * drawPage diputar CW sebesar rotasi (rotate pdf-lib positif
 * = CCW, jadi negatif) dan titik asal digeser per kuadran.
 * Mengembalikan {x,y,width,height,rotate} siap drawPage,
 * dengan sel target (cx,cy,cw,ch) koordinat PDF (y ke atas).
 */
export function penempatanHalaman(
  embW: number, embH: number, rotasi: number,
  cx: number, cy: number, cw: number, ch: number,
) {
  const r = ((rotasi % 360) + 360) % 360;
  const tukar = r === 90 || r === 270;
  const dw = tukar ? embH : embW;
  const dh = tukar ? embW : embH;
  const s = Math.min(cw / dw, ch / dh);
  const w = dw * s;
  const h = dh * s;
  const tx = cx + (cw - w) / 2;
  const ty = cy + (ch - h) / 2;
  const asal = {
    0: { x: tx, y: ty },
    90: { x: tx, y: ty + h },
    180: { x: tx + w, y: ty + h },
    270: { x: tx + w, y: ty },
  }[r as 0 | 90 | 180 | 270] ?? { x: tx, y: ty };
  return {
    x: asal.x, y: asal.y,
    width: embW * s, height: embH * s,
    rotate: -r || 0, skala: s, lebarTampil: w, tinggiTampil: h,
  };
}

// ---------- Crop (potong margin) ----------

/** Fraksi terbuang dari tiap tepi tampilan halaman (0..0.9),
 * kiri/atas/kanan/bawah dalam orientasi tampil (sesudah
 * rotasi halaman), seperti yang dilihat pengguna. */
export interface CropFraksi { kiri: number; atas: number; kanan: number; bawah: number }

export const CROP_NOL: CropFraksi = { kiri: 0, atas: 0, kanan: 0, bawah: 0 };

export function jepitCrop(c: CropFraksi): CropFraksi {
  const j = (v: number) => Math.min(0.9, Math.max(0, Number.isFinite(v) ? v : 0));
  let { kiri, atas, kanan, bawah } = {
    kiri: j(c.kiri), atas: j(c.atas), kanan: j(c.kanan), bawah: j(c.bawah),
  };
  // Sisakan minimal 5% lebar/tinggi agar halaman tak lenyap.
  if (kiri + kanan > 0.95) {
    const f = 0.95 / (kiri + kanan); kiri *= f; kanan *= f;
  }
  if (atas + bawah > 0.95) {
    const f = 0.95 / (atas + bawah); atas *= f; bawah *= f;
  }
  return { kiri, atas, kanan, bawah };
}

/**
 * Kotak crop dalam koordinat PDF tak-berotasi (pt) dari
 * fraksi tampilan. cropBox = kotak tampil saat ini
 * {x,y,width,height} tak-berotasi; rotasi = /Rotate halaman
 * (CW). Pemetaan tepi tampilan -> sumbu PDF per rotasi
 * dikunci unit test (0/90/180/270).
 */
export function kotakCropPdf(
  cropBox: { x: number; y: number; width: number; height: number },
  rotasi: number, crop: CropFraksi,
) {
  const c = jepitCrop(crop);
  const { x, y, width: w, height: h } = cropBox;
  const r = ((rotasi % 360) + 360) % 360;
  let xMin: number, xMax: number, yMin: number, yMax: number;
  if (r === 90) {
    // Tampil: kiri=tepi bawah PDF, atas=tepi kiri PDF.
    xMin = x + c.atas * w; xMax = x + (1 - c.bawah) * w;
    yMin = y + c.kiri * h; yMax = y + (1 - c.kanan) * h;
  } else if (r === 180) {
    xMin = x + c.kanan * w; xMax = x + (1 - c.kiri) * w;
    yMin = y + c.atas * h; yMax = y + (1 - c.bawah) * h;
  } else if (r === 270) {
    xMin = x + c.bawah * w; xMax = x + (1 - c.atas) * w;
    yMin = y + c.kanan * h; yMax = y + (1 - c.kiri) * h;
  } else {
    xMin = x + c.kiri * w; xMax = x + (1 - c.kanan) * w;
    yMin = y + c.bawah * h; yMax = y + (1 - c.atas) * h;
  }
  return { x: xMin, y: yMin, width: xMax - xMin, height: yMax - yMin };
}

/** Dimensi tampil sesudah crop (mm) dari dimensi tampil awal. */
export function dimensiSesudahCrop(
  lebarMm: number, tinggiMm: number, crop: CropFraksi,
) {
  const c = jepitCrop(crop);
  return {
    lebarMm: lebarMm * (1 - c.kiri - c.kanan),
    tinggiMm: tinggiMm * (1 - c.atas - c.bawah),
  };
}

/** Preset rasio tengah: crop simetris agar aspek tampil =
 * target (lebar/tinggi). A4 potret 210/297, Letter 216/279,
 * persegi 1. */
export function cropPresetRasio(
  lebarMm: number, tinggiMm: number, targetRasio: number,
): CropFraksi {
  const rasio = lebarMm / tinggiMm;
  if (Math.abs(rasio - targetRasio) < 1e-6) return { ...CROP_NOL };
  if (rasio > targetRasio) {
    const buang = 1 - targetRasio / rasio;
    return { kiri: buang / 2, kanan: buang / 2, atas: 0, bawah: 0 };
  }
  const buang = 1 - rasio / targetRasio;
  return { kiri: 0, kanan: 0, atas: buang / 2, bawah: buang / 2 };
}

export interface KotakFraksi { kiri: number; atas: number; kanan: number; bawah: number }

/**
 * Margin otomatis: gabungan kotak teks (fraksi tampilan,
 * kanan/bawah = jarak dari tepi kanan/bawah) + bantalan.
 * Tanpa kotak teks -> null (preset tak tersedia, jujur).
 */
export function cropMarginOtomatis(
  kotakTeks: KotakFraksi[], bantalan = 0.02,
): CropFraksi | null {
  const valid = kotakTeks.filter((k) =>
    [k.kiri, k.atas, k.kanan, k.bawah].every(Number.isFinite));
  if (!valid.length) return null;
  return jepitCrop({
    kiri: Math.max(0, Math.min(...valid.map((k) => k.kiri)) - bantalan),
    atas: Math.max(0, Math.min(...valid.map((k) => k.atas)) - bantalan),
    kanan: Math.max(0, Math.min(...valid.map((k) => k.kanan)) - bantalan),
    bawah: Math.max(0, Math.min(...valid.map((k) => k.bawah)) - bantalan),
  });
}

/** Berapa kotak teks yang terpotong bingkai crop (sebagian
 * atau seluruhnya di luar area simpan). */
export function teksTerpotong(kotakTeks: KotakFraksi[], crop: CropFraksi): number {
  const c = jepitCrop(crop);
  return kotakTeks.filter((k) =>
    k.kiri < c.kiri - 1e-9 || k.atas < c.atas - 1e-9
    || k.kanan < c.kanan - 1e-9 || k.bawah < c.bawah - 1e-9).length;
}

/** Rentang halaman "1-3,5,8" -> daftar nomor 1-based unik
 * terurut; null bila tidak valid/di luar jangkauan. */
export function parseRentangHalaman(spec: string, total: number): number[] | null {
  const hasil = new Set<number>();
  for (const raw of spec.split(',')) {
    const tok = raw.trim();
    if (!tok) return null;
    const m = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(tok);
    if (!m) return null;
    const a = Number(m[1]);
    const b = m[2] ? Number(m[2]) : a;
    if (a < 1 || b < a || b > total) return null;
    for (let n = a; n <= b; n++) hasil.add(n);
  }
  return hasil.size ? [...hasil].sort((a, b) => a - b) : null;
}

// ---------- Bandingkan: diff teks ----------

export interface PotonganDiff { jenis: 'sama' | 'tambah' | 'hapus'; teks: string }

export function tokenKata(teks: string): string[] {
  return teks.split(/\s+/).filter(Boolean);
}

const normalTeks = (t: string) => tokenKata(t).join(' ').toLowerCase();

/**
 * Diff kata LCS (DP). Bila hasil kali jumlah kata melewati
 * batas (dokumen raksasa), turun ke diff per baris agar
 * tetap selesai — dinyatakan lewat `perBaris`.
 */
export function diffKata(a: string, b: string): {
  potongan: PotonganDiff[]; tambah: number; hapus: number; perBaris: boolean;
} {
  const ka = tokenKata(a);
  const kb = tokenKata(b);
  const perBaris = ka.length * kb.length > 4_000_000;
  const ta = perBaris ? a.split('\n').map((s) => s.trim()).filter(Boolean) : ka;
  const tb = perBaris ? b.split('\n').map((s) => s.trim()).filter(Boolean) : kb;
  const n = ta.length;
  const m = tb.length;
  const dp: Uint32Array[] = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = ta[i] === tb[j]
        ? dp[i + 1][j + 1] + 1
        : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const mentah: PotonganDiff[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (ta[i] === tb[j]) { mentah.push({ jenis: 'sama', teks: ta[i] }); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { mentah.push({ jenis: 'hapus', teks: ta[i] }); i++; }
    else { mentah.push({ jenis: 'tambah', teks: tb[j] }); j++; }
  }
  while (i < n) mentah.push({ jenis: 'hapus', teks: ta[i++] });
  while (j < m) mentah.push({ jenis: 'tambah', teks: tb[j++] });
  const potongan: PotonganDiff[] = [];
  for (const p of mentah) {
    const akhir = potongan[potongan.length - 1];
    if (akhir && akhir.jenis === p.jenis) akhir.teks += ' ' + p.teks;
    else potongan.push({ ...p });
  }
  const hitung = (jenis: string) => potongan
    .filter((p) => p.jenis === jenis)
    .reduce((s, p) => s + tokenKata(p.teks).length, 0);
  return { potongan, tambah: hitung('tambah'), hapus: hitung('hapus'), perBaris };
}

export type StatusHalaman = 'sama' | 'berubah' | 'baru' | 'hilang';

export interface PerbandinganHalaman {
  nomor: number;
  status: StatusHalaman;
  kataTambah: number;
  kataHapus: number;
  adaTeksA: boolean;
  adaTeksB: boolean;
}

/**
 * Peta halaman A (lama) vs B (baru) sejajar nomor halaman.
 * Halaman sisipan di tengah menggeser penyelarasan —
 * heuristik sejajar-nomor dinyatakan apa adanya di UI.
 * Status dari teks ternormalisasi; halaman tanpa lapisan
 * teks di kedua sisi berstatus sama-secara-teks (visual
 * tetap bisa beda — UI menyatakannya).
 */
export function bandingkanHalaman(teksA: string[], teksB: string[]): {
  halaman: PerbandinganHalaman[];
  ringkasan: {
    sama: number; berubah: number; baru: number; hilang: number;
    kataTambah: number; kataHapus: number;
  };
} {
  const total = Math.max(teksA.length, teksB.length);
  const halaman: PerbandinganHalaman[] = [];
  const ringkasan = { sama: 0, berubah: 0, baru: 0, hilang: 0, kataTambah: 0, kataHapus: 0 };
  for (let idx = 0; idx < total; idx++) {
    const a = teksA[idx];
    const b = teksB[idx];
    let status: StatusHalaman;
    let kataTambah = 0;
    let kataHapus = 0;
    if (a === undefined) {
      status = 'baru';
      kataTambah = tokenKata(b).length;
    } else if (b === undefined) {
      status = 'hilang';
      kataHapus = tokenKata(a).length;
    } else if (normalTeks(a) === normalTeks(b)) {
      status = 'sama';
    } else {
      status = 'berubah';
      const d = diffKata(a, b);
      kataTambah = d.tambah;
      kataHapus = d.hapus;
    }
    ringkasan[status]++;
    ringkasan.kataTambah += kataTambah;
    ringkasan.kataHapus += kataHapus;
    halaman.push({
      nomor: idx + 1, status, kataTambah, kataHapus,
      adaTeksA: !!a && tokenKata(a).length > 0,
      adaTeksB: !!b && tokenKata(b).length > 0,
    });
  }
  return { halaman, ringkasan };
}

const escapeHtml = (s: string) => s
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

export interface InfoBanding {
  namaA: string; namaB: string;
  halamanA: number; halamanB: number;
}

/** Ringkasan teks polos untuk salin (clipboard). */
export function ringkasanBanding(
  info: InfoBanding,
  hasil: ReturnType<typeof bandingkanHalaman>,
): string {
  const r = hasil.ringkasan;
  const baris = [
    `Bandingkan PDF: ${info.namaA} (${info.halamanA} halaman) vs ${info.namaB} (${info.halamanB} halaman)`,
    `Sama ${r.sama} · Berubah ${r.berubah} · Baru ${r.baru} · Hilang ${r.hilang} halaman`,
    `Kata: +${r.kataTambah} ditambah, -${r.kataHapus} dihapus`,
  ];
  for (const h of hasil.halaman) {
    if (h.status !== 'sama') {
      baris.push(`- Halaman ${h.nomor}: ${h.status} (+${h.kataTambah}/-${h.kataHapus} kata)`);
    }
  }
  baris.push('Penyelarasan sejajar nomor halaman; diff teks adalah kebenaran utama, visual pendukung. Dibuat lokal di browser (free-toolkits), berkas tidak diunggah.');
  return baris.join('\n');
}

/** Laporan HTML mandiri (tanpa aset eksternal) untuk unduh. */
export function laporanBandingHtml(
  info: InfoBanding,
  hasil: ReturnType<typeof bandingkanHalaman>,
  teksA: string[], teksB: string[],
): string {
  const r = hasil.ringkasan;
  const warna: Record<StatusHalaman, string> = {
    sama: '#15803d', berubah: '#b45309', baru: '#1d4ed8', hilang: '#b91c1c',
  };
  const bagian = hasil.halaman.map((h) => {
    let diff = '';
    if (h.status === 'berubah') {
      const d = diffKata(teksA[h.nomor - 1] ?? '', teksB[h.nomor - 1] ?? '');
      diff = '<p class="diff">' + d.potongan.map((p) =>
        p.jenis === 'sama'
          ? escapeHtml(p.teks)
          : `<${p.jenis === 'tambah' ? 'ins' : 'del'}>${escapeHtml(p.teks)}</${p.jenis === 'tambah' ? 'ins' : 'del'}>`,
      ).join(' ') + '</p>';
    } else if (h.status === 'baru') {
      diff = `<p class="diff"><ins>${escapeHtml(teksB[h.nomor - 1] ?? '')}</ins></p>`;
    } else if (h.status === 'hilang') {
      diff = `<p class="diff"><del>${escapeHtml(teksA[h.nomor - 1] ?? '')}</del></p>`;
    }
    return `<section><h2>Halaman ${h.nomor} — <span style="color:${warna[h.status]}">${h.status}</span>`
      + ` <small>(+${h.kataTambah}/-${h.kataHapus} kata)</small></h2>${diff}</section>`;
  }).join('\n');
  return `<!doctype html>
<html lang="id"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Laporan Bandingkan PDF</title>
<style>body{font-family:system-ui,sans-serif;max-width:820px;margin:2rem auto;padding:0 1rem;line-height:1.6;color:#111827}
ins{background:#dcfce7;text-decoration:none;padding:0 .15em;border-radius:3px}
del{background:#fee2e2;padding:0 .15em;border-radius:3px}
.diff{white-space:pre-wrap;word-break:break-word}small{color:#6b7280}</style></head>
<body><h1>Laporan Bandingkan PDF</h1>
<p><strong>${escapeHtml(info.namaA)}</strong> (${info.halamanA} halaman) vs
<strong>${escapeHtml(info.namaB)}</strong> (${info.halamanB} halaman)</p>
<p>Sama ${r.sama} · Berubah ${r.berubah} · Baru ${r.baru} · Hilang ${r.hilang} halaman ·
Kata +${r.kataTambah}/-${r.kataHapus}</p>
<p><small>Penyelarasan sejajar nomor halaman (halaman sisipan di tengah menggeser
penyelarasan). Diff teks adalah kebenaran utama; perubahan gambar/tanda tangan
hanya terlihat visual. Laporan dibuat lokal di browser — berkas tidak diunggah.</small></p>
${bagian}
</body></html>`;
}
