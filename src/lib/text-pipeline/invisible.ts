// Dataset kurasi + pemindai #80 Invisible / Zero-Width Character
// Detector & Cleaner (konsep §2 #80, Jebakan 6).
//
// Ini DAFTAR KURASI TOOL INI — bukan klaim kelengkapan terhadap
// seluruh Default_Ignorable_Code_Point Unicode. Tiga tingkat
// tindakan MENGIKAT:
//   'bahaya'  — temuan keamanan: kontrol bidi (Trojan Source
//               CVE-2021-42574) + tag characters di luar urutan
//               bendera subdivisi yang sah (kanal steganografi /
//               prompt injection). TIDAK pernah dibersihkan diam-diam;
//               hanya dilaporkan keras.
//   'bersih'  — boleh dibersihkan, selalu dengan laporan: ZWSP, WJ,
//               BOM di tengah teks, format deprecated.
//   'tanya'   — JANGAN disentuh tanpa persetujuan eksplisit per
//               kelompok: ZWJ/ZWNJ/VS/Mongolian FVS (FUNGSIONAL —
//               emoji keluarga, teks Persia/Arab/Indic, presentasi
//               emoji), soft hyphen, mark dwiarah, CGJ, Khmer
//               inherent, filler Hangul, braille blank, U+180E.
// Tes tests/text-dataset.test.mjs MENGUNCI daftar code point ini.

export type InvisibleTier = 'bahaya' | 'bersih' | 'tanya';

export interface InvisibleEntry {
  lo: number;
  hi: number;
  /** Nama Unicode (untuk rentang: pola nama). */
  name: string;
  /** Kelompok persetujuan (untuk tingkat 'tanya'). */
  group: string;
  tier: InvisibleTier;
  /** Penjelasan Bahasa Indonesia: kenapa karakter ini penting. */
  note: string;
}

const E = (
  lo: number,
  hi: number,
  name: string,
  group: string,
  tier: InvisibleTier,
  note: string,
): InvisibleEntry => ({ lo, hi, name, group, tier, note });

