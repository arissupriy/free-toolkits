// Logika murni tasbih-digital (ISL-3, spec §2.6): target,
// putaran, reset ber-undo, -1, sesi hari ini, preferensi.
// Nol dependensi; diuji Node (tests/islami-isl3.test.mjs) dan
// dipakai komponen TasbihDigitalTool. Penyimpanan lokal satu
// kunci free.*.v1, dapat dihapus satu klik; tanpa akun.

export const KUNCI_STORAGE = 'free.tasbih-digital.v1';

export interface PresetDzikir { id: string; label: string; arab: string }

export const PRESET_DZIKIR: PresetDzikir[] = [
  { id: 'subhanallah', label: 'Subhanallah', arab: 'سُبْحَانَ ٱللَّٰهِ' },
  { id: 'alhamdulillah', label: 'Alhamdulillah', arab: 'ٱلْحَمْدُ لِلَّٰهِ' },
  { id: 'allahu-akbar', label: 'Allahu Akbar', arab: 'ٱللَّٰهُ أَكْبَرُ' },
  { id: 'astaghfirullah', label: 'Astaghfirullah', arab: 'أَسْتَغْفِرُ ٱللَّٰهَ' },
  { id: 'la-ilaha-illallah', label: 'La ilaha illallah', arab: 'لَا إِلَٰهَ إِلَّا ٱللَّٰهُ' },
  { id: 'shalawat', label: 'Shalawat', arab: 'ٱللَّٰهُمَّ صَلِّ عَلَىٰ مُحَمَّدٍ' },
];

export const TARGET_PRESET = [33, 99, 100, 1000] as const;
export const TARGET_MAKS = 100000;

export interface StateTasbih {
  dzikirId: string;
  kustomLabel: string;
  kustomArab: string;
  target: number;
  hitung: number;
  putaran: number;
}

export function buatState(partial: Partial<StateTasbih> = {}): StateTasbih {
  return {
    dzikirId: 'subhanallah', kustomLabel: '', kustomArab: '',
    target: 33, hitung: 0, putaran: 0, ...partial,
  };
}

export function labelDzikir(s: StateTasbih): { label: string; arab: string } {
  if (s.dzikirId === 'kustom') {
    return { label: s.kustomLabel.trim() || 'Dzikir kustom', arab: s.kustomArab.trim() };
  }
  const p = PRESET_DZIKIR.find((d) => d.id === s.dzikirId) ?? PRESET_DZIKIR[0];
  return { label: p.label, arab: p.arab };
}

/** Satu ketuk. Mencapai target: hitung tetap = target (cincin
 * penuh terlihat), putaran +1; ketuk berikutnya memulai
 * putaran baru dari 1. */
export function ketuk(s: StateTasbih): { state: StateTasbih; capaiTarget: boolean } {
  const hitung = s.hitung >= s.target ? 1 : s.hitung + 1;
  const capaiTarget = hitung === s.target;
  return {
    state: { ...s, hitung, putaran: s.putaran + (capaiTarget ? 1 : 0) },
    capaiTarget,
  };
}

/** Kurangi satu (salah ketuk). Dari keadaan penuh membatalkan
 * putaran terakhir; lantai 0. */
export function kurangi(s: StateTasbih): StateTasbih {
  if (s.hitung <= 0) return s;
  const dariPenuh = s.hitung === s.target && s.putaran > 0;
  return { ...s, hitung: s.hitung - 1, putaran: s.putaran - (dariPenuh ? 1 : 0) };
}

export type UndoTasbih = StateTasbih | null;

export function resetDenganUndo(s: StateTasbih): { state: StateTasbih; undo: UndoTasbih } {
  return { state: { ...s, hitung: 0, putaran: 0 }, undo: { ...s } };
}

/** Ganti dzikir mereset hitungan (siklus dzikir baru) tetapi
 * snapshot lama dapat di-undo satu ketuk. */
export function gantiDzikir(
  s: StateTasbih, dzikirId: string,
): { state: StateTasbih; undo: UndoTasbih } {
  return { state: { ...s, dzikirId, hitung: 0, putaran: 0 }, undo: { ...s } };
}

export function pulihkanUndo(s: StateTasbih, undo: UndoTasbih): StateTasbih {
  return undo ? { ...undo } : s;
}

