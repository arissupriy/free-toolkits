// Daftar nama bersama Kategori 17 (ACAK-1, delta D-5): satu
// implementasi pengurai tempelan + chip editor untuk spin-wheel,
// acak-nama, bracket-turnamen, dan mode giliran truth-or-dare.
// Pengurai menerima baris, koma, titik koma, dan kolom
// spreadsheet (tab); baris/token kosong terhitung dan
// dilaporkan, duplikat ditandai — tidak digabung diam-diam
// (duplikat berarti peluang berlipat, delta D-4). Simpan lokal
// free.<slug>.v1 dinyatakan di UI dan dapat dihapus satu klik.
// Nama pengguna selalu dirender via textContent (bukan HTML).

export interface HasilUrai {
  nama: string[];
  /** Baris/token kosong yang dilewati (dilaporkan ke pengguna). */
  kosong: number;
  duplikat: { nama: string; jumlah: number }[];
}

export const MAKS_NAMA = 1000;
export const LABEL_SIMPAN_LOKAL =
  'Daftar tersimpan hanya di perangkat ini (browser ini) agar tidak perlu menempel ulang — tidak dikirim ke mana pun, dan dapat dihapus satu klik.';

function rapikan(s: string): string {
  return s.trim().replace(/\s+/g, ' ');
}

function kunciNama(s: string): string {
  return rapikan(s).toLowerCase();
}

/** Urai tempelan daftar nama: baris / koma / titik koma / tab
 * kolom spreadsheet. Newline penutup bukan baris kosong. */
export function uraiDaftarNama(teks: string): HasilUrai {
  if (!teks.trim()) return { nama: [], kosong: 0, duplikat: [] };
  const baris = teks.split(/\r\n|\r|\n/);
  if (baris.length > 1 && baris[baris.length - 1] === '') baris.pop();
  const nama: string[] = [];
  let kosong = 0;
  for (const b of baris) {
    if (!b.trim()) { kosong++; continue; }
    for (const token of b.split(/[\t,;]/)) {
      const bersih = rapikan(token);
      if (!bersih) { kosong++; continue; }
      nama.push(bersih);
    }
  }
  return { nama, kosong, duplikat: deteksiDuplikat(nama) };
}

/** Kelompok duplikat (tak peka huruf besar/kecil + spasi),
 * nama tampil = kemunculan pertama. */
export function deteksiDuplikat(nama: readonly string[]): { nama: string; jumlah: number }[] {
  const peta = new Map<string, { nama: string; jumlah: number }>();
  for (const n of nama) {
    const k = kunciNama(n);
    const ada = peta.get(k);
    if (ada) ada.jumlah++;
    else peta.set(k, { nama: n, jumlah: 1 });
  }
  return [...peta.values()].filter((d) => d.jumlah > 1);
}

/** Buang duplikat, simpan kemunculan pertama. */
export function hapusDuplikat(nama: readonly string[]): string[] {
  const terlihat = new Set<string>();
  return nama.filter((n) => {
    const k = kunciNama(n);
    if (terlihat.has(k)) return false;
    terlihat.add(k);
    return true;
  });
}

