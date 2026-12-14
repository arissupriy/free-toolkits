// Logika murni tes-keyboard (spec §2.1): layout visual
// Full-size/TKL/60%/Laptop berbasis KeyboardEvent.code (posisi
// fisik, bukan karakter — layout bahasa lain tetap memetakan
// tombol yang benar), sesi tekan/lepas, dugaan chatter
// berambang dinyatakan (heuristik, bukan vonis — U4), heatmap
// frekuensi, dan ringkasan x/total. Tombol OS/firmware (Meta,
// ContextMenu, Fn) dilabeli "tidak dapat diuji dari browser"
// dan tidak masuk penyebut total; code tak terpetakan dicatat
// mentah berlabel (U3). NKRO hanya indikasi: maks. tekan
// bersamaan yang terbaca browser.

export interface TombolDef {
  code: string; // KeyboardEvent.code; '' = spacer
  label: string;
  w: number; // lebar satuan tombol (1u)
  os?: boolean; // ditangkap OS/firmware: tak teruji dari browser
}

export type LayoutId = 'full' | 'tkl' | 'enampuluh' | 'laptop';

export interface LayoutKeyboard {
  id: LayoutId;
  label: string;
  baris: TombolDef[][];
}

const k = (code: string, label: string, w = 1): TombolDef => ({ code, label, w });
const os = (code: string, label: string, w = 1): TombolDef => ({ code, label, w, os: true });
const sp = (w: number): TombolDef => ({ code: '', label: '', w });
const huruf = (s: string): TombolDef[] =>
  [...s].map((c) => k(`Key${c}`, c));
const digit = (): TombolDef[] =>
  [...'1234567890'].map((c) => k(`Digit${c}`, c));

// Blok utama 15u — dipakai Full/TKL apa adanya.
const BARIS_FN: TombolDef[] = [
  k('Escape', 'Esc'), sp(1),
  k('F1', 'F1'), k('F2', 'F2'), k('F3', 'F3'), k('F4', 'F4'), sp(0.5),
  k('F5', 'F5'), k('F6', 'F6'), k('F7', 'F7'), k('F8', 'F8'), sp(0.5),
  k('F9', 'F9'), k('F10', 'F10'), k('F11', 'F11'), k('F12', 'F12'),
];
const BARIS_ANGKA: TombolDef[] = [
  k('Backquote', '`'), ...digit(),
  k('Minus', '-'), k('Equal', '='), k('Backspace', '⌫', 2),
];
const BARIS_Q: TombolDef[] = [
  k('Tab', 'Tab', 1.5), ...huruf('QWERTYUIOP'),
  k('BracketLeft', '['), k('BracketRight', ']'), k('Backslash', '\\', 1.5),
];
const BARIS_A: TombolDef[] = [
  k('CapsLock', 'Caps', 1.75), ...huruf('ASDFGHJKL'),
  k('Semicolon', ';'), k('Quote', "'"), k('Enter', 'Enter ⏎', 2.25),
];
const BARIS_Z: TombolDef[] = [
  k('ShiftLeft', 'Shift', 2.25), ...huruf('ZXCVBNM'),
  k('Comma', ','), k('Period', '.'), k('Slash', '/'),
  k('ShiftRight', 'Shift', 2.75),
];
const BARIS_BAWAH: TombolDef[] = [
  k('ControlLeft', 'Ctrl', 1.25), os('MetaLeft', 'Win', 1.25),
  k('AltLeft', 'Alt', 1.25), k('Space', 'Spasi', 6.25),
  k('AltRight', 'Alt', 1.25), os('MetaRight', 'Win', 1.25),
  os('ContextMenu', 'Menu', 1.25), k('ControlRight', 'Ctrl', 1.25),
];

// Klaster navigasi 3u (Full/TKL).
const NAV: TombolDef[][] = [
  [k('PrintScreen', 'PrtSc'), k('ScrollLock', 'ScrLk'), k('Pause', 'Pause')],
  [k('Insert', 'Ins'), k('Home', 'Home'), k('PageUp', 'PgUp')],
  [k('Delete', 'Del'), k('End', 'End'), k('PageDown', 'PgDn')],
  [sp(3)],
  [sp(1), k('ArrowUp', '↑'), sp(1)],
  [k('ArrowLeft', '←'), k('ArrowDown', '↓'), k('ArrowRight', '→')],
];

