// Fancy Text Generator (Wave B): ubah teks polos ke gaya Unicode
// (mathematical alphanumeric, enclosed, fullwidth, combining, dst.)
// dan kembalikan teks fancy ke polos. Murni, tanpa DOM — diuji di
// tests/fancy-text.test.mjs. Implementasi sendiri dari tabel rentang
// Unicode; pengecualian huruf yang sudah ada di blok Letterlike
// Symbols ditangani eksplisit (mis. ℬ ℰ ℋ ℐ ℒ ℳ ℛ ℯ ℊ ℴ ℭ ℌ ℑ ℜ ℨ
// ℂ ℍ ℕ ℙ ℚ ℝ ℤ) karena slot mathematical-nya kosong/tidak terpakai.

export interface FancyStyle {
  id: string;
  label: string;
  grup: 'Tebal & Miring' | 'Dekoratif' | 'Bentuk' | 'Efek';
  hint: string;
  ubah: (teks: string) => string;
}

const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const az = 'abcdefghijklmnopqrstuvwxyz';
const DIG = '0123456789';

/** Peta dari string sumber sejajar ke string tujuan (per code point). */
function petaSejajar(sumber: string, tujuan: string): Map<string, string> {
  const a = [...sumber];
  const b = [...tujuan];
  const m = new Map<string, string>();
  a.forEach((ch, i) => { if (b[i]) m.set(ch, b[i]); });
  return m;
}

/** Rentang mathematical alphanumeric: basis code point untuk A/a/0. */
function rentang(basisA: number, basisA2: number | null, basis0: number | null,
  pengecualian: Record<string, string> = {}): Map<string, string> {
  const m = new Map<string, string>();
  [...AZ].forEach((ch, i) => m.set(ch, String.fromCodePoint(basisA + i)));
  if (basisA2 !== null) [...az].forEach((ch, i) => m.set(ch, String.fromCodePoint(basisA2 + i)));
  if (basis0 !== null) [...DIG].forEach((ch, i) => m.set(ch, String.fromCodePoint(basis0 + i)));
  for (const [k, v] of Object.entries(pengecualian)) m.set(k, v);
  return m;
}

function terapkan(m: Map<string, string>): (teks: string) => string {
  return (teks) => [...teks].map((ch) => m.get(ch) ?? ch).join('');
}

// --- Peta gaya -------------------------------------------------------

