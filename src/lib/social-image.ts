// Social Image Maker: logika murni ukuran kreator multi-platform
// + zona aman UI platform (bagian gambar yang tertutup antarmuka
// platform: rel aksi Story/Reel, avatar menimpa header/banner,
// badge durasi thumbnail, area aman tengah banner YouTube, panduan
// lingkaran foto profil). Berbeda dari og-image-generator (gambar
// meta tautan 1200×630 + meta tag) dan twibbon (bingkai foto):
// di sini satu desain dirender ke banyak ukuran kreator sekaligus
// dengan panduan oklusi UI per platform. Render canvas di komponen;
// modul ini bebas DOM agar dites Node (impor .ts langsung).
//
// Kejujuran ukuran: dimensi & zona di bawah adalah panduan umum
// yang dicek Des 2026; platform mengubah ukuran/UI sewaktu-waktu
// dan dapat memotong/mengompres ulang — bukan jaminan tampilan.

export const MAKS_FOTO_MB = 20;
export const LABEL_DICEK = 'Ukuran & zona aman dicek Des 2026';

export type JenisZona = 'rect' | 'lingkaran' | 'lingkaran-panduan';

export interface ZonaBahaya {
  id: string;
  /** Label yang digambar di overlay, mis. "Rel aksi (suka/komentar)". */
  label: string;
  jenis: JenisZona;
  /** Koordinat px pada kanvas preset. Untuk lingkaran: x,y = kiri-atas
   * kotak pembatas, w = h = diameter (boleh meluber keluar kanvas,
   * mis. avatar yang menimpa tepi bawah header). */
  x: number; y: number; w: number; h: number;
}

export interface Kotak { x: number; y: number; w: number; h: number }

export interface PresetSosial {
  id: string;
  platform: string;
  label: string;
  w: number; h: number;
  /** Kotak aman untuk teks/logo: di dalam area ini teks tidak
   * tertutup UI platform menurut panduan zona di bawah. */
  aman: Kotak;
  zona: ZonaBahaya[];
  catatan: string;
}

const rect = (id: string, label: string, x: number, y: number, w: number, h: number): ZonaBahaya =>
  ({ id, label, jenis: 'rect', x, y, w, h });
const lingkaran = (id: string, label: string, x: number, y: number, d: number): ZonaBahaya =>
  ({ id, label, jenis: 'lingkaran', x, y, w: d, h: d });