// Numpad 4u (Full saja); baris Fn kosong di atasnya.
const NUMPAD: TombolDef[][] = [
  [sp(4)],
  [k('NumLock', 'Num'), k('NumpadDivide', '/'), k('NumpadMultiply', '*'), k('NumpadSubtract', '-')],
  [k('Numpad7', '7'), k('Numpad8', '8'), k('Numpad9', '9'), k('NumpadAdd', '+')],
  [k('Numpad4', '4'), k('Numpad5', '5'), k('Numpad6', '6'), sp(1)],
  [k('Numpad1', '1'), k('Numpad2', '2'), k('Numpad3', '3'), k('NumpadEnter', '⏎')],
  [k('Numpad0', '0', 2), k('NumpadDecimal', '.'), sp(1)],
];

const UTAMA: TombolDef[][] = [
  BARIS_FN, BARIS_ANGKA, BARIS_Q, BARIS_A, BARIS_Z, BARIS_BAWAH,
];

export const LAYOUTS: Record<LayoutId, LayoutKeyboard> = {
  full: {
    id: 'full', label: 'Full-size',
    baris: UTAMA.map((b, i) => [...b, sp(0.5), ...NAV[i], sp(0.5), ...NUMPAD[i]]),
  },
  tkl: {
    id: 'tkl', label: 'TKL',
    baris: UTAMA.map((b, i) => [...b, sp(0.5), ...NAV[i]]),
  },
  enampuluh: {
    id: 'enampuluh', label: '60%',
    baris: [
      [k('Escape', 'Esc'), ...digit(),
        k('Minus', '-'), k('Equal', '='), k('Backspace', '⌫', 2)],
      BARIS_Q, BARIS_A, BARIS_Z,
      [k('ControlLeft', 'Ctrl', 1.25), os('MetaLeft', 'Win', 1.25),
        k('AltLeft', 'Alt', 1.25), k('Space', 'Spasi', 6.25),
        k('AltRight', 'Alt', 1.25), os('Fn', 'Fn', 1.25),
        os('MetaRight', 'Win', 1.25), k('ControlRight', 'Ctrl', 1.25)],
    ],
  },
  laptop: {
    id: 'laptop', label: 'Laptop',
    baris: [
      [k('Escape', 'Esc'),
        ...Array.from({ length: 12 }, (_, i) => k(`F${i + 1}`, `F${i + 1}`)),
        k('Insert', 'Ins'), k('Delete', 'Del')],
      BARIS_ANGKA, BARIS_Q, BARIS_A,
      [k('ShiftLeft', 'Shift', 2.25), ...huruf('ZXCVBNM'),
        k('Comma', ','), k('Period', '.'), k('Slash', '/'),
        k('ShiftRight', 'Shift', 1.75), k('ArrowUp', '↑')],
      [k('ControlLeft', 'Ctrl', 1.25), os('Fn', 'Fn'), os('MetaLeft', 'Win'),
        k('AltLeft', 'Alt', 1.25), k('Space', 'Spasi', 5.5),
        k('AltRight', 'Alt'), k('ControlRight', 'Ctrl'),
        k('ArrowLeft', '←'), k('ArrowDown', '↓'), k('ArrowRight', '→')],
    ],
  },
};

export const LAYOUT_IDS: LayoutId[] = ['full', 'tkl', 'enampuluh', 'laptop'];

/** Semua tombol nyata (tanpa spacer), urutan baris. */
export function daftarTombol(layout: LayoutKeyboard): TombolDef[] {
  return layout.baris.flat().filter((t) => t.code !== '');
}

/** Penyebut x/total: tombol yang dapat diuji dari browser. */
export function totalTeruji(layout: LayoutKeyboard): number {
  return daftarTombol(layout).filter((t) => !t.os).length;
}

export function labelTombol(layout: LayoutKeyboard, code: string): string {
  return daftarTombol(layout).find((t) => t.code === code)?.label ?? code;
}

/**
 * Ambang dugaan chatter: tombol yang sama terdaftar lepas lalu
 * tekan lagi lebih cepat dari ini dicurigai memantul (bounce).
 * Heuristik panduan yang dinyatakan di UI, bukan vonis (U4):
 * tekan ulang manusia tercepat pun jauh di atas 30 ms.
 */
export const AMBANG_CHATTER_MS = 30;

export type SumberTekan = 'fisik' | 'sentuh';

export interface SesiKeyboard {
  layout: LayoutId;
  hitungan: Record<string, number>;
  ditahan: string[];
  terakhirLepas: Record<string, number>;
  dugaanChatter: Record<string, number>;
  maksBersamaan: number;
  takTerpetakan: string[];
  sumber: SumberTekan[];
}