const PETA: Record<string, Map<string, string>> = {
  bold: rentang(0x1d400, 0x1d41a, 0x1d7ce),
  italic: rentang(0x1d434, 0x1d44e, null, { h: 'ℎ' }),
  boldItalic: rentang(0x1d468, 0x1d482, null),
  script: rentang(0x1d49c, 0x1d4b6, null, {
    B: 'ℬ', E: 'ℰ', F: 'ℱ', H: 'ℋ', I: 'ℐ', L: 'ℒ', M: 'ℳ', R: 'ℛ',
    e: 'ℯ', g: 'ℊ', o: 'ℴ',
  }),
  boldScript: rentang(0x1d4d0, 0x1d4ea, null),
  fraktur: rentang(0x1d504, 0x1d51e, null, {
    C: 'ℭ', H: 'ℌ', I: 'ℑ', R: 'ℜ', Z: 'ℨ',
  }),
  boldFraktur: rentang(0x1d56c, 0x1d586, null),
  doubleStruck: rentang(0x1d538, 0x1d552, 0x1d7d8, {
    C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ',
  }),
  sans: rentang(0x1d5a0, 0x1d5ba, 0x1d7e2),
  sansBold: rentang(0x1d5d4, 0x1d5ee, 0x1d7ec),
  sansItalic: rentang(0x1d608, 0x1d622, null),
  sansBoldItalic: rentang(0x1d63c, 0x1d656, null),
  monospace: rentang(0x1d670, 0x1d68a, 0x1d7f6),
  // Fullwidth: A-Z U+FF21, a-z U+FF41, 0-9 U+FF10, spasi ideografik.
  fullwidth: (() => {
    const m = rentang(0xff21, 0xff41, 0xff10);
    m.set(' ', '　');
    m.set('!', '！'); m.set('?', '？'); m.set('.', '．'); m.set(',', '，');
    return m;
  })(),
  // Circled: Ⓐ-Ⓩ U+24B6, ⓐ-ⓩ U+24D0, ①-⑨ U+2460, ⓪ U+24EA.
  circled: (() => {
    const m = rentang(0x24b6, 0x24d0, null);
    [...'123456789'].forEach((d, i) => m.set(d, String.fromCodePoint(0x2460 + i)));
    m.set('0', '⓪');
    return m;
  })(),
  // Parenthesized: ⒜-⒵ U+249C (huruf kecil saja; kapital diturunkan),
  // ⑴-⑼ U+2474.
  parenthesized: (() => {
    const m = new Map<string, string>();
    [...az].forEach((ch, i) => {
      m.set(ch, String.fromCodePoint(0x249c + i));
      m.set(AZ[i], String.fromCodePoint(0x249c + i));
    });
    [...'123456789'].forEach((d, i) => m.set(d, String.fromCodePoint(0x2474 + i)));
    return m;
  })(),
  // Squared latin capital: 🄰-🅉 U+1F130 (kapital saja).
  squared: (() => {
    const m = new Map<string, string>();
    [...AZ].forEach((ch, i) => {
      m.set(ch, String.fromCodePoint(0x1f130 + i));
      m.set(az[i], String.fromCodePoint(0x1f130 + i));
    });
    return m;
  })(),
  // Negative circled: 🅐-🅩 U+1F150 (kapital saja).
  negativeCircled: (() => {
    const m = new Map<string, string>();
    [...AZ].forEach((ch, i) => {
      m.set(ch, String.fromCodePoint(0x1f150 + i));
      m.set(az[i], String.fromCodePoint(0x1f150 + i));
    });
    return m;
  })(),
  // Small caps (phonetic extensions; x tidak ada bentuknya, tetap x).
  smallCaps: petaSejajar(az + AZ, 'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ' + 'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ'),
  superscript: petaSejajar(az + AZ + DIG, 'ᵃᵇᶜᵈᵉᶠᵍʰⁱʲᵏˡᵐⁿᵒᵖ۹ʳˢᵗᵘᵛʷˣʸᶻ' + 'ᴬᴮᶜᴰᴱᶠᴳᴴᴵᴶᴷᴸᴹᴺᴼᴾ۹ᴿˢᵀᵁⱽᵂˣʸᶻ' + '⁰¹²³⁴⁵⁶⁷⁸⁹'),
  subscript: petaSejajar('aeoxhklmnpst' + DIG, 'ₐₑₒₓₕₖₗₘₙₚₛₜ' + '₀₁₂₃₄₅₆₇₈₉'),
};

// q/Q superscript memakai ۹ (digit Arab-Indic) sebagai pendekatan visual
// yang lazim; restorer TIDAK memetakannya balik ke q agar angka ۹ asli
// tidak rusak — dicatat jujur di hint gaya.

const TERBALIK = petaSejajar(
  az + AZ + DIG + '.,!?\'"()[]{}<>',
  'ɐqɔpǝɟƃɥᴉɾʞlɯuodbɹsʇnʌʍxʎz' +
  '∀ᙠƆᗡƎℲ⅁HIᐠꓘ⅂WNOԀΌᴚS⊥∩ΛMX⅄Z' +
  '0ƖᄅƐㄣϛ9ㄥ86' +
  "˙'¿¡,„)(][}{><",
);

/** Combining mark sesudah tiap karakter bukan-spasi. */
function combining(tanda: string): (teks: string) => string {
  return (teks) => [...teks].map((ch) => (/\s/.test(ch) ? ch : ch + tanda)).join('');
}