export const INVISIBLE_DATASET: InvisibleEntry[] = [
  // --- Tingkat BERSIH (bersihkan dengan laporan) ---
  E(0x200b, 0x200b, 'ZERO WIDTH SPACE', 'zero-width', 'bersih',
    'Pemisah kata tak terlihat. Sering terbawa dari tempelan web; aman dibuang dari teks biasa.'),
  E(0x2060, 0x2060, 'WORD JOINER', 'zero-width', 'bersih',
    'Pengikat kata tak terlihat (pengganti ZWNBSP). Umumnya aman dibuang.'),
  E(0xfeff, 0xfeff, 'ZERO WIDTH NO-BREAK SPACE (BOM)', 'zero-width', 'bersih',
    'Di awal teks ini adalah BOM (dilaporkan terpisah); di tengah teks ia karakter tak terlihat yang aman dibuang.'),
  E(0x206a, 0x206d, 'Deprecated format (INHIBIT/ACTIVATE SYMMETRIC SWAPPING, ARABIC FORM SHAPING)', 'deprecated', 'bersih',
    'Kontrol format yang sudah deprecated sejak lama dan diabaikan renderer modern.'),
  E(0x206e, 0x206f, 'Deprecated format (NATIONAL/NOMINAL DIGIT SHAPES)', 'deprecated', 'bersih',
    'Kontrol bentuk digit yang sudah deprecated dan diabaikan renderer modern.'),

  // --- Tingkat TANYA (fungsional — jangan sentuh tanpa persetujuan) ---
  E(0x200c, 0x200c, 'ZERO WIDTH NON-JOINER', 'zwj-zwnj', 'tanya',
    'FUNGSIONAL: mengatur penyambungan huruf Arab/Persia/Indic (mis. می‌خواهم) dan mencegah ligatur. Menghapusnya mengubah kata.'),
  E(0x200d, 0x200d, 'ZERO WIDTH JOINER', 'zwj-zwnj', 'tanya',
    'FUNGSIONAL: merangkai emoji (👨‍👩‍👧‍👦 = 4 orang + 3 ZWJ) dan aksara Indic. Menghapusnya membongkar emoji dan kata.'),
  E(0xfe00, 0xfe0f, 'Variation Selector (VS1–VS16)', 'variation-selector', 'tanya',
    'FUNGSIONAL: memilih bentuk presentasi, mis. ✈ (teks) vs ✈️ (emoji, dengan VS16). Menghapusnya mengubah tampilan.'),
  E(0xe0100, 0xe01ef, 'Variation Selector Supplement (VS17–VS256)', 'variation-selector', 'tanya',
    'FUNGSIONAL: memilih varian glif (CJK, Mongol, dsb.). Menghapusnya mengubah bentuk karakter.'),
  E(0x180b, 0x180d, 'Mongolian Free Variation Selector (FVS1–FVS3)', 'variation-selector', 'tanya',
    'FUNGSIONAL: memilih varian huruf Mongol. Menghapusnya mengubah kata Mongol.'),
  E(0x180f, 0x180f, 'Mongolian Free Variation Selector (FVS4)', 'variation-selector', 'tanya',
    'FUNGSIONAL: memilih varian huruf Mongol. Menghapusnya mengubah kata Mongol.'),
  E(0x00ad, 0x00ad, 'SOFT HYPHEN', 'soft-hyphen', 'tanya',
    'Titik pemenggalan kata opsional — tidak terlihat kecuali kata terpotong di ujung baris. Menghapusnya mengubah pemenggalan.'),
  E(0x034f, 0x034f, 'COMBINING GRAPHEME JOINER', 'combining', 'tanya',
    'Mencegah pengurutan ulang tanda gabung dan pemisahan grafem dalam konteks tertentu (mis. transkripsi fonetik). Jarang, tapi fungsional.'),
  E(0x17b4, 0x17b5, 'Khmer Inherent (Aq / Aa)', 'khmer', 'tanya',
    'FUNGSIONAL: vokal inheren aksara Khmer. Menghapusnya mengubah bunyi suku kata Khmer.'),
  E(0x200e, 0x200f, 'Left-to-Right / Right-to-Left Mark (LRM/RLM)', 'bidi-mark', 'tanya',
    'Marka dwiarah yang sah: menambatkan arah teks campuran (mis. tanda baca setelah kata Arab). Menghapusnya dapat menggeser tampilan tanda baca.'),
  E(0x061c, 0x061c, 'ARABIC LETTER MARK (ALM)', 'bidi-mark', 'tanya',
    'Marka dwiarah untuk teks Arab — pasangan LRM/RLM yang sah. Lihat catatan LRM/RLM.'),
  E(0x180e, 0x180e, 'MONGOLIAN VOWEL SEPARATOR', 'mongolian', 'tanya',
    'BUKAN spasi: sejak Unicode 6.3 ia adalah format (Cf), bukan White_Space. Fungsional sebagai pemisah kata Mongol dalam konteks lama.'),
  E(0x115f, 0x1160, 'Hangul Choseong/Jungseong Filler', 'hangul-filler', 'tanya',
    'Pengisi posisi jamo pada teks Hangul gaya lama/vertikal. Tampak kosong tetapi bagian dari struktur suku kata.'),
  E(0x3164, 0x3164, 'HANGUL FILLER', 'hangul-filler', 'tanya',
    'Pengisi Hangul kompatibilitas. Tampak kosong; menghapusnya mengubah teks sumber lama.'),
  E(0xffa0, 0xffa0, 'HALFWIDTH HANGUL FILLER', 'hangul-filler', 'tanya',
    'Pengisi Hangul setengah lebar dari set kompatibilitas. Lihat catatan filler Hangul.'),
  E(0x2800, 0x2800, 'BRAILLE PATTERN BLANK', 'braille-blank', 'tanya',
    'Sel Braille kosong: terlihat seperti spasi tetapi adalah karakter Braille yang sah (dipakai untuk indentasi Braille dan trik spasi di media sosial).'),

  // --- Tingkat BAHAYA (temuan keamanan) ---
  E(0x202a, 0x202e, 'Bidi Embedding / Override (LRE, RLE, PDF, LRO, RLO)', 'bidi-control', 'bahaya',
    'VEKTOR TROJAN SOURCE (CVE-2021-42574): kontrol dwiarah dapat membuat kode/teks tampil berbeda dari urutan logisnya — menipu peninjau manusia. Periksa konteksnya secara manual.'),
  E(0x2066, 0x2069, 'Bidi Isolate (LRI, RLI, FSI, PDI)', 'bidi-control', 'bahaya',
    'Kontrol isolat dwiarah — bagian dari permukaan serangan Trojan Source (CVE-2021-42574) bila dipakai menyamarkan urutan tampil. Periksa konteksnya secara manual.'),
  E(0xe0000, 0xe007f, 'Tag Characters', 'tags', 'bahaya',
    'Kanal steganografi & prompt injection: karakter tag dapat menyembunyikan instruksi/teks utuh yang tak terlihat manusia tetapi terbaca mesin. Pengecualian sah hanya urutan bendera subdivisi (mis. bendera Inggris) — yang dikenali tool ini sebagai fungsional.'),
];