// ---------- Simpan lokal (storage disuntik, teruji Node) ----------
export interface StorageDaftar {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

export function kunciDaftar(slug: string): string {
  return `free.${slug}.v1`;
}

export function bacaDaftar(storage: StorageDaftar, slug: string): string[] {
  try {
    const raw: unknown = JSON.parse(storage.getItem(kunciDaftar(slug)) ?? 'null');
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((x): x is string => typeof x === 'string')
      .map(rapikan)
      .filter(Boolean)
      .slice(0, MAKS_NAMA);
  } catch {
    return []; // storage diblokir/data rusak -> kosong, bukan gagal
  }
}

export function simpanDaftar(
  storage: StorageDaftar, slug: string, nama: readonly string[],
): void {
  try {
    const bersih = nama.map(rapikan).filter(Boolean).slice(0, MAKS_NAMA);
    storage.setItem(kunciDaftar(slug), JSON.stringify(bersih));
  } catch { /* penuh/diblokir: tool tetap jalan tanpa simpan */ }
}

export function hapusDaftar(storage: StorageDaftar, slug: string): void {
  try { storage.removeItem(kunciDaftar(slug)); } catch { /* abaikan */ }
}

// ---------- Chip editor (DOM; CSS root-anchored disuntik sekali,
// pelajaran retrofit: CSS scoped Astro tak menjangkau elemen JS) --
const CSS_ID = 'acak-daftar-css';
const CSS = `
.acak-daftar{display:grid;gap:.65rem}
.acak-daftar textarea{width:100%;box-sizing:border-box;min-height:6.5rem;padding:.8rem .9rem;border-radius:.9rem;border:1.5px solid var(--acak-garis,#d8d2e8);font:inherit;font-size:1rem;line-height:1.45;background:var(--acak-latar,#fff);color:inherit;resize:vertical}
.acak-daftar textarea:focus-visible{outline:3px solid #db2777;outline-offset:2px}
.acak-daftar-aksi{display:flex;flex-wrap:wrap;gap:.55rem}
.acak-daftar-aksi button{min-height:52px;padding:.6rem 1.15rem;border-radius:999px;border:1.5px solid var(--acak-garis,#d8d2e8);background:var(--acak-latar,#fff);color:inherit;font:inherit;font-weight:700;cursor:pointer}
.acak-daftar-aksi button.acak-primer{min-height:56px;border:none;color:#fff;background:linear-gradient(135deg,#db2777,#a36907)}
.acak-daftar-aksi button:disabled{opacity:.45;cursor:not-allowed}
.acak-daftar-aksi button:focus-visible,.acak-chip button:focus-visible{outline:3px solid #db2777;outline-offset:2px}
.acak-chip-baris{display:flex;flex-wrap:wrap;gap:.45rem;min-height:44px}
.acak-chip{display:inline-flex;align-items:center;gap:.15rem;min-height:44px;padding:.2rem .25rem .2rem .85rem;border-radius:999px;font-weight:650;background:linear-gradient(135deg,rgba(219,39,119,.13),rgba(245,158,11,.16));border:1.5px solid rgba(219,39,119,.35)}
.acak-chip.acak-chip-duplikat{border-color:#dc2626;background:rgba(220,38,38,.1)}
.acak-chip button{width:44px;height:44px;border:none;border-radius:999px;background:transparent;color:inherit;font-size:1.15rem;line-height:1;cursor:pointer}
.acak-daftar-status{margin:0;font-size:.95rem;line-height:1.45}
.acak-daftar-status .acak-peringatan{color:#b91c1c;font-weight:700}
@media (prefers-color-scheme:dark){.acak-daftar{--acak-garis:#4b4365;--acak-latar:#1d1930}.acak-daftar-status .acak-peringatan{color:#fca5a5}}
`;

function suntikCss(): void {
  if (document.getElementById(CSS_ID)) return;
  const style = document.createElement('style');
  style.id = CSS_ID;
  style.textContent = CSS;
  document.head.appendChild(style);
}

export interface EditorChip {
  ambil(): string[];
  atur(nama: readonly string[]): void;
  /** Urai + tambahkan tempelan; mengembalikan hasil urai. */
  tambahDariTeks(teks: string): HasilUrai;
  fokus(): void;
}

export function buatEditorChip(
  root: HTMLElement,
  opts: {
    awal?: readonly string[];
    label?: string;
    locale?: 'id' | 'en';
    onUbah?: (nama: string[]) => void;
  } = {},
): EditorChip {
  suntikCss();
  const en = opts.locale === 'en';
  root.classList.add('acak-daftar');
  root.replaceChildren();

  const area = document.createElement('textarea');
  area.setAttribute('aria-label', opts.label ?? (en ? 'Paste the name list' : 'Tempel daftar nama'));
  area.placeholder = en ? 'Paste the name list — one per line, comma-separated, or a spreadsheet column…' : 'Tempel daftar nama — satu per baris, dipisah koma, atau kolom spreadsheet…';
  area.rows = 4;

  const aksi = document.createElement('div');
  aksi.className = 'acak-daftar-aksi';
  const btnTambah = document.createElement('button');
  btnTambah.type = 'button';
  btnTambah.className = 'acak-primer';
  btnTambah.textContent = en ? 'Add to list' : 'Tambah ke daftar';
  const btnDuplikat = document.createElement('button');
  btnDuplikat.type = 'button';
  btnDuplikat.textContent = en ? 'Remove duplicates' : 'Hapus duplikat';
  const btnKosong = document.createElement('button');
  btnKosong.type = 'button';
  btnKosong.textContent = en ? 'Clear' : 'Kosongkan';
  aksi.append(btnTambah, btnDuplikat, btnKosong);

  const barisChip = document.createElement('div');
  barisChip.className = 'acak-chip-baris';
  barisChip.setAttribute('aria-live', 'polite');
  const status = document.createElement('p');
  status.className = 'acak-daftar-status';
  status.setAttribute('role', 'status');

  root.append(area, aksi, barisChip, status);

  let nama: string[] = [...(opts.awal ?? [])];
  let kosongTerakhir = 0;

  function render(): void {
    const duplikat = deteksiDuplikat(nama);
    const kunciDuplikat = new Set(duplikat.map((d) => kunciNama(d.nama)));
    barisChip.replaceChildren();
    nama.forEach((n, i) => {
      const chip = document.createElement('span');
      chip.className = 'acak-chip' + (kunciDuplikat.has(kunciNama(n)) ? ' acak-chip-duplikat' : '');
      const teks = document.createElement('span');
      teks.textContent = n;
      const hapus = document.createElement('button');
      hapus.type = 'button';
      hapus.textContent = '×';
      hapus.setAttribute('aria-label', en ? `Remove ${n} from the list` : `Hapus ${n} dari daftar`);
      hapus.addEventListener('click', () => {
        nama.splice(i, 1);
        kosongTerakhir = 0;
        render();
        opts.onUbah?.([...nama]);
      });
      chip.append(teks, hapus);
      barisChip.appendChild(chip);
    });
    btnDuplikat.disabled = duplikat.length === 0;
    btnKosong.disabled = nama.length === 0;
    const bagian: string[] = [
      nama.length === 0
        ? (en ? 'The list is still empty — paste names, then tap Add to list.' : 'Daftar masih kosong — tempel nama lalu ketuk Tambah ke daftar.')
        : (en ? `${nama.length} names in the list.` : `${nama.length} nama di daftar.`),
    ];
    if (kosongTerakhir > 0) bagian.push(en ? `${kosongTerakhir} empty lines skipped.` : `${kosongTerakhir} baris kosong dilewati.`);
    status.replaceChildren(document.createTextNode(bagian.join(' ') + ' '));
    if (duplikat.length > 0) {
      const peringatan = document.createElement('span');
      peringatan.className = 'acak-peringatan';
      peringatan.textContent =
        (en ? `Duplicates: ${duplikat.map((d) => `${d.nama} ×${d.jumlah}`).join(', ')} — ` +
          'duplicate names have multiplied odds of being picked. Remove duplicates if unintended.'
        : `Duplikat: ${duplikat.map((d) => `${d.nama} ×${d.jumlah}`).join(', ')} — ` +
          'nama duplikat berpeluang terpilih berlipat. Hapus duplikat bila tidak disengaja.');
      status.appendChild(peringatan);
    }
  }

  function tambahDariTeks(teks: string): HasilUrai {
    const hasil = uraiDaftarNama(teks);
    nama = [...nama, ...hasil.nama].slice(0, MAKS_NAMA);
    kosongTerakhir = hasil.kosong;
    render();
    opts.onUbah?.([...nama]);
    return hasil;
  }

  btnTambah.addEventListener('click', () => {
    tambahDariTeks(area.value);
    area.value = '';
    area.focus();
  });
  btnDuplikat.addEventListener('click', () => {
    nama = hapusDuplikat(nama);
    kosongTerakhir = 0;
    render();
    opts.onUbah?.([...nama]);
  });
  btnKosong.addEventListener('click', () => {
    nama = [];
    kosongTerakhir = 0;
    render();
    opts.onUbah?.([]);
  });

  render();
  return {
    ambil: () => [...nama],
    atur(baru) { nama = [...baru]; kosongTerakhir = 0; render(); },
    tambahDariTeks,
    fokus: () => area.focus(),
  };
}