export const PRESET_SOSIAL: PresetSosial[] = [
  {
    id: 'ig-post', platform: 'Instagram', label: 'Post persegi', w: 1080, h: 1080,
    aman: { x: 72, y: 72, w: 936, h: 936 }, zona: [],
    catatan: 'Feed persegi klasik; tidak ada UI yang menutupi gambar.',
  },
  {
    id: 'ig-portrait', platform: 'Instagram', label: 'Post potret 4:5', w: 1080, h: 1350,
    aman: { x: 72, y: 72, w: 936, h: 1206 }, zona: [],
    catatan: 'Rasio 4:5 paling tinggi yang tampil penuh di feed.',
  },
  {
    id: 'story-reel', platform: 'Instagram / TikTok', label: 'Story / Reel 9:16', w: 1080, h: 1920,
    aman: { x: 56, y: 280, w: 814, h: 1180 },
    zona: [
      rect('profil', 'Foto profil & nama akun', 0, 0, 1080, 250),
      rect('caption', 'Caption, CTA & tombol tautan', 0, 1500, 1080, 420),
      rect('rel-aksi', 'Rel aksi: suka, komentar, bagikan', 900, 880, 180, 620),
    ],
    catatan: 'UI Story/Reel/TikTok menutupi atas, bawah, dan rel kanan — teks penting di kotak aman.',
  },
  {
    id: 'x-post', platform: 'X', label: 'Post 16:9', w: 1600, h: 900,
    aman: { x: 80, y: 64, w: 1440, h: 772 }, zona: [],
    catatan: 'Gambar post tampil penuh 16:9 di linimasa.',
  },
  {
    id: 'x-header', platform: 'X', label: 'Header profil', w: 1500, h: 500,
    aman: { x: 340, y: 48, w: 1096, h: 404 },
    zona: [lingkaran('avatar', 'Foto profil menimpa', 56, 296, 228)],
    catatan: 'Foto profil lingkaran menimpa kiri-bawah header; jangan taruh teks/logo di sana.',
  },
  {
    id: 'linkedin-post', platform: 'LinkedIn', label: 'Post', w: 1200, h: 627,
    aman: { x: 72, y: 56, w: 1056, h: 515 }, zona: [],
    catatan: 'Gambar tautan/post LinkedIn tampil penuh.',
  },
  {
    id: 'linkedin-banner', platform: 'LinkedIn', label: 'Banner profil', w: 1584, h: 396,
    aman: { x: 448, y: 40, w: 1072, h: 316 },
    zona: [lingkaran('avatar', 'Foto profil menimpa', 72, 168, 304)],
    catatan: 'Foto profil besar menimpa kiri banner (di ponsel lebih ke tengah); teks di kanan.',
  },
  {
    id: 'yt-thumbnail', platform: 'YouTube', label: 'Thumbnail', w: 1280, h: 720,
    aman: { x: 64, y: 56, w: 1152, h: 544 },
    zona: [rect('durasi', 'Badge durasi video', 1024, 624, 256, 96)],
    catatan: 'Badge durasi menutupi kanan-bawah thumbnail di hasil pencarian & beranda.',
  },
  {
    id: 'yt-banner', platform: 'YouTube', label: 'Banner kanal', w: 2560, h: 1440,
    aman: { x: 662, y: 551, w: 1235, h: 338 },
    zona: [
      rect('atas', 'Hanya tampil di TV', 0, 0, 2560, 551),
      rect('bawah', 'Hanya tampil di TV', 0, 889, 2560, 551),
      rect('kiri', 'Terpotong di ponsel', 0, 551, 662, 338),
      rect('kanan', 'Terpotong di ponsel', 1897, 551, 663, 338),
    ],
    catatan: 'Hanya kotak tengah 1235×338 yang tampil di semua perangkat; sisanya khusus TV.',
  },
  {
    id: 'fb-cover', platform: 'Facebook', label: 'Sampul halaman/profil', w: 1640, h: 924,
    aman: { x: 220, y: 72, w: 1200, h: 780 },
    zona: [
      rect('kiri', 'Mungkin terpotong di ponsel', 0, 0, 180, 924),
      rect('kanan', 'Mungkin terpotong di ponsel', 1460, 0, 180, 924),
    ],
    catatan: 'Sampul tampil lebih sempit di ponsel; sisi kiri-kanan berisiko terpotong.',
  },
  {
    id: 'profil', platform: 'Semua platform', label: 'Foto profil (lingkaran)', w: 1080, h: 1080,
    // Kotak di dalam lingkaran: sisi 1080/√2 ≈ 763,7 → 762 agar
    // sudut kotak benar-benar di dalam lingkaran (bukan di tepi).
    aman: { x: 159, y: 159, w: 762, h: 762 },
    zona: [{ id: 'lingkaran', label: 'Di luar lingkaran terpotong', jenis: 'lingkaran-panduan', x: 0, y: 0, w: 1080, h: 1080 }],
    catatan: 'Foto profil dipotong lingkaran; sudut-sudut persegi tidak pernah tampil.',
  },
];

export function presetById(id: string): PresetSosial | undefined {
  return PRESET_SOSIAL.find((p) => p.id === id);
}

/** Nama berkas hasil per preset: "sosial-story-reel-1080x1920.png". */
export function namaBerkasPreset(p: PresetSosial, format: 'png' | 'jpg'): string {
  return `sosial-${p.id}-${p.w}x${p.h}.${format}`;
}

// ---------- Cover-fit foto + pan/zoom ----------

export interface HasilCover { x: number; y: number; w: number; h: number; skala: number }