export const FANCY_STYLES: FancyStyle[] = [
  { id: 'bold', label: 'Tebal Serif', grup: 'Tebal & Miring', hint: '𝐁𝐨𝐥𝐝 — penekanan yang tetap terbaca', ubah: terapkan(PETA.bold) },
  { id: 'italic', label: 'Miring Serif', grup: 'Tebal & Miring', hint: '𝐼𝑡𝑎𝑙𝑖𝑐 — lembut untuk kutipan', ubah: terapkan(PETA.italic) },
  { id: 'bold-italic', label: 'Tebal Miring', grup: 'Tebal & Miring', hint: '𝑩𝒐𝒍𝒅 𝒊𝒕𝒂𝒍𝒊𝒄', ubah: terapkan(PETA.boldItalic) },
  { id: 'sans', label: 'Sans', grup: 'Tebal & Miring', hint: '𝖲𝖺𝗇𝗌 — bersih modern', ubah: terapkan(PETA.sans) },
  { id: 'sans-bold', label: 'Sans Tebal', grup: 'Tebal & Miring', hint: '𝗦𝗮𝗻𝘀 𝗯𝗼𝗹𝗱 — judul bio', ubah: terapkan(PETA.sansBold) },
  { id: 'sans-italic', label: 'Sans Miring', grup: 'Tebal & Miring', hint: '𝘚𝘢𝘯𝘴 𝘪𝘵𝘢𝘭𝘪𝘤', ubah: terapkan(PETA.sansItalic) },
  { id: 'sans-bold-italic', label: 'Sans Tebal Miring', grup: 'Tebal & Miring', hint: '𝙎𝙖𝙣𝙨 𝙗𝙤𝙡𝙙 𝙞𝙩𝙖𝙡𝙞𝙘', ubah: terapkan(PETA.sansBoldItalic) },
  { id: 'monospace', label: 'Monospace', grup: 'Tebal & Miring', hint: '𝙼𝚘𝚗𝚘𝚜𝚙𝚊𝚌𝚎 — rasa kode', ubah: terapkan(PETA.monospace) },
  { id: 'script', label: 'Script', grup: 'Dekoratif', hint: '𝒮𝒸𝓇𝒾𝓅𝓉 — tulisan tangan halus', ubah: terapkan(PETA.script) },
  { id: 'bold-script', label: 'Script Tebal', grup: 'Dekoratif', hint: '𝓢𝓬𝓻𝓲𝓹𝓽 𝓽𝓮𝓫𝓪𝓵', ubah: terapkan(PETA.boldScript) },
  { id: 'fraktur', label: 'Fraktur', grup: 'Dekoratif', hint: '𝔉𝔯𝔞𝔨𝔱𝔲𝔯 — gotik klasik', ubah: terapkan(PETA.fraktur) },
  { id: 'bold-fraktur', label: 'Fraktur Tebal', grup: 'Dekoratif', hint: '𝕱𝖗𝖆𝖐𝖙𝖚𝖗 𝖙𝖊𝖇𝖆𝖑', ubah: terapkan(PETA.boldFraktur) },
  { id: 'double-struck', label: 'Double-Struck', grup: 'Dekoratif', hint: '𝔻𝕠𝕦𝕓𝕝𝕖 — garis ganda', ubah: terapkan(PETA.doubleStruck) },
  { id: 'fullwidth', label: 'Fullwidth', grup: 'Bentuk', hint: 'Ｆｕｌｌｗｉｄｔｈ — lebar penuh', ubah: terapkan(PETA.fullwidth) },
  { id: 'vaporwave', label: 'Vaporwave', grup: 'Bentuk', hint: 'Ｖ ａ ｐ ｏ ｒ — fullwidth renggang',
    ubah: (t) => [...terapkan(PETA.fullwidth)(t)].join(' ') },
  { id: 'circled', label: 'Lingkaran', grup: 'Bentuk', hint: 'Ⓒⓘⓡⓒⓛⓔⓓ', ubah: terapkan(PETA.circled) },
  { id: 'negative-circled', label: 'Lingkaran Negatif', grup: 'Bentuk', hint: '🅽🅴🅶🅰🆃🅸🅵 — kapital saja', ubah: terapkan(PETA.negativeCircled) },
  { id: 'squared', label: 'Kotak', grup: 'Bentuk', hint: '🅂🅀🅄🄰🅁🄴🄳 — kapital saja', ubah: terapkan(PETA.squared) },
  { id: 'parenthesized', label: 'Kurung', grup: 'Bentuk', hint: '⒫⒜⒭⒠⒩⒯⒣⒠⒮⒤⒮', ubah: terapkan(PETA.parenthesized) },
  { id: 'small-caps', label: 'Small Caps', grup: 'Bentuk', hint: 'ꜱᴍᴀʟʟ ᴄᴀᴘꜱ — kapital mungil', ubah: terapkan(PETA.smallCaps) },
  { id: 'superscript', label: 'Superscript', grup: 'Bentuk', hint: 'ˢᵘᵖᵉʳˢᶜʳⁱᵖᵗ — q memakai pendekatan ۹', ubah: terapkan(PETA.superscript) },
  { id: 'subscript', label: 'Subscript', grup: 'Bentuk', hint: 'ₛᵤbₛcᵣᵢₚₜ — hanya sebagian huruf ada', ubah: terapkan(PETA.subscript) },
  { id: 'spaced', label: 'Renggang', grup: 'Efek', hint: 'S p a c e d — huruf berjarak',
    ubah: (t) => [...t].join(' ') },
  { id: 'upside-down', label: 'Terbalik', grup: 'Efek', hint: 'uʍop-ǝpᴉsdn — dibaca sambil jungkir',
    ubah: (t) => [...t].reverse().map((ch) => TERBALIK.get(ch) ?? ch).join('') },
  { id: 'strikethrough', label: 'Coret', grup: 'Efek', hint: 's̶t̶r̶i̶k̶e̶ — garis tengah', ubah: combining('̶') },
  { id: 'underline', label: 'Garis Bawah', grup: 'Efek', hint: 'u̲n̲d̲e̲r̲l̲i̲n̲e̲', ubah: combining('̲') },
  { id: 'double-underline', label: 'Garis Bawah Ganda', grup: 'Efek', hint: 'd̳o̳u̳b̳l̳e̳', ubah: combining('̳') },
  { id: 'wavy', label: 'Bergelombang', grup: 'Efek', hint: 'w̰a̰v̰y̰ — garis ~ di bawah', ubah: combining('̰') },
  { id: 'slash', label: 'Coret Miring', grup: 'Efek', hint: 's̸l̸a̸s̸h̸', ubah: combining('̸') },
];

