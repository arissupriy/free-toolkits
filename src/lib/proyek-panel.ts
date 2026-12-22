// Panel "Proyek tersimpan" bersama untuk studio (Gelombang G chunk 2).
// Studio menyerahkan adapter ambil/terapkan; panel mengurus nama,
// daftar, buka/duplikat/hapus, ukuran, dan status. Hanya menyimpan
// atas klik eksplisit pengguna — tidak ada autosave/keep-copies.
import {
  daftarProyek, simpanProyek, bacaProyek, hapusProyek, duplikatProyek,
  normalisasiNamaProyek, formatUkuranProyek, type MetaProyek,
} from './proyek.ts';

export interface AdapterProyek {
  slug: string;
  /** Label studio untuk teks panel, mis. "Photo Editor". */
  label: string;
  /** Keadaan saat ini; lempar Error berpesan ramah bila belum bisa. */
  ambil: () => unknown | Promise<unknown>;
  /** Terapkan payload proyek yang dibuka ke studio. */
  terapkan: (data: unknown, meta: MetaProyek) => void | Promise<void>;
  /** Nama bawaan yang disarankan (mis. nama berkas sumber). */
  namaBawaan?: () => string;
  /** Bahasa panel; bawaan Indonesia (studio EN mengoper 'en'). */
  locale?: 'id' | 'en';
}

const esc = (s: string): string =>
  s.replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

const fmtTanggal = (t: number, locale: 'id' | 'en' = 'id'): string =>
  new Date(t).toLocaleString(locale === 'en' ? 'en-GB' : 'id-ID', {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });

export function pasangPanelProyek(wadah: HTMLElement, adapter: AdapterProyek): void {
  if (wadah.dataset.proyekBound) return;
  wadah.dataset.proyekBound = '1';
  const en = adapter.locale === 'en';
  const tr = (id: string, enText: string) => (en ? enText : id);
  wadah.innerHTML = `
    <p class="proyek-note">${tr(
      `Simpan keadaan ${esc(adapter.label)} ini sebagai proyek bernama
    di IndexedDB perangkatmu — hanya bila kamu menekan simpan, tidak otomatis,
    tidak diunggah. Proyek bisa dibuka lagi, diduplikat, dan dihapus di sini
    atau di <a href="/pusat-privasi/">Pusat Privasi</a>.`,
      `Save this ${esc(adapter.label)} state as a named project in your
    device's IndexedDB — only when you press save, never automatically,
    never uploaded. Projects can be reopened, duplicated, and deleted here
    or in the <a href="/en/privacy-center/">Privacy Center</a>.`,
    )}</p>
    <div class="proyek-simpan">
      <label class="proyek-label">${tr('Nama proyek', 'Project name')}
        <input type="text" data-proyek-nama maxlength="80" autocomplete="off"
          placeholder="${tr('mis. Poster promo Juli', 'e.g. July promo poster')}" />
      </label>
      <button type="button" class="proyek-btn proyek-primer" data-proyek-simpan>${tr('Simpan proyek', 'Save project')}</button>
    </div>
    <p class="proyek-status" role="status" aria-live="polite" data-proyek-status></p>
    <div data-proyek-daftar></div>`;

  const namaEl = wadah.querySelector<HTMLInputElement>('[data-proyek-nama]')!;
  const simpanBtn = wadah.querySelector<HTMLButtonElement>('[data-proyek-simpan]')!;
  const statusEl = wadah.querySelector<HTMLElement>('[data-proyek-status]')!;
  const daftarEl = wadah.querySelector<HTMLElement>('[data-proyek-daftar]')!;
  const status = (pesan: string) => { statusEl.textContent = pesan; };
  let konfirmasiHapus: string | null = null;

  async function renderDaftar(): Promise<void> {
    const list = await daftarProyek(adapter.slug);
    if (!wadah.isConnected) return;
    if (!list.length) {
      daftarEl.innerHTML = `<p class="proyek-note">${tr('Belum ada proyek tersimpan untuk studio ini.', 'No saved projects for this studio yet.')}</p>`;
      return;
    }
    const total = list.reduce((a, p) => a + p.ukuran, 0);
    daftarEl.innerHTML = `
      <p class="proyek-total">${list.length} ${tr('proyek', 'projects')} · ${tr('total', 'total')} ±${formatUkuranProyek(total)} ${tr('di perangkat ini', 'on this device')}</p>
      <ul class="proyek-list">${list.map((p) => `
        <li class="proyek-item">
          <div class="proyek-meta">
            <strong>${esc(p.nama)}</strong>
            <span>${fmtTanggal(p.diubah, adapter.locale)} · ±${formatUkuranProyek(p.ukuran)}</span>
          </div>
          ${konfirmasiHapus === p.id ? `
          <div class="proyek-aksi proyek-konfirmasi">
            <span>${tr('Hapus proyek ini?', 'Delete this project?')}</span>
            <button type="button" class="proyek-btn proyek-bahaya" data-proyek-hapus-ya="${esc(p.id)}">${tr('Ya, hapus', 'Yes, delete')}</button>
            <button type="button" class="proyek-btn" data-proyek-hapus-batal>${tr('Batal', 'Cancel')}</button>
          </div>` : `
          <div class="proyek-aksi">
            <button type="button" class="proyek-btn" data-proyek-buka="${esc(p.id)}">${tr('Buka', 'Open')}</button>
            <button type="button" class="proyek-btn" data-proyek-duplikat="${esc(p.id)}">${tr('Duplikat', 'Duplicate')}</button>
            <button type="button" class="proyek-btn proyek-bahaya" data-proyek-hapus="${esc(p.id)}">${tr('Hapus', 'Delete')}</button>
          </div>`}
        </li>`).join('')}
      </ul>`;
  }

  simpanBtn.addEventListener('click', async () => {
    const nama = normalisasiNamaProyek(namaEl.value)
      ?? normalisasiNamaProyek(adapter.namaBawaan?.() ?? '');
    if (!nama) {
      status(tr('Beri nama proyek dulu, lalu tekan Simpan proyek.', 'Name the project first, then press Save project.'));
      namaEl.focus();
      return;
    }
    simpanBtn.disabled = true;
    try {
      const data = await adapter.ambil();
      const meta = await simpanProyek(adapter.slug, nama, data);
      namaEl.value = '';
      status(tr(`Proyek “${meta.nama}” tersimpan di perangkat ini (±${formatUkuranProyek(meta.ukuran)}).`, `Project “${meta.nama}” saved on this device (±${formatUkuranProyek(meta.ukuran)}).`));
      await renderDaftar();
    } catch (e) {
      status(e instanceof Error && e.message
        ? e.message
        : tr('Gagal menyimpan proyek — penyimpanan browser mungkin penuh atau diblokir.', 'Could not save the project — browser storage may be full or blocked.'));
    } finally {
      simpanBtn.disabled = false;
    }
  });

  daftarEl.addEventListener('click', async (ev) => {
    const btn = (ev.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!btn) return;
    const { proyekBuka, proyekDuplikat, proyekHapus, proyekHapusYa } = btn.dataset;
    try {
      if (proyekBuka) {
        const proyek = await bacaProyek(proyekBuka);
        if (!proyek) { status(tr('Proyek tidak ditemukan — mungkin sudah dihapus.', 'Project not found — it may have been deleted.')); await renderDaftar(); return; }
        const { data, ...meta } = proyek;
        await adapter.terapkan(data, meta);
        status(tr(`Proyek “${meta.nama}” dibuka.`, `Project “${meta.nama}” opened.`));
      } else if (proyekDuplikat) {
        const meta = await duplikatProyek(proyekDuplikat);
        status(meta ? tr(`Duplikat tersimpan sebagai “${meta.nama}”.`, `Duplicate saved as “${meta.nama}”.`) : tr('Proyek tidak ditemukan.', 'Project not found.'));
        await renderDaftar();
      } else if (proyekHapus) {
        konfirmasiHapus = proyekHapus;
        await renderDaftar();
      } else if (proyekHapusYa) {
        await hapusProyek(proyekHapusYa);
        konfirmasiHapus = null;
        status(tr('Proyek dihapus dari perangkat ini.', 'Project deleted from this device.'));
        await renderDaftar();
      } else if (btn.hasAttribute('data-proyek-hapus-batal')) {
        konfirmasiHapus = null;
        await renderDaftar();
      }
    } catch (e) {
      status(e instanceof Error && e.message
        ? e.message
        : tr('Tindakan gagal — coba lagi, atau periksa penyimpanan browser.', 'Action failed — try again, or check browser storage.'));
    }
  });

  void renderDaftar();
}

/** Kanvas/gambar -> Blob PNG untuk payload proyek (tanpa kehilangan). */
export function sumberKeBlobPng(
  sumber: CanvasImageSource, w: number, h: number, locale: 'id' | 'en' = 'id',
): Promise<Blob> {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  c.getContext('2d')!.drawImage(sumber, 0, 0, c.width, c.height);
  return new Promise((selesai, gagal) => {
    c.toBlob((b) => (b ? selesai(b) : gagal(new Error(locale === 'en' ? 'Could not package the project image.' : 'Gagal mengemas gambar proyek.'))), 'image/png');
  });
}

/** Blob proyek -> kanvas siap gambar. */
export async function blobKeKanvas(blob: Blob): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(blob);
  const c = document.createElement('canvas');
  c.width = bmp.width;
  c.height = bmp.height;
  c.getContext('2d')!.drawImage(bmp, 0, 0);
  bmp.close();
  return c;
}
