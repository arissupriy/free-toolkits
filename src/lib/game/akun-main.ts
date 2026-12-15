// Halaman /akun/ GAM-3: kelola akun sinkronisasi anonim Game
// Nusantara — status, buat/masuk kode, daftar save tersinkron,
// ekspor JSON, hapus berjenjang (satu save -> semua save -> akun
// re-autentikasi), copy retensi 90 hari + Time Travel jujur.
// Dunia visual terang situs (DESIGN.md), sentuh ≥44/primer ≥52.

import {
  cekSesi, buatAkun, masukKode, masukPair, keluarAkun,
  daftarSaveCloud, hapusSaveCloud, eksporAkun, hapusSemuaSave,
  hapusAkun, setPetunjukMasuk, type MetaSaveCloud,
} from './sync.ts';
import { pasangWidgetTurnstile } from './turnstile.ts';
import { formatWaktu } from './sync-ui.ts';

const CSS_AKUN = `
.gn-akun{display:grid;gap:18px}
.gn-akun-kartu{background:#f5f5f7;border-radius:24px;padding:24px}
.gn-akun-kartu h2{margin:0 0 8px;font-size:24px;letter-spacing:-.02em}
.gn-akun-kartu p{margin:0 0 14px;color:#424245;line-height:1.6}
.gn-akun-aksi{display:flex;flex-direction:column;gap:10px}
@media(min-width:640px){.gn-akun-aksi{flex-direction:row;flex-wrap:wrap}}
.gn-akun-tombol{display:inline-flex;align-items:center;justify-content:center;gap:8px;
 min-height:52px;padding:13px 26px;border-radius:999px;cursor:pointer;font:inherit;
 font-weight:650;font-size:16px;border:1.5px solid #d2d2d7;background:#fff;color:#1d1d1f;
 touch-action:manipulation}
.gn-akun-tombol.primer{background:#0071e3;border-color:transparent;color:#fff}
.gn-akun-tombol.primer:hover{background:#0077ed}
.gn-akun-tombol.bahaya{color:#d70015;border-color:rgba(215,0,21,.45)}
.gn-akun-tombol:focus-visible,.gn-akun input:focus-visible{outline:3px solid rgba(0,113,227,.5);outline-offset:2px}
.gn-akun-tombol:disabled{opacity:.55;cursor:default}
.gn-akun label{display:block;font-size:14px;font-weight:650;margin:14px 0 6px}
.gn-akun input[type="text"]{width:100%;min-height:52px;border-radius:14px;padding:10px 14px;
 font:inherit;font-size:16px;border:1.5px solid #d2d2d7;background:#fff;color:#1d1d1f;box-sizing:border-box}
.gn-akun-kode{border:1.5px dashed #b45309;border-radius:16px;padding:18px;background:#fffbeb;
 text-align:center;margin:14px 0}
.gn-akun-kode strong{display:block;font-family:ui-monospace,Menlo,Consolas,monospace;
 font-size:clamp(16px,4.6vw,21px);letter-spacing:.05em;word-break:break-all}
.gn-akun-kode small{display:block;margin-top:8px;color:#92400e;line-height:1.5}
.gn-akun-save{display:flex;justify-content:space-between;align-items:center;gap:12px;
 padding:14px 0;border-bottom:1px solid #d2d2d7;flex-wrap:wrap}
.gn-akun-save:last-child{border-bottom:0}
.gn-akun-save strong{font-size:17px}
.gn-akun-save span{display:block;color:#6e6e73;font-size:14px;margin-top:2px}
.gn-akun-catatan{font-size:14.5px;color:#424245;min-height:22px}
.gn-akun-form{display:grid;gap:12px;margin-top:16px;justify-items:start}
.gn-akun-form .gn-akun-catatan{margin:0}
.gn-akun-status{display:flex;align-items:center;gap:10px;font-weight:700;font-size:17px;min-height:44px}
.gn-akun-titik{width:12px;height:12px;border-radius:50%;background:#aeaeb2;flex:none}
.gn-akun-titik.ok{background:#248a3d}
.dark .gn-akun-kartu{background:#1c1c1e}
.dark .gn-akun-kartu p,.dark .gn-akun-catatan{color:#d1d1d6}
.dark .gn-akun-tombol{background:#2c2c2e;color:#f5f5f7;border-color:#48484a}
.dark .gn-akun-tombol.primer{background:#0071e3;color:#fff}
.dark .gn-akun input[type="text"]{background:#2c2c2e;color:#f5f5f7;border-color:#48484a}
.dark .gn-akun-save{border-color:#38383a}
.dark .gn-akun-kode{background:#2a1f08}
`;

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K, kelas?: string, teks?: string,
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (kelas) e.className = kelas;
  if (teks) e.textContent = teks;
  return e;
}
function tombol(teks: string, onKlik: () => void, jenis = ''): HTMLButtonElement {
  const b = el('button', `gn-akun-tombol ${jenis}`, teks);
  b.type = 'button';
  b.addEventListener('click', onKlik);
  return b;
}
const NAMA_GAME: Record<string, string> = { 'ular-klasik': 'Ular Klasik' };