export function gayaById(id: string): FancyStyle | undefined {
  return FANCY_STYLES.find((s) => s.id === id);
}

// --- Restorer: fancy -> polos ---------------------------------------

const BALIK = new Map<string, string>();
for (const m of Object.values(PETA)) {
  for (const [polos, fancy] of m) {
    if (!BALIK.has(fancy)) BALIK.set(fancy, polos);
  }
}
// Spasi ideografik fullwidth -> spasi biasa.
BALIK.set('　', ' ');
// Karakter terbalik yang tidak ambigu dipetakan balik (urutan kata
// TIDAK dibalik otomatis: teks terbalik dibaca terbalik urutannya,
// membaliknya butuh deteksi yang tidak bisa dipastikan — tombol
// "Balik urutan" di UI menangani kasus itu secara eksplisit).
for (const [polos, fancy] of TERBALIK) {
  if (!BALIK.has(fancy) && !/[A-Za-z0-9]/.test(fancy)) BALIK.set(fancy, polos);
}

const TANDA_GABUNG = /[̀-ͯ]/g; // combining diacritical marks

export interface HasilPolos {
  teks: string;
  /** Jumlah karakter yang dikenali sebagai fancy dan dikembalikan. */
  dikenali: number;
  total: number;
}

export function kePolos(input: string): HasilPolos {
  let dikenali = 0;
  const chars = [...input];
  const out = chars.map((ch) => {
    const balik = BALIK.get(ch);
    if (balik !== undefined && balik !== ch) { dikenali++; return balik; }
    return ch;
  }).join('');
  // NFKC menangkap sisa bentuk kompatibilitas (ligatur, fullwidth lain),
  // lalu tanda gabung (coret/garis bawah) dibuang.
  const sebelum = out;
  let hasil = out.normalize('NFKC').replace(TANDA_GABUNG, '');
  if (hasil !== sebelum) dikenali += Math.max(0, [...sebelum].length - [...hasil].length);
  return { teks: hasil, dikenali, total: chars.length };
}

/** Balik urutan karakter (untuk hasil gaya Terbalik). */
export function balikUrutan(teks: string): string {
  return [...teks].reverse().join('');
}

export function hitungKarakter(teks: string): { grafem: number; codePoint: number; kata: number } {
  let grafem = [...teks].length;
  try {
    const seg = new Intl.Segmenter('id', { granularity: 'grapheme' });
    grafem = [...seg.segment(teks)].length;
  } catch { /* fallback code point */ }
  const kata = teks.trim() ? teks.trim().split(/\s+/).length : 0;
  return { grafem, codePoint: [...teks].length, kata };
}

export const ORNAMEN: Array<{ id: string; label: string; kiri: string; kanan: string }> = [
  { id: 'tanpa', label: 'Tanpa ornamen', kiri: '', kanan: '' },
  { id: 'bintang', label: '✨ Bintang', kiri: '✨ ', kanan: ' ✨' },
  { id: 'bunga', label: '❀ Bunga', kiri: '❀ ', kanan: ' ❀' },
  { id: 'garis', label: '─ Garis', kiri: '─── ', kanan: ' ───' },
  { id: 'mahkota', label: '♛ Mahkota', kiri: '♛ ', kanan: ' ♛' },
  { id: 'hati', label: '♡ Hati', kiri: '♡ ', kanan: ' ♡' },
];
