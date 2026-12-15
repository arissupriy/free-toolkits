// Panel sinkronisasi di shell game GAM-3 — konsep per-tool:
// "brankas progres" di kolom samping panggung (mobile: di bawah
// aksi, jangkauan ibu jari). Status hidup berdenyut, kode kunci
// tampil sebagai kartu dashed yang disalin sekali, pairing dengan
// hitung mundur 10 menit, konflik sebagai dua kartu pilihan
// berdampingan (perangkat ini vs tersinkron) — tidak ada timpa
// diam-diam. Sentuh ≥44, primer ≥52, form mengembang animatif,
// reduced-motion dihormati shell. Turnstile hanya dimuat saat
// form dibuka.

import {
  KlienSync, GalatApi, cekSesi, buatAkun, masukKode, buatPair,
  masukPair, keluarAkun, petunjukMasuk, setPetunjukMasuk,
  type HasilSync, type MetaSaveCloud,
} from './sync.ts';
import { pasangWidgetTurnstile } from './turnstile.ts';

const CSS_SYNC = `
.gn-sync{border:1px solid rgba(255,214,150,.35);background:rgba(20,6,4,.5);
 border-radius:16px;padding:14px 16px;color:#fff7e8;container-type:inline-size}
.gn-sync h3{margin:0 0 8px;font-size:15px;color:#fcd9a0;letter-spacing:.04em;text-transform:uppercase}
.gn-sync p{margin:0 0 10px;color:#f3d9b8;font-size:14px;line-height:1.55}
.gn-sync-status{display:flex;align-items:center;gap:9px;min-height:44px;font-weight:700;font-size:15px}
.gn-sync-titik{width:12px;height:12px;border-radius:50%;background:#a8a29e;flex:none;
 box-shadow:0 0 0 3px rgba(255,247,232,.12)}
.gn-sync-titik.ok{background:#4ade80}
.gn-sync-titik.antre{background:#f59e0b}
.gn-sync-titik.konflik{background:#f87171}
.gn-sync-titik.jalan{background:#fbbf24;animation:gn-sync-denyut 1s ease-in-out infinite}
@keyframes gn-sync-denyut{50%{transform:scale(1.45);opacity:.55}}
.gn-sync-aksi{display:flex;flex-direction:column;gap:10px;margin-top:10px}
.gn-sync-aksi .gn-tombol{width:100%}
.gn-sync-form{display:grid;grid-template-rows:0fr;transition:grid-template-rows .32s cubic-bezier(.22,1,.36,1)}
.gn-sync-form.buka{grid-template-rows:1fr}
.gn-sync-form>div{overflow:hidden;min-height:0}
.gn-sync label{display:block;font-size:13px;font-weight:700;color:#fcd9a0;margin:10px 0 6px}
.gn-sync input[type="text"]{width:100%;min-height:52px;border-radius:12px;padding:10px 12px;
 font:inherit;font-size:16px;background:rgba(20,6,4,.65);color:#fff7e8;
 border:1.5px solid rgba(255,214,150,.45);box-sizing:border-box}
.gn-sync input[type="text"]:focus-visible{outline:3px solid #f59e0b;outline-offset:2px}
.gn-sync-kode{border:1.5px dashed rgba(250,204,21,.65);border-radius:14px;padding:14px;
 background:rgba(113,63,18,.35);text-align:center;margin:10px 0}
.gn-sync-kode strong{display:block;font-family:ui-monospace,Menlo,Consolas,monospace;
 font-size:clamp(15px,4.6vw,19px);letter-spacing:.06em;word-break:break-all;color:#fef3c7}
.gn-sync-kode small{display:block;margin-top:6px;color:#fde68a;font-size:12.5px;line-height:1.45}
.gn-sync-hitung{font-variant-numeric:tabular-nums;font-weight:800;color:#fde68a}
.gn-sync-pilih{display:grid;gap:10px;margin-top:10px}
@container (min-width:520px){.gn-sync-pilih{grid-template-columns:1fr 1fr}}
.gn-sync-kartu-pilih{border:1.5px solid rgba(255,214,150,.45);border-radius:14px;
 padding:12px;background:rgba(20,6,4,.55);display:flex;flex-direction:column;gap:8px}
.gn-sync-kartu-pilih h4{margin:0;font-size:14px;color:#fcd9a0}
.gn-sync-kartu-pilih p{margin:0;font-size:13.5px;flex:1}
.gn-sync-kartu-pilih .gn-tombol{width:100%}
.gn-sync .gn-catatan{min-height:20px}
.gn-sync a{color:#fcd34d;font-weight:700}
.gn-sync .tautan-baris{display:flex;justify-content:space-between;gap:10px;margin-top:12px;
 font-size:13.5px;flex-wrap:wrap}
`;

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K, kelas?: string, teks?: string,
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (kelas) e.className = kelas;
  if (teks) e.textContent = teks;
  return e;
}
function tombol(teks: string, onKlik: () => void, primer = false): HTMLButtonElement {
  const b = el('button', primer ? 'gn-tombol gn-primer' : 'gn-tombol', teks);
  b.type = 'button';
  b.addEventListener('click', onKlik);
  return b;
}
export function formatWaktu(ms: number): string {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  }).format(new Date(ms));
}