export function pasangAkun(root: HTMLElement): void {
  if (!document.getElementById('gn-akun-css')) {
    const style = el('style');
    style.id = 'gn-akun-css';
    style.textContent = CSS_AKUN;
    document.head.append(style);
  }
  const akar = el('div', 'gn-akun');
  const catatan = el('p', 'gn-akun-catatan', '');
  catatan.setAttribute('aria-live', 'polite');
  root.replaceChildren(akar, catatan);
  let sitekey: string | null = null;

  /** Status lokal berdampingan widget+tombol (aria-live) — pesan
   * form tidak boleh jauh di bawah lipatan (defect cek live 15 Des). */
  function statusForm(): HTMLParagraphElement {
    const p = el('p', 'gn-akun-catatan',
      'Selesaikan verifikasi anti-bot untuk mengaktifkan tombol.');
    p.setAttribute('aria-live', 'polite');
    p.setAttribute('role', 'status');
    return p;
  }
  /** Tombol submit ter-gate token: aktif hanya sesudah Turnstile
   * sukses; kedaluwarsa/error/reset menonaktifkan lagi. */
  function gerbang(
    tombolSubmit: HTMLButtonElement, status: HTMLParagraphElement,
  ): (t: string | null) => void {
    tombolSubmit.disabled = true;
    return (t) => {
      tombolSubmit.disabled = !t;
      status.textContent = t
        ? 'Verifikasi selesai — tombol aktif.'
        : 'Selesaikan verifikasi anti-bot untuk mengaktifkan tombol.';
    };
  }

  async function widget(
    wadah: HTMLElement, aksi: 'create' | 'redeem',
    onToken: (t: string | null) => void, status: HTMLParagraphElement,
  ): Promise<(() => void) | null> {
    if (!sitekey) sitekey = (await cekSesi()).turnstileSiteKey;
    if (!sitekey) {
      status.textContent = 'Sinkronisasi belum aktif di server ini.';
      return null;
    }
    const gelap = document.documentElement.classList.contains('dark');
    return pasangWidgetTurnstile(wadah, sitekey, aksi, onToken, gelap ? 'dark' : 'light');
  }

  function kartuKode(kode: string): HTMLElement {
    const kartu = el('div', 'gn-akun-kode');
    kartu.append(el('strong', undefined, kode),
      el('small', undefined,
        'Hanya ditampilkan SEKALI. Simpan di tempat aman — kode hilang berarti '
        + 'save tersinkron tidak bisa dipulihkan.'));
    return kartu;
  }

  async function tampil(): Promise<void> {
    akar.replaceChildren(el('p', undefined, 'Memeriksa status akun…'));
    let sesi;
    try {
      sesi = await cekSesi();
      sitekey = sesi.turnstileSiteKey;
    } catch {
      akar.replaceChildren(el('p', undefined,
        'Tidak bisa menghubungi server sinkronisasi. Periksa koneksimu lalu muat ulang.'));
      return;
    }
    setPetunjukMasuk(localStorage, sesi.masuk);
    if (!sesi.masuk) tampilBelumMasuk();
    else await tampilMasuk(sesi.akun?.dibuatPada ?? null);
  }

  function tampilBelumMasuk(): void {
    const kartu = el('section', 'gn-akun-kartu');
    kartu.append(el('h2', undefined, 'Belum masuk'));
    kartu.append(el('p', undefined,
      'Akun Game Nusantara bersifat anonim: tanpa email, nama, atau nomor telepon. '
      + 'Satu kode sinkronisasi adalah kuncinya — buat baru, atau masuk dengan kode '
      + 'yang sudah kamu punya (termasuk kode pairing 10 menit dari perangkat lain). '
      + 'Tanpa akun pun semua game utuh dan progres tersimpan di perangkat.'));
    const aksi = el('div', 'gn-akun-aksi');
    const areaForm = el('div');
    const tombolBuat = tombol('Buat kode sinkronisasi', () => {
      tombolBuat.disabled = true;
      let token: string | null = null;
      let reset: (() => void) | null = null;
      const wadah = el('div');
      const status = statusForm();
      const buat = tombol('Buat akun anonim', async () => {
        if (!token) { status.textContent = 'Selesaikan verifikasi anti-bot dulu.'; return; }
        buat.disabled = true;
        try {
          const hasil = await buatAkun(token);
          areaForm.replaceChildren(
            el('p', undefined, 'Akun anonim dibuat. Ini kode sinkronisasimu:'),
            kartuKode(hasil.syncCode),
          );
          const aksiKode = el('div', 'gn-akun-aksi');
          aksiKode.append(
            tombol('Salin kode', async () => {
              try {
                await navigator.clipboard.writeText(hasil.syncCode);
                catatan.textContent = 'Kode tersalin.';
              } catch { catatan.textContent = 'Salin manual kode di atas.'; }
            }, 'primer'),
            tombol('Sudah kusimpan, lanjut', () => void tampil()),
          );
          areaForm.append(aksiKode);
        } catch (e) {
          reset?.();
          status.textContent = e instanceof Error ? e.message : 'Gagal membuat akun.';
        }
      }, 'primer');
      const form = el('div', 'gn-akun-form');
      form.append(wadah, status, buat);
      areaForm.replaceChildren(form);
      const setToken = gerbang(buat, status);
      void widget(wadah, 'create', (t) => { token = t; setToken(t); }, status)
        .then((r) => { reset = r; });
    }, 'primer');
    const tombolMasuk = tombol('Punya kode? Masuk', () => {
      tombolMasuk.disabled = true;
      let token: string | null = null;
      let reset: (() => void) | null = null;
      const input = el('input');
      input.type = 'text';
      input.autocomplete = 'off';
      input.placeholder = 'XXXX-XXXX-XXXX-… atau kode pairing';
      input.setAttribute('aria-label', 'Kode sinkronisasi atau kode pairing');
      const wadah = el('div');
      const status = statusForm();
      const masuk = tombol('Masuk', async () => {
        if (!token) { status.textContent = 'Selesaikan verifikasi anti-bot dulu.'; return; }
        masuk.disabled = true;
        const kode = input.value.trim();
        try {
          if (kode.replace(/[-\s]/g, '').length <= 10) await masukPair(kode, token);
          else await masukKode(kode, token);
          catatan.textContent = 'Berhasil masuk.';
          await tampil();
        } catch (e) {
          reset?.();
          status.textContent = e instanceof Error ? e.message : 'Kode tidak dikenali.';
        }
      }, 'primer');
      const label = el('label', undefined, 'Kode sinkronisasi / pairing');
      const form = el('div', 'gn-akun-form');
      form.append(wadah, status, masuk);
      areaForm.replaceChildren(label, input, form);
      const setToken = gerbang(masuk, status);
      void widget(wadah, 'redeem', (t) => { token = t; setToken(t); }, status)
        .then((r) => { reset = r; });
      input.focus();
    });
    aksi.append(tombolBuat, tombolMasuk);
    kartu.append(aksi, areaForm);
    akar.replaceChildren(kartu, kartuRetensi());
  }

  function kartuRetensi(): HTMLElement {
    const kartu = el('section', 'gn-akun-kartu');
    kartu.append(el('h2', undefined, 'Data & retensi, apa adanya'));
    kartu.append(el('p', undefined,
      'Yang tersimpan di server hanya: hash kode sinkronisasimu (bukan kodenya), '
      + 'sesi masuk, dan blob save game terkompresi (maks 64 KB per game, '
      + '256 KB per akun) — tanpa nama, email, atau analitik. Akun tanpa save '
      + 'dan tanpa aktivitas dapat dihapus sesudah 90 hari. Menghapus akun '
      + 'menghapus datanya dari database aktif saat itu juga; salinan backup '
      + 'Time Travel D1 (jendela 7 hari paket gratis Cloudflare) ikut musnah '
      + 'sesudah jendelanya lewat, jadi penghapusan tuntas dari semua salinan '
      + 'memakan waktu sampai 7 hari.'));
    return kartu;
  }

  async function tampilMasuk(dibuatPada: number | null): Promise<void> {
    const kartuStatus = el('section', 'gn-akun-kartu');
    const status = el('div', 'gn-akun-status');
    const titik = el('span', 'gn-akun-titik ok');
    status.append(titik, el('span', undefined, 'Masuk sebagai akun anonim'));
    kartuStatus.append(status);
    if (dibuatPada) {
      kartuStatus.append(el('p', undefined,
        `Akun dibuat ${formatWaktu(dibuatPada)}. Progres game tersinkron otomatis `
        + 'dari perangkat yang masuk; main tetap local-first dan offline.'));
    }
    const aksiStatus = el('div', 'gn-akun-aksi');
    aksiStatus.append(
      tombol('Unduh data akun (JSON)', async () => {
        try {
          const data = await eksporAkun();
          const blob = new Blob([JSON.stringify(data, null, 2)],
            { type: 'application/json' });
          const a = el('a');
          a.href = URL.createObjectURL(blob);
          a.download = 'free-toolkits-akun-game.json';
          a.click();
          URL.revokeObjectURL(a.href);
          catatan.textContent = 'Data akun terunduh.';
        } catch (e) {
          catatan.textContent = e instanceof Error ? e.message : 'Ekspor gagal.';
        }
      }, 'primer'),
      tombol('Keluar di perangkat ini', async () => {
        try { await keluarAkun(); } catch { /* tetap keluar lokal */ }
        setPetunjukMasuk(localStorage, false);
        catatan.textContent = 'Keluar. Progres di perangkat ini tidak dihapus.';
        await tampil();
      }),
    );
    kartuStatus.append(aksiStatus);

    const kartuSave = el('section', 'gn-akun-kartu');
    kartuSave.append(el('h2', undefined, 'Save tersinkron'));
    let saves: MetaSaveCloud[] = [];
    try { saves = (await daftarSaveCloud()).saves; } catch { /* tampil kosong */ }
    if (!saves.length) {
      kartuSave.append(el('p', undefined,
        'Belum ada save tersinkron. Mainkan game Game Nusantara di perangkat ini '
        + 'dan progresnya akan naik sendiri.'));
    }
    for (const save of saves) {
      const baris = el('div', 'gn-akun-save');
      const kiri = el('div');
      kiri.append(
        el('strong', undefined, NAMA_GAME[save.gameId] ?? save.gameId),
        el('span', undefined,
          `Terakhir diubah ${formatWaktu(save.clientSavedAtMs)} · `
          + `${Math.max(1, Math.round(save.blobBytes / 1024))} KB · versi server ${save.serverVersion}`),
      );
      baris.append(kiri, tombol('Hapus save ini', async () => {
        if (!confirm(`Hapus save tersinkron ${NAMA_GAME[save.gameId] ?? save.gameId}? `
          + 'Progres di perangkat ini tidak ikut terhapus.')) return;
        try {
          await hapusSaveCloud(save.gameId);
          catatan.textContent = 'Save tersinkron dihapus.';
          await tampil();
        } catch (e) {
          catatan.textContent = e instanceof Error ? e.message : 'Gagal menghapus.';
        }
      }, 'bahaya'));
      kartuSave.append(baris);
    }

    const kartuBahaya = el('section', 'gn-akun-kartu');
    kartuBahaya.append(el('h2', undefined, 'Zona hapus'));
    kartuBahaya.append(el('p', undefined,
      'Berjenjang: hapus semua save tersinkron saja, atau hapus akun seluruhnya. '
      + 'Progres lokal di perangkatmu tidak pernah ikut terhapus dari sini.'));
    const aksiBahaya = el('div', 'gn-akun-aksi');
    const areaHapus = el('div');
    aksiBahaya.append(
      tombol('Hapus semua save tersinkron', async () => {
        if (!confirm('Hapus SEMUA save tersinkron? Akun tetap ada.')) return;
        try {
          const hasil = await hapusSemuaSave();
          catatan.textContent = `${hasil.terhapus} save tersinkron dihapus.`;
          await tampil();
        } catch (e) {
          catatan.textContent = e instanceof Error ? e.message : 'Gagal menghapus.';
        }
      }, 'bahaya'),
      tombol('Hapus akun…', () => {
        const input = el('input');
        input.type = 'text';
        input.autocomplete = 'off';
        input.placeholder = 'XXXX-XXXX-XXXX-…';
        input.setAttribute('aria-label', 'Kode sinkronisasi untuk konfirmasi hapus akun');
        const label = el('label', undefined,
          'Ketik kode sinkronisasimu untuk menghapus akun (re-autentikasi)');
        areaHapus.replaceChildren(label, input, tombol('Hapus akun permanen', async () => {
          try {
            const hasil = await hapusAkun(input.value.trim());
            setPetunjukMasuk(localStorage, false);
            catatan.textContent = hasil.catatan;
            await tampil();
          } catch (e) {
            catatan.textContent = e instanceof Error ? e.message : 'Gagal menghapus akun.';
          }
        }, 'bahaya'));
        input.focus();
      }, 'bahaya'),
    );
    kartuBahaya.append(aksiBahaya, areaHapus);

    akar.replaceChildren(kartuStatus, kartuSave, kartuBahaya, kartuRetensi());
  }

  void tampil();
}