export interface InvisibleFinding {
  /** Indeks code point (0-based) di dalam teks. */
  cpIndex: number;
  /** Indeks code unit UTF-16 (untuk penyorotan). */
  unitIndex: number;
  cp: number;
  name: string;
  tier: InvisibleTier;
  group: string;
  note: string;
  /** Konteks: hingga 12 code point di sekitar temuan. */
  context: string;
  /** Khusus FEFF di posisi 0: ini BOM, bukan temuan tengah-teks. */
  isBom?: boolean;
  /** Khusus tag: bagian dari urutan bendera subdivisi yang sah. */
  isFlagTag?: boolean;
}

function entryFor(cp: number): InvisibleEntry | null {
  for (const e of INVISIBLE_DATASET) {
    if (cp >= e.lo && cp <= e.hi) return e;
  }
  return null;
}

const TAG_NAME = (cp: number) => {
  if (cp === 0xe0001) return 'LANGUAGE TAG';
  if (cp === 0xe007f) return 'CANCEL TAG';
  if (cp >= 0xe0020 && cp <= 0xe007e) return `TAG ${String.fromCodePoint(cp - 0xe0000)} (U+${cp.toString(16).toUpperCase()})`;
  return `TAG (U+${cp.toString(16).toUpperCase()})`;
};

/**
 * Bendera subdivisi yang sah (Emoji Tag Sequence, UTS #51):
 * U+1F3F4 (BLACK FLAG) + tag huruf/angka membentuk kode subdivisi
 * (mis. "gbeng") + U+E007F CANCEL TAG. Urutan seperti ini
 * FUNGSIONAL — ditandai isFlagTag dan diperlakukan tingkat 'tanya'.
 */
function flagTagSet(cps: number[]): Set<number> {
  const flagged = new Set<number>();
  for (let i = 0; i < cps.length; i++) {
    if (cps[i] !== 0x1f3f4) continue;
    let j = i + 1;
    let letters = '';
    while (j < cps.length && cps[j] >= 0xe0020 && cps[j] <= 0xe007e) {
      letters += String.fromCodePoint(cps[j] - 0xe0000);
      j++;
    }
    if (letters.length >= 2 && cps[j] === 0xe007f) {
      for (let k = i + 1; k <= j; k++) flagged.add(k);
    }
  }
  return flagged;
}

export function scanInvisible(text: string): InvisibleFinding[] {
  const chars = [...text];
  const cps = chars.map((c) => c.codePointAt(0)!);
  const flagTags = flagTagSet(cps);
  const findings: InvisibleFinding[] = [];
  let unitIndex = 0;
  for (let i = 0; i < chars.length; i++) {
    const cp = cps[i];
    const entry = entryFor(cp);
    const thisUnit = unitIndex;
    unitIndex += chars[i].length;
    if (!entry) continue;
    const inFlag = flagTags.has(i);
    const context = chars.slice(Math.max(0, i - 6), i + 7).join('');
    findings.push({
      cpIndex: i,
      unitIndex: thisUnit,
      cp,
      name: cp >= 0xe0000 && cp <= 0xe007f ? TAG_NAME(cp) : entry.name,
      tier: inFlag ? 'tanya' : entry.tier,
      group: inFlag ? 'flag-tag' : entry.group,
      note: inFlag
        ? 'Bagian dari urutan bendera subdivisi yang sah (Emoji Tag Sequence) — fungsional, bukan steganografi.'
        : entry.note,
      context,
      isBom: cp === 0xfeff && i === 0,
      isFlagTag: inFlag || undefined,
    });
  }
  return findings;
}

export interface CleanOptions {
  /** Sertakan tingkat 'bersih'. */
  cleanSafe: boolean;
  /** Kelompok tingkat 'tanya' yang disetujui pengguna satu per satu. */
  approvedGroups: Set<string>;
  /** Tingkat 'bahaya' TIDAK pernah dibersihkan oleh fungsi ini. */
}

export interface CleanResult {
  result: string;
  removed: InvisibleFinding[];
}

/** Membersihkan sesuai persetujuan. Karakter tingkat 'bahaya' TIDAK
 * pernah dihapus di sini — itu keputusan manual di luar tool. BOM di
 * awal juga dipertahankan (dilaporkan, bukan dibuang diam-diam). */
export function cleanInvisible(text: string, opts: CleanOptions): CleanResult {
  const findings = scanInvisible(text);
  const dropUnits = new Set<number>();
  const removed: InvisibleFinding[] = [];
  for (const f of findings) {
    if (f.isBom) continue;
    const drop =
      (f.tier === 'bersih' && opts.cleanSafe) ||
      (f.tier === 'tanya' && opts.approvedGroups.has(f.group));
    if (drop) {
      dropUnits.add(f.cpIndex);
      removed.push(f);
    }
  }
  const chars = [...text];
  const result = chars.filter((_, i) => !dropUnits.has(i)).join('');
  return { result, removed };
}