export function buatSesiKeyboard(layout: LayoutId): SesiKeyboard {
  return {
    layout, hitungan: {}, ditahan: [], terakhirLepas: {},
    dugaanChatter: {}, maksBersamaan: 0, takTerpetakan: [], sumber: [],
  };
}

export interface HasilTekan {
  sesi: SesiKeyboard;
  baru: boolean; // pertama kali tombol ini teruji
  terpetakan: boolean; // code ada di layout aktif
  chatter: boolean; // tekan ini memicu dugaan chatter
}

export function tekanTombol(
  sesi: SesiKeyboard,
  code: string,
  now: number,
  opts: { repeat?: boolean; sumber?: SumberTekan } = {},
): HasilTekan {
  const layout = LAYOUTS[sesi.layout];
  const def = daftarTombol(layout).find((t) => t.code === code);
  const next: SesiKeyboard = {
    ...sesi,
    hitungan: { ...sesi.hitungan },
    ditahan: [...sesi.ditahan],
    terakhirLepas: { ...sesi.terakhirLepas },
    dugaanChatter: { ...sesi.dugaanChatter },
    takTerpetakan: [...sesi.takTerpetakan],
    sumber: [...sesi.sumber],
  };
  const sumber = opts.sumber ?? 'fisik';
  if (!next.sumber.includes(sumber)) next.sumber.push(sumber);

  if (!def) {
    if (!next.takTerpetakan.includes(code)) next.takTerpetakan.push(code);
    return { sesi: next, baru: false, terpetakan: false, chatter: false };
  }
  if (opts.repeat) {
    // Tahan tombol: tetap menyala berdenyut, bukan tekan baru.
    if (!next.ditahan.includes(code)) next.ditahan.push(code);
    next.maksBersamaan = Math.max(next.maksBersamaan, next.ditahan.length);
    return { sesi: next, baru: false, terpetakan: true, chatter: false };
  }

  const baru = !(code in next.hitungan);
  next.hitungan[code] = (next.hitungan[code] ?? 0) + 1;

  let chatter = false;
  const lepasTerakhir = sesi.terakhirLepas[code];
  if (!baru && lepasTerakhir !== undefined
    && now - lepasTerakhir < AMBANG_CHATTER_MS) {
    chatter = true;
  }
  if (!baru && sesi.ditahan.includes(code)) {
    // keydown kedua tanpa keyup/repeat di antaranya: pantulan.
    chatter = true;
  }
  if (chatter) next.dugaanChatter[code] = (next.dugaanChatter[code] ?? 0) + 1;

  if (!next.ditahan.includes(code)) next.ditahan.push(code);
  next.maksBersamaan = Math.max(next.maksBersamaan, next.ditahan.length);
  return { sesi: next, baru, terpetakan: true, chatter };
}

export function lepasTombol(
  sesi: SesiKeyboard, code: string, now: number,
): SesiKeyboard {
  return {
    ...sesi,
    ditahan: sesi.ditahan.filter((c) => c !== code),
    terakhirLepas: { ...sesi.terakhirLepas, [code]: now },
  };
}

export interface RingkasanKeyboard {
  teruji: number;
  total: number;
  persen: number;
  belum: string[]; // code belum teruji (tanpa tombol OS)
  totalTekan: number;
  maksBersamaan: number;
  chatter: { code: string; label: string; jumlah: number }[];
}

export function ringkasanSesi(sesi: SesiKeyboard): RingkasanKeyboard {
  const layout = LAYOUTS[sesi.layout];
  const dapatDiuji = daftarTombol(layout).filter((t) => !t.os);
  const belum = dapatDiuji
    .filter((t) => !(t.code in sesi.hitungan))
    .map((t) => t.code);
  const teruji = dapatDiuji.length - belum.length;
  return {
    teruji,
    total: dapatDiuji.length,
    persen: dapatDiuji.length ? Math.round((teruji / dapatDiuji.length) * 100) : 0,
    belum,
    totalTekan: Object.values(sesi.hitungan).reduce((n, v) => n + v, 0),
    maksBersamaan: sesi.maksBersamaan,
    chatter: Object.entries(sesi.dugaanChatter)
      .map(([code, jumlah]) => ({ code, label: labelTombol(layout, code), jumlah }))
      .sort((a, b) => b.jumlah - a.jumlah),
  };
}

/** Level heatmap 0 (belum pernah) s.d. 4 (tersering). */
export function levelHeatmap(jumlah: number, maks: number): number {
  if (jumlah <= 0 || maks <= 0) return 0;
  const r = jumlah / maks;
  if (r >= 1) return 4;
  if (r >= 0.66) return 3;
  if (r >= 0.33) return 2;
  return 1;
}