export function validasiTarget(nilai: unknown): number | null {
  const n = typeof nilai === 'string' ? Number(nilai.trim()) : nilai;
  if (typeof n !== 'number' || !Number.isInteger(n)) return null;
  return n >= 1 && n <= TARGET_MAKS ? n : null;
}

/** Ganti target menjepit hitung ke target baru tanpa
 * menambah putaran otomatis. */
export function gantiTarget(s: StateTasbih, target: number): StateTasbih {
  if (validasiTarget(target) === null) return s;
  return { ...s, target, hitung: Math.min(s.hitung, target) };
}

export function progres(s: StateTasbih): number {
  return s.target > 0 ? Math.min(1, s.hitung / s.target) : 0;
}

// ---------- Sesi hari ini ----------
export interface EntriSesi { label: string; total: number; putaran: number }
export interface SesiHariIni { tanggal: string; entri: EntriSesi[] }

export function tanggalLokal(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function sesiKosong(tanggal: string): SesiHariIni {
  return { tanggal, entri: [] };
}

/** Catat delta +1 (ketuk) / -1 (kurangi) per label dzikir.
 * Reset tidak menghapus riwayat: dzikirnya sudah terjadi. */
export function catatSesi(
  sesi: SesiHariIni, label: string, delta: 1 | -1, capaiTarget: boolean,
): SesiHariIni {
  const entri = sesi.entri.map((e) => ({ ...e }));
  let e = entri.find((x) => x.label === label);
  if (!e) { e = { label, total: 0, putaran: 0 }; entri.push(e); }
  e.total = Math.max(0, e.total + delta);
  if (capaiTarget && delta === 1) e.putaran += 1;
  return { tanggal: sesi.tanggal, entri };
}

export function totalSesi(sesi: SesiHariIni): number {
  return sesi.entri.reduce((a, e) => a + e.total, 0);
}

/** Sesi tanggal lain / data rusak -> kosong hari ini. */
export function normalisasiSesi(raw: unknown, tanggalHariIni: string): SesiHariIni {
  if (!raw || typeof raw !== 'object') return sesiKosong(tanggalHariIni);
  const r = raw as { tanggal?: unknown; entri?: unknown };
  if (r.tanggal !== tanggalHariIni || !Array.isArray(r.entri)) return sesiKosong(tanggalHariIni);
  const entri: EntriSesi[] = [];
  for (const x of r.entri) {
    if (!x || typeof x !== 'object') continue;
    const e = x as { label?: unknown; total?: unknown; putaran?: unknown };
    if (typeof e.label !== 'string' || !e.label.trim()) continue;
    const bulat = (v: unknown) => (typeof v === 'number' && Number.isFinite(v)
      ? Math.max(0, Math.floor(v)) : 0);
    entri.push({ label: e.label.slice(0, 80), total: bulat(e.total), putaran: bulat(e.putaran) });
  }
  return { tanggal: tanggalHariIni, entri };
}

// ---------- Preferensi tersimpan (minimal, dapat dihapus) ----------
export interface PrefsTasbih extends StateTasbih {
  getar: boolean;
  suara: boolean;
  wakeLock: boolean;
}

export function prefsDefault(): PrefsTasbih {
  return { ...buatState(), getar: true, suara: false, wakeLock: false };
}

export function normalisasiPrefs(raw: unknown): PrefsTasbih {
  const d = prefsDefault();
  if (!raw || typeof raw !== 'object') return d;
  const r = raw as Record<string, unknown>;
  const idSah = PRESET_DZIKIR.some((p) => p.id === r.dzikirId) || r.dzikirId === 'kustom';
  const target = validasiTarget(r.target) ?? d.target;
  const bulat = (v: unknown, maks: number) => (typeof v === 'number' && Number.isFinite(v)
    ? Math.min(maks, Math.max(0, Math.floor(v))) : 0);
  const teks = (v: unknown, maks: number) => (typeof v === 'string' ? v.slice(0, maks) : '');
  return {
    dzikirId: idSah ? (r.dzikirId as string) : d.dzikirId,
    kustomLabel: teks(r.kustomLabel, 80),
    kustomArab: teks(r.kustomArab, 120),
    target,
    hitung: Math.min(bulat(r.hitung, TARGET_MAKS), target),
    putaran: bulat(r.putaran, TARGET_MAKS),
    getar: typeof r.getar === 'boolean' ? r.getar : d.getar,
    suara: r.suara === true,
    wakeLock: r.wakeLock === true,
  };
}