export interface OpsiPanelSync<T> {
  klien: KlienSync<T>;
  namaGame: string;
  /** Ringkasan progres lokal untuk kartu konflik. */
  ringkasanLokal: () => Promise<string>;
  /** Salin kode cadangan lokal (jalan keluar sebelum menimpa). */
  salinCadanganLokal: () => Promise<string>;
  /** Dipanggil sesudah keadaan masuk/sync berubah. */
  onBerubah?: (hasil: HasilSync) => void;
}

export interface PanelSync {
  elemen: HTMLElement;
  /** Tampilkan hasil rekonsiliasi/dorong dari luar panel. */
  tampilkanHasil(hasil: HasilSync): void;
  segarkan(): Promise<void>;
}

export function pasangPanelSync<T>(opsi: OpsiPanelSync<T>): PanelSync {
  if (!document.getElementById('gn-sync-css')) {
    const style = el('style');
    style.id = 'gn-sync-css';
    style.textContent = CSS_SYNC;
    document.head.append(style);
  }
  const { klien } = opsi;
  const akar = el('section', 'gn-sync');
  akar.setAttribute('aria-label', `Sinkronisasi progres ${opsi.namaGame}`);
  akar.append(el('h3', undefined, 'Sinkronisasi progres'));
  const barisStatus = el('div', 'gn-sync-status');
  const titik = el('span', 'gn-sync-titik');
  titik.setAttribute('aria-hidden', 'true');
  const teksStatus = el('span', undefined, 'Progres di perangkat ini');
  barisStatus.append(titik, teksStatus);
  const isi = el('div');
  const catatan = el('p', 'gn-catatan', '');
  catatan.setAttribute('aria-live', 'polite');
  akar.append(barisStatus, isi, catatan);

  let masuk = petunjukMasuk(localStorage);
  let sitekey: string | null = null;
  let hitungTimer: ReturnType<typeof setInterval> | null = null;

  function setStatus(teks: string, jenis: '' | 'ok' | 'antre' | 'konflik' | 'jalan'): void {
    teksStatus.textContent = teks;
    titik.className = `gn-sync-titik ${jenis}`;
  }
  function berhentiHitung(): void {
    if (hitungTimer) { clearInterval(hitungTimer); hitungTimer = null; }
  }
  async function ambilSitekey(): Promise<string | null> {
    if (sitekey) return sitekey;
    const sesi = await cekSesi();
    sitekey = sesi.turnstileSiteKey;
    return sitekey;
  }

  /** Form ber-Turnstile yang mengembang; submit ter-gate token
   * (nonaktif sampai verifikasi sukses, nonaktif lagi saat
   * kedaluwarsa/error/reset) dan status berdampingan widget —
   * pesan form tidak jauh dari tombol (defect cek live 15 Des). */
  function formTurnstile(
    aksi: 'create' | 'pair' | 'redeem',
    bangun: (
      token: () => string | null, reset: () => void,
      gerbang: (b: HTMLButtonElement) => void,
      status: (pesan: string) => void,
    ) => HTMLElement[],
  ): HTMLElement {
    const bungkus = el('div', 'gn-sync-form');
    const dalam = el('div');
    bungkus.append(dalam);
    let token: string | null = null;
    let resetWidget: (() => void) | null = null;
    const tergerbang: HTMLButtonElement[] = [];
    const statusEl = el('p', 'gn-catatan',
      'Selesaikan verifikasi anti-bot untuk mengaktifkan tombol.');
    statusEl.setAttribute('aria-live', 'polite');
    statusEl.setAttribute('role', 'status');
    const wadahWidget = el('div');
    wadahWidget.style.margin = '10px 0';
    dalam.append(
      ...bangun(
        () => token,
        () => resetWidget?.(),
        (b) => { b.disabled = !token; tergerbang.push(b); },
        (pesan) => { statusEl.textContent = pesan; },
      ),
      wadahWidget, statusEl,
    );
    requestAnimationFrame(() => bungkus.classList.add('buka'));
    void (async () => {
      try {
        const kunci = await ambilSitekey();
        if (!kunci) {
          statusEl.textContent = 'Sinkronisasi belum aktif di server ini — progresmu tetap aman di perangkat ini.';
          return;
        }
        resetWidget = await pasangWidgetTurnstile(
          wadahWidget, kunci, aksi, (t) => {
            token = t;
            for (const b of tergerbang) b.disabled = !t;
            statusEl.textContent = t
              ? 'Verifikasi selesai — tombol aktif.'
              : 'Selesaikan verifikasi anti-bot untuk mengaktifkan tombol.';
          });
      } catch (e) {
        statusEl.textContent = e instanceof Error ? e.message : 'Verifikasi gagal dimuat.';
      }
    })();
    return bungkus;
  }

  function tampilKode(kode: string, keterangan: string): HTMLElement {
    const kartu = el('div', 'gn-sync-kode');
    kartu.append(el('strong', undefined, kode), el('small', undefined, keterangan));
    return kartu;
  }

  async function sesudahMasuk(pesan: string): Promise<void> {
    masuk = true;
    setPetunjukMasuk(localStorage, true);
    setStatus('Menyinkronkan…', 'jalan');
    const hasil = await klien.rekonsiliasi({ manual: true, adaPetunjuk: true });
    catatan.textContent = pesan;
    tampilkanHasil(hasil);
    opsi.onBerubah?.(hasil);
  }

  function tampilBelumMasuk(): void {
    berhentiHitung();
    setStatus('Progres di perangkat ini', '');
    isi.replaceChildren();
    isi.append(el('p', undefined,
      'Opsional: buat kode sinkronisasi anonim (tanpa email/nama) agar progres '
      + 'mengikuti kamu pindah browser/perangkat. Tanpa itu pun game utuh dan offline.'));
    const aksi = el('div', 'gn-sync-aksi');
    const tombolBuat = tombol('Buat kode sinkronisasi', () => {
      tombolBuat.disabled = true;
      const form = formTurnstile('create', (token, reset, gerbang, status) => {
        const buat = tombol('Buat akun anonim', async () => {
          const t = token();
          if (!t) { status('Selesaikan verifikasi anti-bot dulu.'); return; }
          buat.disabled = true;
          try {
            const hasil = await buatAkun(t);
            isi.replaceChildren(
              el('p', undefined, 'Akun anonim dibuat. Ini kode sinkronisasimu:'),
              tampilKode(hasil.syncCode,
                'Hanya ditampilkan SEKALI. Simpan di tempat aman — kode hilang berarti '
                + 'save tersinkron tidak bisa dipulihkan (progres di perangkat ini tetap ada).'),
            );
            const aksiKode = el('div', 'gn-sync-aksi');
            aksiKode.append(
              tombol('Salin kode', async () => {
                try {
                  await navigator.clipboard.writeText(hasil.syncCode);
                  catatan.textContent = 'Kode tersalin. Tempel di catatan amanmu.';
                } catch { catatan.textContent = 'Salin manual kode di atas.'; }
              }, true),
              tombol('Sudah kusimpan, lanjut', () => void sesudahMasuk(
                'Selamat datang. Progres perangkat ini disinkronkan ke akunmu.')),
            );
            isi.append(aksiKode);
          } catch (e) {
            reset();
            status(e instanceof Error ? e.message : 'Gagal membuat akun.');
          }
        }, true);
        gerbang(buat);
        return [buat];
      });
      isi.append(form);
    }, true);
    const tombolMasuk = tombol('Punya kode? Masuk', () => {
      tombolMasuk.disabled = true;
      const inputKode = el('input');
      inputKode.type = 'text';
      inputKode.autocomplete = 'off';
      inputKode.placeholder = 'XXXX-XXXX-XXXX-… atau kode pairing';
      inputKode.setAttribute('aria-label', 'Kode sinkronisasi atau kode pairing');
      const label = el('label', undefined, 'Kode sinkronisasi / pairing');
      const form = formTurnstile('redeem', (token, reset, gerbang, status) => {
        const masuk = tombol('Masuk', async () => {
          const t = token();
          if (!t) { status('Selesaikan verifikasi anti-bot dulu.'); return; }
          masuk.disabled = true;
          const kode = inputKode.value.trim();
          const bersih = kode.replace(/[-\s]/g, '');
          try {
            if (bersih.length <= 10) await masukPair(kode, t);
            else await masukKode(kode, t);
            await sesudahMasuk('Berhasil masuk. Progres tersinkron ditarik ke perangkat ini.');
          } catch (e) {
            reset();
            status(e instanceof Error ? e.message : 'Kode tidak dikenali.');
          }
        }, true);
        gerbang(masuk);
        return [label, inputKode, masuk];
      });
      isi.append(form);
      inputKode.focus();
    });
    aksi.append(tombolBuat, tombolMasuk);
    isi.append(aksi);
  }

  function tampilMasuk(): void {
    setStatus('Tersinkron ke akunmu', 'ok');
    isi.replaceChildren();
    isi.append(el('p', undefined,
      'Progres tersimpan di perangkat ini dan tersinkron ke akun anonimmu. '
      + 'Main tetap jalan offline; perubahan terkirim saat online lagi.'));
    const aksi = el('div', 'gn-sync-aksi');
    aksi.append(
      tombol('Sinkronkan sekarang', async () => {
        setStatus('Menyinkronkan…', 'jalan');
        const hasil = await klien.dorong({ manual: true, adaPetunjuk: true });
        tampilkanHasil(hasil);
        opsi.onBerubah?.(hasil);
      }, true),
      tombol('Hubungkan perangkat lain', () => {
        const form = formTurnstile('pair', (token, reset, gerbang, status) => {
          const buatPairBtn = tombol('Buat kode pairing', async () => {
            const t = token();
            if (!t) { status('Selesaikan verifikasi anti-bot dulu.'); return; }
            buatPairBtn.disabled = true;
            try {
              const hasil = await buatPair(t);
              form.replaceChildren();
              const kartu = tampilKode(hasil.pairCode, '');
              const hitung = el('span', 'gn-sync-hitung', '');
              kartu.querySelector('small')?.append(
                document.createTextNode('Berlaku '), hitung,
                document.createTextNode(' lagi, sekali pakai.'));
              form.append(kartu);
              berhentiHitung();
              const perbarui = () => {
                const sisa = Math.max(0, hasil.expiresAt - Date.now());
                const m = Math.floor(sisa / 60000);
                const d = Math.floor((sisa % 60000) / 1000);
                hitung.textContent = `${m}:${String(d).padStart(2, '0')}`;
                if (sisa <= 0) {
                  berhentiHitung();
                  catatan.textContent = 'Kode pairing kedaluwarsa — buat yang baru bila perlu.';
                }
              };
              perbarui();
              hitungTimer = setInterval(perbarui, 1000);
            } catch (e) {
              reset();
              status(e instanceof Error ? e.message : 'Gagal membuat kode pairing.');
            }
          }, true);
          gerbang(buatPairBtn);
          return [
            el('p', undefined,
              'Buat kode pairing sekali pakai (10 menit), lalu masukkan lewat '
              + '"Punya kode? Masuk" di browser/perangkat lain.'),
            buatPairBtn,
          ];
        });
        isi.append(form);
      }),
      tombol('Keluar di perangkat ini', async () => {
        try { await keluarAkun(); } catch { /* sesi lokal tetap dibersihkan */ }
        masuk = false;
        setPetunjukMasuk(localStorage, false);
        await klien.lupakan();
        catatan.textContent = 'Keluar. Progres di perangkat ini tidak dihapus.';
        tampilBelumMasuk();
      }),
    );
    isi.append(aksi);
    const tautan = el('div', 'tautan-baris');
    const keAkun = el('a', undefined, 'Kelola akun, ekspor & hapus data');
    keAkun.href = '/akun/';
    keAkun.setAttribute('data-astro-reload', '');
    tautan.append(keAkun);
    isi.append(tautan);
  }

  async function tampilKonflik(cloud: MetaSaveCloud): Promise<void> {
    berhentiHitung();
    setStatus('Dua progres berbeda — pilih satu', 'konflik');
    catatan.textContent = '';
    isi.replaceChildren();
    isi.append(el('p', undefined,
      'Progres di perangkat ini dan yang tersinkron sama-sama berubah. '
      + 'Tidak ada yang ditimpa sebelum kamu memilih.'));
    const pilih = el('div', 'gn-sync-pilih');
    const kartuLokal = el('div', 'gn-sync-kartu-pilih');
    kartuLokal.append(el('h4', undefined, 'Perangkat ini'));
    const ringkasan = el('p', undefined, 'Memuat ringkasan…');
    kartuLokal.append(ringkasan, tombol('Pakai progres ini', async () => {
      setStatus('Menyinkronkan…', 'jalan');
      const hasil = await klien.selesaikanKonflik('lokal');
      tampilkanHasil(hasil);
      opsi.onBerubah?.(hasil);
    }, true));
    const kartuCloud = el('div', 'gn-sync-kartu-pilih');
    kartuCloud.append(
      el('h4', undefined, 'Tersinkron'),
      el('p', undefined,
        `Terakhir diubah ${formatWaktu(cloud.clientSavedAtMs)} dari perangkat lain `
        + `(versi server ${cloud.serverVersion}).`),
      tombol('Pakai yang tersinkron', async () => {
        setStatus('Menyinkronkan…', 'jalan');
        const hasil = await klien.selesaikanKonflik('cloud');
        tampilkanHasil(hasil);
        opsi.onBerubah?.(hasil);
      }),
    );
    pilih.append(kartuLokal, kartuCloud);
    isi.append(pilih);
    const aksi = el('div', 'gn-sync-aksi');
    aksi.append(tombol('Salin kode cadangan lokal dulu', async () => {
      try {
        await navigator.clipboard.writeText(await opsi.salinCadanganLokal());
        catatan.textContent = 'Kode cadangan progres lokal tersalin — bisa diimpor kapan pun.';
      } catch { catatan.textContent = 'Gagal menyalin kode cadangan.'; }
    }));
    isi.append(aksi);
    ringkasan.textContent = await opsi.ringkasanLokal();
  }

  function tampilkanHasil(hasil: HasilSync): void {
    switch (hasil.jenis) {
      case 'belum-masuk':
        masuk = false;
        setPetunjukMasuk(localStorage, false);
        tampilBelumMasuk();
        break;
      case 'konflik':
        masuk = true;
        void tampilKonflik(hasil.cloud);
        break;
      case 'antre-offline':
        masuk = true;
        tampilMasuk();
        setStatus('Offline — perubahan antre terkirim', 'antre');
        catatan.textContent = 'Belum terkirim. Progres aman di perangkat ini dan akan disinkronkan saat online.';
        break;
      case 'anggaran-habis':
        tampilMasuk();
        catatan.textContent = 'Sinkronisasi otomatis sesi ini sudah cukup; tombol manual tetap bisa.';
        break;
      case 'galat':
        tampilMasuk();
        setStatus('Sinkronisasi bermasalah', 'konflik');
        catatan.textContent = hasil.pesan;
        break;
      default:
        masuk = true;
        tampilMasuk();
        if (hasil.jenis === 'diterapkan-dari-cloud') {
          catatan.textContent = 'Progres tersinkron diterapkan ke perangkat ini.';
        } else if (hasil.jenis === 'terkirim') {
          catatan.textContent = `Tersinkron barusan (${formatWaktu(Date.now())}).`;
        }
    }
  }

  async function segarkan(): Promise<void> {
    if (klien.konflik) { await tampilKonflik(klien.konflik); return; }
    if (masuk) tampilMasuk(); else tampilBelumMasuk();
  }

  void segarkan();
  return { elemen: akar, tampilkanHasil, segarkan };
}

export { GalatApi };