const jepit01 = (v: number): number => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0.5));

/**
 * Cover-fit: foto diskala menutupi kotak (tanpa celah), zoom ≥ 1
 * memperbesar lagi, pan 0..1 memilih jendela (0 = rata kiri/atas,
 * 0.5 = tengah, 1 = rata kanan/bawah). x,y ≤ 0 selalu; tepi foto
 * tidak pernah masuk ke dalam kotak.
 */
export function coverFit(
  imgW: number, imgH: number, kotakW: number, kotakH: number,
  zoom = 1, panX = 0.5, panY = 0.5,
): HasilCover {
  const z = Math.max(1, Number.isFinite(zoom) ? zoom : 1);
  const skala = Math.max(kotakW / imgW, kotakH / imgH) * z;
  const w = imgW * skala, h = imgH * skala;
  return {
    x: (kotakW - w) * jepit01(panX) + 0, // +0 menormalkan -0
    y: (kotakH - h) * jepit01(panY) + 0,
    w, h, skala,
  };
}

/**
 * Seret foto sejauh dx,dy px kanvas → pan baru. Menyeret ke kanan
 * menggeser foto ke kanan (panX mengecil). Bila foto pas selebar
 * kotak pada sumbu itu, pan sumbu tersebut tidak berubah.
 */
export function panDariSeret(
  panX: number, panY: number, dx: number, dy: number,
  hasil: HasilCover, kotakW: number, kotakH: number,
): { panX: number; panY: number } {
  const sisaX = hasil.w - kotakW, sisaY = hasil.h - kotakH;
  return {
    panX: sisaX > 0 ? jepit01(panX - dx / sisaX) : jepit01(panX),
    panY: sisaY > 0 ? jepit01(panY - dy / sisaY) : jepit01(panY),
  };
}

// ---------- Teks: wrap + auto-fit (pengukur disuntikkan) ----------

/** Wrap kata ke lebar maks; kata superpanjang dipecah per karakter
 * agar tidak pernah meluber diam-diam. Paragraf kosong dipertahankan. */
export function bungkusTeksSosial(
  teks: string, lebarMaks: number, ukur: (s: string) => number,
): string[] {
  const baris: string[] = [];
  for (const paragraf of teks.split('\n')) {
    const kata = paragraf.split(/\s+/).filter(Boolean);
    if (!kata.length) { baris.push(''); continue; }
    let kini = '';
    for (let k of kata) {
      while (ukur(k) > lebarMaks && k.length > 1) {
        let potong = k.length - 1;
        while (potong > 1 && ukur(k.slice(0, potong)) > lebarMaks) potong--;
        if (kini) { baris.push(kini); kini = ''; }
        baris.push(k.slice(0, potong));
        k = k.slice(potong);
      }
      const calon = kini ? `${kini} ${k}` : k;
      if (ukur(calon) <= lebarMaks || !kini) kini = calon;
      else { baris.push(kini); kini = k; }
    }
    if (kini) baris.push(kini);
  }
  return baris.length ? baris : [''];
}

export interface HasilAutoFitSosial { ukuran: number; baris: string[]; meluber: boolean }

/** Auto-fit judul: turunkan ukuran sampai muat lebar+tinggi kotak
 * aman, berhenti di minimum terbaca — meluber dinyatakan, tidak
 * mengecil diam-diam sampai tak terbaca. */
export function autoFitTeksSosial(opts: {
  teks: string; lebarMaks: number; tinggiMaks: number;
  ukurPada: (s: string, ukuran: number) => number;
  awal: number; minimum: number; tinggiBaris?: number;
}): HasilAutoFitSosial {
  const rasio = opts.tinggiBaris ?? 1.12;
  const awal = Math.max(opts.minimum, Math.round(opts.awal));
  for (let ukuran = awal; ukuran >= opts.minimum; ukuran -= 2) {
    const baris = bungkusTeksSosial(opts.teks, opts.lebarMaks,
      (s) => opts.ukurPada(s, ukuran));
    if (baris.length * ukuran * rasio <= opts.tinggiMaks) {
      return { ukuran, baris, meluber: false };
    }
  }
  const baris = bungkusTeksSosial(opts.teks, opts.lebarMaks,
    (s) => opts.ukurPada(s, opts.minimum));
  return { ukuran: opts.minimum, baris, meluber: true };
}

/** Ukuran judul awal dari kotak aman preset: banner lebar-pendek
 * dibatasi tinggi aman, story dibatasi lebar aman. */
export function ukuranJudulAwal(p: PresetSosial): number {
  return Math.max(40, Math.round(Math.min(p.aman.w * 0.13, p.aman.h * 0.34)));
}
export function ukuranJudulMinimum(p: PresetSosial): number {
  return Math.max(26, Math.round(Math.min(p.w, p.h) * 0.04));
}
export function ukuranSub(p: PresetSosial): number {
  return Math.max(24, Math.round(Math.min(p.aman.w * 0.045, p.aman.h * 0.11)));
}

// ---------- Deteksi teks masuk zona bahaya ----------

/** Apakah titik (px preset) tertutup UI / terpotong pada preset ini. */
export function titikDiZonaBahaya(p: PresetSosial, x: number, y: number): ZonaBahaya | null {
  for (const z of p.zona) {
    if (z.jenis === 'rect') {
      // Half-open: tepi kotak aman yang persis menyentuh tepi zona
      // (mis. banner YouTube) bukan pelanggaran.
      if (x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h) return z;
    } else {
      const cx = z.x + z.w / 2, cy = z.y + z.h / 2, r = z.w / 2;
      const diDalam = (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
      // Lingkaran avatar = bahaya di dalam; lingkaran panduan profil
      // = bahaya di LUAR lingkaran (sudut terpotong).
      if (z.jenis === 'lingkaran' ? diDalam : !diDalam) return z;
    }
  }
  return null;
}

/** Zona bahaya pertama yang disentuh kotak (sampel sudut + tengah
 * tepi), atau null bila kotak bersih. Untuk peringatan teks/logo. */
export function kotakMenyentuhZona(p: PresetSosial, k: Kotak): ZonaBahaya | null {
  // Tepi kanan/bawah disampel setengah px ke dalam: kotak yang
  // persis berbatasan dengan zona bukan pelanggaran.
  const kanan = k.x + k.w - 0.5, bawah = k.y + k.h - 0.5;
  const titik: Array<[number, number]> = [
    [k.x, k.y], [kanan, k.y], [k.x, bawah], [kanan, bawah],
    [k.x + k.w / 2, k.y], [k.x + k.w / 2, bawah],
    [k.x, k.y + k.h / 2], [kanan, k.y + k.h / 2],
    [k.x + k.w / 2, k.y + k.h / 2],
  ];
  for (const [x, y] of titik) {
    const z = titikDiZonaBahaya(p, x, y);
    if (z) return z;
  }
  return null;
}

// ---------- Latar gradien contoh (hidup tanpa foto) ----------

export interface GradienSosial {
  id: string; label: string; dari: string; ke: string; teks: string;
}
export const GRADIEN_SOSIAL: GradienSosial[] = [
  { id: 'senja', label: 'Senja', dari: '#db2777', ke: '#f59e0b', teks: '#ffffff' },
  { id: 'laut', label: 'Laut', dari: '#0f172a', ke: '#2563eb', teks: '#ffffff' },
  { id: 'hutan', label: 'Hutan', dari: '#064e3b', ke: '#10b981', teks: '#ffffff' },
  { id: 'ungu', label: 'Ungu', dari: '#4c1d95', ke: '#db2777', teks: '#ffffff' },
  { id: 'bara', label: 'Bara', dari: '#7c2d12', ke: '#f97316', teks: '#ffffff' },
  { id: 'terang', label: 'Terang', dari: '#f8fafc', ke: '#dbeafe', teks: '#0f172a' },
];
