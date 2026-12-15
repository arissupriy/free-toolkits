// Controller Warung Tycoon di atas shell GAM-1 + sync GAM-3:
// panggung etalase kaca hidup (spanduk + langit jam game, antrean
// pelanggan berbalon pesanan, nampan lauk beruap, piring rakitan,
// dapur bertungku), HUD real-time, laporan hari nota berstempel.
// Simulasi murni warung-rules 10 Hz lewat LoopTetap shell; render
// DOM membaca state. Kata kerja inti: MELAYANI — ketuk lauk masuk
// piring, ketuk Sajikan, koin terbang ke kas. Meta harga/upgrade/
// rekrut/lokasi/target, sambutan offline terbuka, dan kartu skor
// (sub-sprint 3) di atas warung-meta murni; musik ditunda (SFX saja).

import { BusAudio } from './audio.ts';
import { LoopTetap, StatistikFrame } from './loop.ts';
import {
  eksporKode, imporKode, mintaPersist, idPerangkat, buatEnvelope,
  tulisPenandaDarurat, bacaPenandaDarurat,
} from './save.ts';
import { bukaStoreSave } from './save-store.ts';
import {
  suntikCssShell, pastikanViewportCover, TumpukanLayar, TokoState,
  buatHud, buatPanel, buatPanelHasil, tombolShell, gerakAwal, catatRiwayatGame,
} from './shell.ts';
import type { KebijakanGerak } from './juice.ts';
import {
  MENU_BY_ID, SEGMEN, EVENT_WARUNG, STOK_AWAL, DETIK_PER_HARI,
  buatHari, langkahHari, tutupHari, mulaiMasak, sajikan,
  saranMasakPagi, layaniPesananBesar, salinStateHari, formatRupiah,
  gelombangPada, tahapDari, targetBerikutnya, gajiHarian, UPGRADE, KARYAWAN,
  efekDari, ambilPinjamanKeluarga, modeSeadanya, TARGET_WARUNG,
  type MetaWarung, type StateHari, type LaporanHari, type Pelanggan,
  type JalurUpgrade, type PeranKaryawan,
} from './warung-rules.ts';
import {
  aturHarga, daftarHarga, infoUpgrade, beliUpgradeMeta, infoKaryawan,
  rekrutMeta, daftarTahap, pindahTahapMeta, beliCabangMeta, daftarTarget,
  sambutanOffline, ringkasanKartu,
} from './warung-meta.ts';
import {
  ID_GAME_WARUNG, VERSI_SAVE_WARUNG, dataWarungBaru, dataDariMeta,
  metaDariData, normalisasiDataWarung, buatPengelolaWarung,
  bersihkanNama, dataUntukSync, gabungNamaLokal, type DataWarung,
} from './warung-save.ts';
import { svgMakanan, svgPelanggan, svgCincinSabar, svgLangit, type MoodPelanggan } from './warung-art.ts';
import { RESEP_WARUNG } from './warung-audio.ts';
import { pasangLayarMasuk } from './masuk.ts';
import { KlienSync, petunjukMasuk } from './sync.ts';
import { pasangPanelSync, type PanelSync } from './sync-ui.ts';

/** Jam game dari detik hari: 0 = 06.00, 240 = 21.00. */
export function formatJamGame(detik: number): string {
  const menit = 360 + Math.min(DETIK_PER_HARI, Math.max(0, detik)) * 3.75;
  const jam = Math.floor(menit / 60);
  const sisa = Math.floor(menit % 60);
  return `${String(jam).padStart(2, '0')}.${String(sisa).padStart(2, '0')}`;
}

export function labelGelombang(detik: number): string {
  switch (gelombangPada(detik)) {
    case 'sarapan': return 'Sarapan';
    case 'siang': return 'Makan siang';
    case 'malam': return 'Makan malam';
    default: return 'Jam sepi';
  }
}

/**
 * Saran prep subuh disesuaikan stok awal hari pertama (pola
 * kebijakan kalibrasi tes GAM-4): stok gratis tidak dimasak ulang.
 */
export function saranPagi(meta: MetaWarung, menuHariIni: string[]): Record<string, number> {
  const saran = saranMasakPagi(meta, menuHariIni);
  if (meta.hariKe === 1 && meta.totalOmzet === 0) {
    // Kurangi stok awal proporsional porsi (bukan floor batch):
    // nasi stok 20/30 batch tetap mengurangi prep, waste hari
    // pertama turun (review laporan sub-sprint 4: 73 porsi basi).
    for (const id of Object.keys(saran)) {
      saran[id] = Math.max(0, saran[id] - (STOK_AWAL[id] || 0) / MENU_BY_ID[id].batch);
      if (saran[id] < 0.5) delete saran[id];
    }
  }
  return saran;
}

const CSS_WARUNG = `
.wt{--krem:#fff7e8;--kunyit:#f59e0b;--bata:#991b1b;--daun:#166534;--kayu:#451a03}
.wt-tata{display:grid;gap:14px;grid-template-columns:minmax(0,1fr)}
.wt-utama{display:flex;flex-direction:column;gap:10px;min-width:0}
.wt-spanduk{position:relative;border-radius:16px;overflow:hidden;min-height:64px;
 border:1px solid rgba(255,214,150,.4);box-shadow:0 10px 26px rgba(0,0,0,.35)}
.wt-langit{position:absolute;inset:0;transition:background 1.2s linear}
.wt-langit svg{position:absolute;inset:auto 0 0 0;width:100%;height:100%}
.wt-tenda{position:absolute;top:0;left:0;right:0;height:16px;
 background:repeating-linear-gradient(90deg,#b91c1c 0 26px,#fff7e8 26px 52px);
 box-shadow:0 3px 8px rgba(0,0,0,.35)}
.wt-tenda::after{content:"";position:absolute;left:0;right:0;bottom:-7px;height:8px;
 background:radial-gradient(circle at 13px -2px,transparent 9px,#b91c1c 10px);background-size:52px 8px;opacity:.9}
.wt-papan{position:relative;margin:22px auto 10px;width:fit-content;max-width:92%;
 background:linear-gradient(180deg,#fef3c7,#fde68a);color:#451a03;border:3px solid #92400e;
 border-radius:12px;padding:5px 22px 7px;text-align:center;box-shadow:0 6px 16px rgba(0,0,0,.4)}
.wt-papan strong{display:block;font-size:clamp(19px,4.6vw,27px);letter-spacing:.02em;line-height:1.1;
 text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wt-papan small{font-size:12px;font-weight:750;color:#92400e;letter-spacing:.06em;text-transform:uppercase}
.wt-badge-baru{position:absolute;top:20px;right:10px;transform:rotate(7deg);z-index:2;
 background:#dc2626;color:#fff;font-weight:850;font-size:12px;padding:5px 10px;border-radius:999px;
 box-shadow:0 4px 12px rgba(0,0,0,.4);letter-spacing:.04em}
.wt-hud{display:grid;grid-template-columns:1.15fr 1.7fr .72fr .85fr .95fr;gap:7px}
.wt-hud .gn-chip{min-width:0;padding:5px 9px;border-radius:12px}
.wt-hud .gn-chip strong{font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wt-hud .gn-chip small{font-size:10px}
.wt-hud .gn-chip.kas-berdenyut{animation:wt-denyut .45s ease}
@keyframes wt-denyut{35%{transform:scale(1.07);border-color:#facc15}}
.wt-target{margin:0;font-size:13.5px;color:#fde68a;font-weight:700;text-align:center;min-height:18px}
.wt-grid{display:flex;flex-direction:column;gap:10px}
@media(min-width:1024px){.wt-grid{display:grid;grid-template-columns:178px minmax(0,1fr) 218px;align-items:start}}
.wt-grid>*{min-width:0}
.wt-judul-seksi{margin:0 0 7px;font-size:12px;letter-spacing:.09em;text-transform:uppercase;color:#fcd9a0;font-weight:850}
.wt-antrean{display:flex;gap:8px;overflow-x:auto;padding:2px 2px 8px;scrollbar-width:thin;min-height:104px}
@media(min-width:1024px){.wt-antrean{flex-direction:column;overflow:visible;max-height:560px;overflow-y:auto}}
.wt-pelanggan{position:relative;flex:0 0 118px;display:flex;flex-direction:column;align-items:center;gap:2px;
 padding:7px 6px 8px;border-radius:16px;cursor:pointer;font:inherit;color:var(--krem);
 background:linear-gradient(180deg,rgba(69,26,3,.72),rgba(20,6,4,.78));
 border:2px solid rgba(255,214,150,.32);touch-action:manipulation;text-align:center}
@media(min-width:1024px){.wt-pelanggan{flex:none;flex-direction:row;text-align:left;padding:8px 10px}}
.wt-pelanggan.depan{border-color:#facc15;box-shadow:0 0 0 2px rgba(250,204,21,.35),0 10px 22px rgba(0,0,0,.35)}
.wt-pelanggan.target{border-color:#4ade80;box-shadow:0 0 0 2px rgba(74,222,128,.4)}
.wt-pelanggan.masuk{animation:wt-masuk .45s cubic-bezier(.22,1.4,.36,1)}
@keyframes wt-masuk{from{transform:translateX(46px);opacity:0}}
.wt-potret{width:52px;height:57px;flex:none}
.wt-potret svg{width:100%;height:100%}
.wt-pelanggan .nama{font-size:12px;font-weight:800;line-height:1.15}
.wt-bungkus{font-size:10.5px;font-weight:800;background:#92400e;color:#fef3c7;
 border-radius:999px;padding:2px 8px;letter-spacing:.03em}
.wt-pesanan{display:flex;gap:3px;justify-content:center;flex-wrap:wrap;margin-top:2px}
.wt-pesanan .item{position:relative;width:34px;height:26px;border-radius:8px;
 background:rgba(255,247,232,.14);border:1.5px solid rgba(255,214,150,.4);overflow:hidden}
.wt-pesanan .item svg{width:100%;height:100%}
.wt-pesanan .item.di-piring{border-color:#4ade80;background:rgba(22,101,52,.55)}
.wt-pesanan .item.di-piring::after{content:"✓";position:absolute;right:1px;top:-3px;
 color:#4ade80;font-weight:900;font-size:14px;text-shadow:0 1px 3px #000}
.wt-pesanan .item.habis{opacity:.45;filter:grayscale(.8)}
.wt-sabar{position:absolute;top:5px;right:5px;width:36px;height:36px}
.wt-sabar svg{width:100%;height:100%}
.wt-sabar b{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;
 font-size:11.5px;font-variant-numeric:tabular-nums;color:#fff7e8}
.wt-antrean-kosong{flex:1;display:flex;align-items:center;justify-content:center;gap:10px;
 border:1.5px dashed rgba(255,214,150,.35);border-radius:16px;color:#f3d9b8;
 font-size:14px;padding:14px;text-align:center;min-height:96px}
.wt-etalase{position:relative;border-radius:18px;padding:12px 10px 10px;
 background:linear-gradient(180deg,#78350f,#451a03 70%,#2a1002);
 border:3px solid #92400e;box-shadow:inset 0 2px 0 rgba(255,214,150,.5),0 16px 34px rgba(0,0,0,.45)}
.wt-etalase::before{content:"";position:absolute;inset:0;border-radius:15px;pointer-events:none;z-index:3;
 background:linear-gradient(112deg,transparent 32%,rgba(224,242,254,.20) 44%,rgba(224,242,254,.05) 52%,transparent 64%)}
.wt-nampan-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;position:relative;z-index:1}
@media(min-width:640px){.wt-nampan-grid{grid-template-columns:repeat(4,1fr)}}
.wt-nampan{position:relative;display:flex;flex-direction:column;border-radius:14px;overflow:hidden;
 background:linear-gradient(180deg,#fffbeb,#fef3c7);border:2px solid #d6d3d1;color:#451a03;
 box-shadow:0 5px 12px rgba(0,0,0,.35)}
.wt-nampan.perlu{border-color:#facc15;animation:wt-perlu 1.1s ease-in-out infinite}
@keyframes wt-perlu{50%{box-shadow:0 0 0 4px rgba(250,204,21,.45),0 5px 12px rgba(0,0,0,.35)}}
.wt-nampan.di-piring{border-color:#16a34a;box-shadow:0 0 0 3px rgba(74,222,128,.55)}
.wt-nampan.menolak{animation:wt-goyang .32s ease}
@keyframes wt-goyang{25%{transform:translateX(-4px)}60%{transform:translateX(4px)}}
.wt-nampan-utama{position:relative;display:flex;flex-direction:column;align-items:center;gap:0;
 min-height:78px;padding:5px 4px 2px;background:none;border:0;cursor:pointer;font:inherit;color:inherit;
 touch-action:manipulation;width:100%}
.wt-nampan-utama svg{width:min(74px,100%);height:auto;aspect-ratio:96/72;pointer-events:none}
.wt-nampan-utama .nama{font-size:12px;font-weight:850;line-height:1.12;text-align:center}
.wt-nampan-utama .harga{font-size:11px;font-weight:700;color:#92400e;font-variant-numeric:tabular-nums}
.wt-stok{position:absolute;top:5px;left:5px;z-index:2;background:#166534;color:#f0fdf4;
 font-weight:900;font-size:12.5px;min-width:26px;height:26px;border-radius:999px;
 display:flex;align-items:center;justify-content:center;padding:0 6px;box-shadow:0 2px 6px rgba(0,0,0,.35);
 font-variant-numeric:tabular-nums}
.wt-stok.rendah{background:#d97706}.wt-stok.habis{background:#b91c1c}
.wt-habis-label{position:absolute;inset:auto 0 34px 0;z-index:2;text-align:center;pointer-events:none}
.wt-habis-label span{display:inline-block;transform:rotate(-7deg);background:#b91c1c;color:#fff;
 font-weight:900;letter-spacing:.14em;font-size:13px;padding:3px 14px;border-radius:6px;
 box-shadow:0 4px 10px rgba(0,0,0,.45)}
.wt-uap{position:absolute;top:2px;left:50%;width:9px;height:22px;border-radius:50%;z-index:2;pointer-events:none;
 background:radial-gradient(ellipse,rgba(255,255,255,.85),transparent 70%);filter:blur(2.5px);
 animation:wt-uap 2.4s ease-in-out infinite}
.wt-uap:nth-child(2){margin-left:-17px;animation-delay:.7s}.wt-uap:nth-child(3){margin-left:12px;animation-delay:1.3s}
@keyframes wt-uap{0%{transform:translateY(7px) scaleX(1);opacity:0}35%{opacity:.85}100%{transform:translateY(-11px) scaleX(1.7);opacity:0}}
.wt-masak-btn{min-height:44px;border:0;border-top:1.5px solid #e7e5e4;cursor:pointer;font:inherit;
 font-weight:850;font-size:13.5px;color:#7c2d12;background:linear-gradient(180deg,#ffedd5,#fed7aa);
 touch-action:manipulation;width:100%}
.wt-masak-btn:active{background:#fdba74}
.wt-masak-btn:disabled{opacity:.45;cursor:default}
.wt-masak-btn.menyala{background:linear-gradient(180deg,#facc15,#f59e0b);color:#451a03;
 animation:wt-perlu 1s ease-in-out infinite}
.wt-piring{display:flex;align-items:center;gap:10px;margin-top:10px;padding:7px 12px;border-radius:16px;
 background:rgba(20,6,4,.62);border:1px solid rgba(255,214,150,.35);min-height:58px}
.wt-piring-visual{position:relative;width:94px;height:46px;flex:none}
.wt-piring-visual .dasar{position:absolute;inset:auto 0 0 0;height:34px;border-radius:50%;
 background:radial-gradient(ellipse at 50% 38%,#ffffff,#e7e5e4 62%,#a8a29e);
 box-shadow:0 6px 12px rgba(0,0,0,.45)}
.wt-piring-visual .isi{position:absolute;inset:0;display:flex;align-items:flex-end;justify-content:center}
.wt-piring-visual .isi svg{width:43px;height:32px;margin:0 -8px;filter:drop-shadow(0 3px 3px rgba(0,0,0,.35))}
.wt-piring-teks{flex:1;min-width:0;font-size:13.5px;line-height:1.4;color:#fde68a;font-weight:650}
.wt-piring-teks b{color:#fff7e8}
.wt-dapur{border-radius:16px;padding:11px 12px;background:rgba(20,6,4,.55);
 border:1px solid rgba(255,214,150,.32)}
.wt-tungku-grid{display:flex;gap:9px;flex-wrap:wrap}
.wt-tungku{position:relative;width:74px;text-align:center}
.wt-kompor{position:relative;height:52px;border-radius:12px;background:linear-gradient(180deg,#44403c,#1c1917);
 border:1.5px solid #78716c;overflow:hidden}
.wt-api{position:absolute;left:50%;bottom:8px;width:34px;height:30px;transform:translateX(-50%);
 background:radial-gradient(ellipse at 50% 88%,#fef08a 0 22%,#f59e0b 46%,#dc2626 72%,transparent 76%);
 border-radius:50% 50% 46% 46%;opacity:0;transform-origin:50% 100%}
.wt-tungku.nyala .wt-api{opacity:1;animation:wt-api .38s ease-in-out infinite alternate}
@keyframes wt-api{from{transform:translateX(-50%) scaleY(.86) scaleX(1.04)}to{transform:translateX(-50%) scaleY(1.12) scaleX(.94)}}
.wt-kompor::after{content:"";position:absolute;left:50%;bottom:9px;width:38px;height:15px;
 transform:translateX(-50%);border-radius:50%;border:3px solid #57534e;
 box-shadow:inset 0 0 0 3px #292524,inset 0 0 0 6px #44403c}
.wt-wajan{position:absolute;left:50%;top:7px;width:52px;height:17px;transform:translateX(-50%);
 border-radius:0 0 26px 26px;background:linear-gradient(180deg,#57534e,#292524);
 border-top:3px solid #a8a29e}
.wt-wajan svg{width:44px;height:33px;margin:-19px auto 0;display:block}
.wt-tungku .label{font-size:11px;font-weight:750;color:#fde68a;margin-top:4px;line-height:1.2;min-height:26px}
.wt-batch-bar{height:8px;border-radius:999px;background:rgba(255,247,232,.18);overflow:hidden;margin-top:3px}
.wt-batch-bar i{display:block;height:100%;background:linear-gradient(90deg,#f59e0b,#facc15);border-radius:999px;transition:width .12s linear}
.wt-dapur .catatan{font-size:12.5px;color:#f3d9b8;line-height:1.45;margin:8px 0 0}
.wt-chip-toggle{min-height:44px;padding:8px 14px;border-radius:999px;cursor:pointer;font:inherit;
 font-weight:800;font-size:13.5px;color:var(--krem);background:rgba(20,6,4,.55);
 border:1.5px solid rgba(255,214,150,.5);touch-action:manipulation}
.wt-chip-toggle[aria-pressed="true"]{background:linear-gradient(135deg,#f59e0b,#b45309);color:#2a1002;border-color:transparent}
.wt-pagi{border-radius:16px;padding:12px 14px;background:linear-gradient(160deg,rgba(113,63,18,.75),rgba(20,6,4,.72));
 border:1px solid rgba(250,204,21,.45)}
.wt-pagi h3{margin:0 0 5px;font-size:16px;color:#fef3c7}
.wt-pagi p{margin:0 0 8px;font-size:14px;line-height:1.55;color:#fde68a}
.wt-pagi .baris{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.wt-aksi{display:flex;gap:9px;align-items:stretch}
.wt-aksi .gn-primer{flex:1;min-height:58px;font-size:18px}
.wt-aksi .gn-tombol{min-height:52px}
.wt-sajikan-siap{animation:wt-siap 1s ease-in-out infinite}
@keyframes wt-siap{50%{transform:scale(1.035);box-shadow:0 10px 30px rgba(245,158,11,.75)}}
.wt-petunjuk{margin:0;text-align:center;font-size:14px;color:#f3d9b8;min-height:20px;font-weight:650}
.wt-samping{display:grid;gap:12px;grid-template-columns:minmax(0,1fr);min-width:0}
@media(min-width:1024px){.wt-samping{grid-template-columns:1fr 1.25fr 1fr;align-items:start}
.wt-samping>.gn-catatan{grid-column:1/-1}}
.wt-kartu{border:1px solid rgba(255,214,150,.35);background:rgba(20,6,4,.5);
 border-radius:16px;padding:14px 16px;color:var(--krem)}
.wt-kartu h3{margin:0 0 8px;font-size:15px;color:#fcd9a0;letter-spacing:.04em;text-transform:uppercase}
.wt-kartu p{margin:0 0 9px;color:#f3d9b8;font-size:14px;line-height:1.55}
.wt-kartu .gn-tombol{width:100%;margin-top:8px}
.wt-bintang{font-size:21px;letter-spacing:3px;color:#facc15}
.wt-bintang .mati{color:rgba(255,247,232,.28)}
.wt-koin{position:absolute;z-index:9;pointer-events:none;font-weight:900;color:#fde047;
 text-shadow:0 2px 6px rgba(0,0,0,.65);font-size:17px;white-space:nowrap}
.wt-nota{width:min(460px,100%);max-height:100%;overflow:auto;border-radius:8px;padding:22px 22px 18px;
 background:linear-gradient(180deg,#fffdf5,#fef9e7);color:#292524;position:relative;
 box-shadow:0 24px 60px rgba(0,0,0,.6);font-variant-numeric:tabular-nums}
.wt-nota::before,.wt-nota::after{content:"";position:absolute;left:0;right:0;height:9px;
 background:radial-gradient(circle at 8px -3px,transparent 7px,#fffdf5 8px);background-size:16px 9px}
.wt-nota::before{top:-8px;transform:rotate(180deg)}.wt-nota::after{bottom:-8px}
.wt-nota h2{margin:0;text-align:center;font-size:23px;color:#451a03}
.wt-nota .sub{text-align:center;color:#78716c;font-size:13px;margin:2px 0 12px;font-weight:700}
.wt-nota table{width:100%;border-collapse:collapse;font-size:15px}
.wt-nota td{padding:4.5px 0}.wt-nota td:last-child{text-align:right;font-weight:750}
.wt-nota tr.garis td{border-top:1.5px dashed #d6d3d1}
.wt-nota tr.total td{font-size:19px;font-weight:900;color:#166534;border-top:2.5px solid #451a03;padding-top:8px}
.wt-nota tr.total.rugi td{color:#b91c1c}
.wt-stempel{position:absolute;top:44px;right:14px;transform:rotate(-13deg);
 border:3.5px solid #16a34a;color:#16a34a;border-radius:9px;padding:3px 13px;
 font-weight:950;font-size:21px;letter-spacing:.1em;opacity:.88;
 animation:wt-stempel .38s cubic-bezier(.2,2.2,.4,1)}
.wt-stempel.sepi{border-color:#d97706;color:#d97706}
.wt-stempel.rugi{border-color:#b91c1c;color:#b91c1c}
@keyframes wt-stempel{from{transform:rotate(-13deg) scale(2.4);opacity:0}}
.wt-nota .gn-aksi{margin-top:16px}
.wt-nota .gn-tombol{background:#451a03;border-color:#92400e}
.wt-nota .gn-primer{background:linear-gradient(135deg,#f59e0b,#b45309);color:#2a1002}
.wt-lencana-baru{display:inline-block;background:#dcfce7;color:#166534;font-weight:800;
 border-radius:999px;padding:3px 11px;font-size:12.5px;margin:2px 3px 2px 0}
.wt-bantuan-langkah{display:grid;gap:10px;text-align:left;margin:12px 0}
.wt-bantuan-langkah .langkah{display:flex;gap:12px;align-items:center}
.wt-bantuan-langkah .ikon{width:64px;height:52px;flex:none}
.wt-bantuan-langkah .ikon svg{width:100%;height:100%}
.wt-bantuan-langkah p{margin:0;font-size:14px}
@media(max-width:640px){
 .wt{padding:10px}
 .wt-utama{gap:7px}
 .wt-spanduk{min-height:44px}.wt-tenda{height:12px}
 .wt-papan{margin:12px auto 4px;padding:2px 16px 3px}
 .wt-papan strong{font-size:16px;line-height:1.1}.wt-papan small{display:none}
 .wt-badge-baru{top:14px;font-size:10.5px;padding:4px 8px}
 .wt-hud{gap:5px}.wt-hud .gn-chip{min-height:38px;padding:2px 6px;border-radius:10px}
 .wt-hud .gn-chip strong{font-size:12.5px;line-height:1.05}.wt-hud .gn-chip small{font-size:9px;line-height:1.1}
 .wt-target{font-size:12px;min-height:15px}
 .wt-grid{gap:7px}
 .wt-antrean-wrap{order:1}.wt-etalase-wrap{order:2}.wt-dapur{order:3}
 .wt-judul-seksi{display:none}
 .wt-antrean{min-height:0;padding:1px 1px 4px}
 .wt-antrean-kosong{min-height:48px;padding:8px;font-size:13px}
 .wt-pelanggan{flex-basis:152px;padding:5px 7px;display:grid;
  grid-template-columns:36px minmax(0,1fr);align-items:center;text-align:left;column-gap:6px}
 .wt-pesanan{justify-content:flex-start}
 .wt-potret{width:36px;height:40px}
 .wt-pelanggan .nama{font-size:11px;white-space:nowrap}
 .wt-bungkus{font-size:9.5px;padding:1px 6px;margin-left:4px}
 .wt-pesanan .item{width:22px;height:17px}
 .wt-sabar{width:30px;height:30px}.wt-sabar b{font-size:10.5px}
 .wt-etalase{padding:8px}
 .wt-nampan-grid{gap:6px}
 .wt-nampan-utama{display:grid;grid-template-columns:28px minmax(0,1fr);
  align-items:center;text-align:left;min-height:46px;padding:3px 5px;column-gap:4px}
 .wt-nampan-gambar{grid-row:1/3;line-height:0}
 .wt-nampan-utama svg{width:28px}
 .wt-nampan-utama .nama{font-size:10.5px;line-height:1.05;text-align:left;white-space:nowrap}
 .wt-nampan-utama .harga{font-size:9.5px;white-space:nowrap}
 .wt-stok{min-width:23px;height:23px;font-size:11.5px;top:4px;left:4px}
 .wt-habis-label{inset:auto 0 40px 0}.wt-habis-label span{font-size:11px;padding:2px 10px}
 .wt-masak-btn{min-height:44px;font-size:13px;white-space:nowrap}
 .wt-piring{min-height:46px;margin-top:6px;padding:4px 10px;gap:8px}
 .wt-piring-visual{width:58px;height:35px}
 .wt-piring-teks{font-size:12.5px;line-height:1.3}
 .wt-dapur{display:flex;align-items:center;gap:10px;padding:7px 10px}
 .wt-dapur .catatan{display:none}
 .wt-tungku-grid{flex:1}
 .wt-tungku{display:flex;align-items:center;gap:7px;width:auto;text-align:left}
 .wt-kompor{width:56px;height:38px;flex:none}
 .wt-tungku .label{min-height:0;margin-top:0;max-width:54px;font-size:10.5px}
 .wt-batch-bar{width:38px}
 .wt-chip-toggle{min-height:44px;padding:7px 9px;font-size:11.5px;white-space:nowrap;flex:none}
 .wt-aksi{gap:7px}
 .wt-aksi .gn-primer{min-height:56px;font-size:16px;padding:10px 12px}
 .wt-aksi .wt-ikon{flex:0 0 48px;width:48px;min-height:52px;padding:0;font-size:0}
 .wt-ikon::after{font-size:19px;font-weight:900}
 .wt-ikon-jeda::after{content:"❚❚";font-size:15px}
 .wt-ikon-bantuan::after{content:"?"}
 .wt-ikon-atur::after{content:"⚙"}
 .wt-aksi .wt-ikon-bantuan,.wt-aksi .wt-ikon-atur{position:absolute;top:14px;z-index:6;
  background:rgba(20,6,4,.72);border-radius:50%}
 .wt-aksi .wt-ikon-bantuan{left:14px}
 .wt-aksi .wt-ikon-atur{right:14px}
 .wt-badge-baru{top:60px}
 .wt-petunjuk{font-size:13px;min-height:17px}
 .wt-pagi{padding:10px 12px}.wt-pagi p{font-size:13px;margin-bottom:6px}
}
@media(prefers-reduced-motion:reduce){
 .wt *,.wt *::before,.wt *::after{animation:none!important;transition:none!important}
}
.wt.kurangi-gerak *,.wt.kurangi-gerak *::before,.wt.kurangi-gerak *::after{
 animation:none!important;transition:none!important}
.wt-meta-panel{width:min(700px,100%);text-align:left}
.wt-meta-panel h2{font-size:25px}
.wt-meta-kas{display:inline-flex;gap:8px;align-items:center;background:rgba(20,6,4,.6);
 border:1px solid rgba(250,204,21,.5);border-radius:999px;padding:7px 16px;font-weight:900;
 color:#fde047;font-variant-numeric:tabular-nums;margin:2px 0 12px}
.wt-meta-tab{display:flex;gap:7px;flex-wrap:wrap;margin-bottom:12px}
.wt-meta-tab button{flex:1 1 auto;min-height:48px;padding:9px 10px;border-radius:13px;cursor:pointer;
 font:inherit;font-weight:850;font-size:14.5px;color:var(--krem);background:rgba(20,6,4,.55);
 border:1.5px solid rgba(255,214,150,.45);touch-action:manipulation}
.wt-meta-tab button[aria-pressed="true"]{background:linear-gradient(135deg,#f59e0b,#b45309);
 color:#2a1002;border-color:transparent}
.wt-meta-status{min-height:22px;font-weight:750;color:#fde68a;margin:0 0 10px}
.wt-meta-daftar{display:grid;gap:10px}
.wt-meta-baris{border:1px solid rgba(255,214,150,.32);background:rgba(20,6,4,.5);
 border-radius:16px;padding:12px 14px}
.wt-meta-baris.kini{border-color:#facc15;box-shadow:0 0 0 2px rgba(250,204,21,.3)}
.wt-meta-baris.selesai{opacity:.78}
.wt-meta-baris h3{margin:0;font-size:16.5px;color:#fff7e8;display:flex;gap:9px;align-items:center;flex-wrap:wrap}
.wt-meta-baris p{margin:5px 0 0;font-size:13.5px;line-height:1.5;color:#f3d9b8}
.wt-meta-baris .kecil{font-size:12.5px;color:#e8c9a0}
.wt-lencana{display:inline-block;background:#92400e;color:#fef3c7;font-weight:850;font-size:11.5px;
 border-radius:999px;padding:2px 10px;letter-spacing:.03em}
.wt-lencana.hijau{background:#166534;color:#f0fdf4}
.wt-pip{letter-spacing:3px;color:#facc15;font-size:15px}
.wt-pip .mati{color:rgba(255,247,232,.3)}
.wt-meta-aksi{display:flex;gap:9px;align-items:center;margin-top:10px;flex-wrap:wrap}
.wt-beli{min-height:52px;flex:1 1 200px}
.wt-beli:disabled{opacity:.5;cursor:default}
.wt-bar{height:10px;border-radius:999px;background:rgba(255,247,232,.16);overflow:hidden;margin-top:8px}
.wt-bar i{display:block;height:100%;border-radius:999px;
 background:linear-gradient(90deg,#d97706,#facc15);transition:width .35s ease}
.wt-harga-atas{display:grid;grid-template-columns:46px minmax(0,1fr) auto;gap:10px;align-items:center}
.wt-harga-ikon{width:46px;height:36px}.wt-harga-ikon svg{width:100%;height:100%}
.wt-stepper{display:flex;align-items:center;gap:6px}
.wt-stepper button{width:46px;height:46px;border-radius:13px;cursor:pointer;font:inherit;
 font-size:21px;font-weight:900;color:#2a1002;background:linear-gradient(135deg,#fbbf24,#d97706);
 border:0;touch-action:manipulation}
.wt-stepper output{min-width:78px;text-align:center;font-weight:900;font-size:16.5px;
 color:#fde047;font-variant-numeric:tabular-nums}
.wt-meta-baris input[type="range"]{width:100%;min-height:44px;accent-color:#f59e0b;margin:2px 0 0}
.wt-sambutan table{width:100%;border-collapse:collapse;font-size:15px;margin:10px 0;
 font-variant-numeric:tabular-nums}
.wt-sambutan td{padding:5px 0;color:#f3d9b8}
.wt-sambutan td:last-child{text-align:right;font-weight:800;color:#fff7e8}
.wt-sambutan tr.total td{border-top:2px solid rgba(250,204,21,.6);font-size:19px;color:#fde047;padding-top:9px}
.wt-kelola-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}
.wt-kelola-grid .gn-tombol{width:100%;margin-top:0;min-height:48px}
@media(max-width:640px){
 .wt-dapur{gap:7px}
 .wt-tungku-grid{flex:1 1 auto;flex-wrap:nowrap;gap:6px;min-width:0}
 .wt-tungku{flex:1 1 0;min-width:0;gap:5px}
 .wt-kompor{width:42px;height:34px}
 .wt-tungku .label{max-width:none;min-width:0;font-size:9.5px;line-height:1.15;white-space:normal}
 .wt-tungku:not(.nyala) .label{display:none}
 .wt-batch-bar{width:100%}
 .wt-chip-toggle{flex:none;padding:7px 8px}
 .wt-nampan-utama{grid-template-columns:24px minmax(0,1fr);column-gap:3px}
 .wt-nampan-utama svg{width:24px}
 .wt-nampan-utama .nama{font-size:10px}
 .wt-nampan-utama .harga{font-size:8.5px;letter-spacing:-.02em}
 .wt-nampan-utama .nama,.wt-nampan-utama .harga{min-width:0;overflow:hidden;text-overflow:ellipsis}
 .wt-meta-panel{padding:18px 14px}
 .wt-meta-tab button{font-size:13px;padding:8px 5px;min-height:46px}
 .wt-harga-atas{grid-template-columns:38px minmax(0,1fr)}
 .wt-stepper{grid-column:1/-1;justify-content:space-between}
 .wt-stepper output{flex:1}
}
`;

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K, kelas?: string, teks?: string,
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (kelas) e.className = kelas;
  if (teks) e.textContent = teks;
  return e;
}

type FaseWarung = 'pagi' | 'buka' | 'jeda' | 'laporan';

/** Nama singkat nampan etalase (aria-label tetap nama penuh). */
const NAMA_SINGKAT: Record<string, string> = {
  'nasi-putih': 'Nasi', 'telur-balado': 'Telur', 'orek-tempe': 'Tempe',
  'sayur-lodeh': 'Lodeh', 'es-teh-manis': 'Es Teh', kerupuk: 'Kerupuk',
  'sambal-lalapan': 'Sambal', 'pisang-goreng': 'Pisang', 'kopi-tubruk': 'Kopi',
  'ayam-goreng': 'Ayam Goreng', 'ikan-kembung': 'Kembung', 'rendang-sapi': 'Rendang',
  perkedel: 'Perkedel', 'tahu-isi': 'Tahu Isi', 'gorengan-campur': 'Gorengan',
  capcay: 'Capcay', 'terong-balado': 'Terong', 'mi-goreng': 'Mi Goreng',
  'bihun-goreng': 'Bihun', 'lele-goreng': 'Lele', 'pindang-ikan': 'Pindang',
  'usus-ayam': 'Usus', 'jengkol-balado': 'Jengkol', 'kikil-sapi': 'Kikil',
  'ayam-bakar': 'Ayam Bakar', 'soto-ayam': 'Soto', 'nasi-kuning': 'Nasi Kuning',
  'es-jeruk': 'Es Jeruk', 'jus-alpukat': 'Jus Alpukat', 'rawon-sapi': 'Rawon',
};
const namaSingkat = (id: string) => NAMA_SINGKAT[id] ?? MENU_BY_ID[id]?.nama ?? id;

const LANGIT: [number, string, string][] = [
  // fraksi hari, atas, bawah
  [0, '#7c2d12', '#f59e0b'], [0.18, '#0369a1', '#7dd3fc'],
  [0.45, '#0284c7', '#bae6fd'], [0.72, '#9a3412', '#fb923c'],
  [0.88, '#1e1b4b', '#7c2d12'], [1, '#0f0a2e', '#451a03'],
];
function warnaLangit(fraksi: number): string {
  let a = LANGIT[0]; let b = LANGIT[LANGIT.length - 1];
  for (let i = 0; i < LANGIT.length - 1; i++) {
    if (fraksi >= LANGIT[i][0] && fraksi <= LANGIT[i + 1][0]) { a = LANGIT[i]; b = LANGIT[i + 1]; break; }
  }
  const t = b[0] === a[0] ? 0 : (fraksi - a[0]) / (b[0] - a[0]);
  const campur = (x: string, y: string) => {
    const px = [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16));
    const py = [1, 3, 5].map((i) => parseInt(y.slice(i, i + 2), 16));
    return `rgb(${px.map((v, i) => Math.round(v + (py[i] - v) * t)).join(',')})`;
  };
  return `linear-gradient(180deg, ${campur(a[1], b[1])}, ${campur(a[2], b[2])})`;
}

export function pasangWarungTycoon(root: HTMLElement): void {
  suntikCssShell();
  pastikanViewportCover();
  if (!document.getElementById('gn-warung-css')) {
    const style = el('style');
    style.id = 'gn-warung-css';
    style.textContent = CSS_WARUNG;
    document.head.append(style);
  }

  const audio = new BusAudio(localStorage);
  let gerak: KebijakanGerak = gerakAwal();
  const loop = new LoopTetap({ langkahMs: 100, maksLangkah: 5 });
  const statistik = new StatistikFrame(300);

  const seedBaru = () => {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return buf[0];
  };
  let data: DataWarung = dataWarungBaru(seedBaru());
  let meta: MetaWarung = metaDariData(data);
  let pengelola: ReturnType<typeof buatPengelolaWarung> | null = null;
  let klienSync: KlienSync<DataWarung> | null = null;
  let panelSync: PanelSync | null = null;
  let fase: FaseWarung = 'pagi';
  let ikutSaran = true;
  let pilihanEvent: string | undefined;
  /** Pilihan menu etalase pemain pagi ini (null = bawaan bobot). */
  let pilihanMenu: string[] | null = null;
  let hari: StateHari = buatHari(meta, {
    menuHariIni: menuPagi(meta), masakPagi: saranPagi(meta, menuPagi(meta)),
  });
  let targetId: number | null = null;
  const piring = new Set<string>();
  let setengahBatch = false;
  let belTerakhirMs = 0;
  let tandaAntrean = '';
  let tandaEtalase = '';
  let tandaDapur = '';
  let tandaPagi = '';
  let tandaSamping = '';
  let menitLangit = -1;

  function slotEtalase(m: MetaWarung): number {
    return efekDari(m.tahap, m.upgrade, m.karyawan, m.bintangResep).slotEtalase;
  }
  function menuPagi(m: MetaWarung): string[] {
    // Pilihan pemain pagi ini bila sah; selain itu lauk/sayur
    // terbuka berbobot tertinggi sebanyak slot etalase.
    const terbuka = m.menuTerbuka
      .filter((id) => ['lauk', 'sayur'].includes(MENU_BY_ID[id]?.kategori));
    if (pilihanMenu) {
      const sah = pilihanMenu.filter((id) => terbuka.includes(id));
      if (sah.length >= 2) return sah.slice(0, slotEtalase(m));
    }
    return [...terbuka]
      .sort((a, b) => MENU_BY_ID[b].bobot - MENU_BY_ID[a].bobot)
      .slice(0, slotEtalase(m));
  }

  // --- DOM panggung ---
  const panggung = el('section', 'gn-panggung wt');
  panggung.setAttribute('aria-label', 'Panggung permainan Warung Tycoon');
  const isi = el('div', 'gn-isi wt-tata');
  const utama = el('div', 'wt-utama');
  const samping = el('aside', 'wt-samping');

  const spanduk = el('div', 'wt-spanduk');
  const langit = el('div', 'wt-langit');
  const tenda = el('div', 'wt-tenda');
  const papan = el('div', 'wt-papan');
  const papanNama = el('strong', undefined, data.namaWarung);
  const papanSub = el('small', undefined, '');
  papan.append(papanNama, papanSub);
  const badgeBaru = el('span', 'wt-badge-baru', 'BARU BUKA!');
  spanduk.append(langit, tenda, papan, badgeBaru);

  const toko = new TokoState({
    kas: meta.kas, jam: '06.00', hari: '1', antrean: '0', reputasi: '★ 3,0',
  });
  const hud = buatHud(toko, [
    { kunci: 'kas', label: 'Kas', format: (v) => formatRupiah(Number(v)) },
    { kunci: 'jam', label: 'Jam' },
    { kunci: 'hari', label: 'Hari ke' },
    { kunci: 'antrean', label: 'Antrean' },
    { kunci: 'reputasi', label: 'Reputasi' },
  ]);
  hud.classList.add('wt-hud');
  const targetLine = el('p', 'wt-target', '');

  const grid = el('div', 'wt-grid');
  const dapurBox = el('section', 'wt-dapur');
  dapurBox.setAttribute('aria-label', 'Dapur dan kompor');
  const etalaseWrap = el('section', 'wt-etalase-wrap');
  etalaseWrap.setAttribute('aria-label', 'Etalase kaca');
  const antreanWrap = el('section', 'wt-antrean-wrap');
  antreanWrap.setAttribute('aria-label', 'Antrean pelanggan');

  const judulAntrean = el('h3', 'wt-judul-seksi', 'Antrean pelanggan');
  const antreanEl = el('div', 'wt-antrean');
  antreanWrap.append(judulAntrean, antreanEl);

  const judulEtalase = el('h3', 'wt-judul-seksi', 'Etalase kaca — ketuk lauk masuk piring');
  const etalase = el('div', 'wt-etalase');
  const nampanGrid = el('div', 'wt-nampan-grid');
  etalase.append(nampanGrid);
  const piringEl = el('div', 'wt-piring');
  const piringVisual = el('div', 'wt-piring-visual');
  const piringIsi = el('div', 'wt-piring-visual isi');
  piringIsi.className = 'isi';
  piringVisual.append(el('div', 'dasar'), piringIsi);
  const piringTeks = el('div', 'wt-piring-teks', '');
  piringEl.append(piringVisual, piringTeks);
  etalaseWrap.append(judulEtalase, etalase, piringEl);

  const judulDapur = el('h3', 'wt-judul-seksi', 'Dapur');
  const tungkuGrid = el('div', 'wt-tungku-grid');
  const dapurCatatan = el('p', 'catatan', '');
  const chipSetengah = el('button', 'wt-chip-toggle', 'Masak ½ batch');
  chipSetengah.type = 'button';
  chipSetengah.setAttribute('aria-pressed', 'false');
  chipSetengah.addEventListener('click', () => {
    setengahBatch = !setengahBatch;
    chipSetengah.setAttribute('aria-pressed', String(setengahBatch));
    audio.mainkan('klik');
  });
  dapurBox.append(judulDapur, tungkuGrid, dapurCatatan, chipSetengah);
  grid.append(dapurBox, etalaseWrap, antreanWrap);

  const pagiBox = el('section', 'wt-pagi');
  const aksi = el('div', 'wt-aksi');
  const tombolUtama = tombolShell('Buka Warung', () => aksiUtama(), true);
  tombolUtama.dataset.warungUtama = '';
  const tombolJeda = tombolShell('❚❚ Jeda', () => jedaPermainan());
  tombolJeda.classList.add('wt-ikon', 'wt-ikon-jeda');
  tombolJeda.setAttribute('aria-label', 'Jeda');
  const tombolBantuan = tombolShell('Cara main', () => bukaBantuan());
  tombolBantuan.classList.add('wt-ikon', 'wt-ikon-bantuan');
  tombolBantuan.setAttribute('aria-label', 'Cara main');
  const tombolPengaturan = tombolShell('Pengaturan', () => bukaPengaturan());
  tombolPengaturan.classList.add('wt-ikon', 'wt-ikon-atur');
  tombolPengaturan.setAttribute('aria-label', 'Pengaturan');
  aksi.append(tombolUtama, tombolJeda, tombolBantuan, tombolPengaturan);
  const petunjuk = el('p', 'wt-petunjuk', '');
  petunjuk.setAttribute('aria-live', 'polite');

  utama.append(spanduk, hud, targetLine, grid, pagiBox, aksi, petunjuk);

  const kartuTarget = el('div', 'wt-kartu');
  const wadahSync = el('div');
  const kartuKode = el('div', 'wt-kartu');
  kartuKode.append(el('h3', undefined, 'Kode cadangan'));
  kartuKode.append(el('p', undefined,
    'Pindahkan progres tanpa akun: salin kode cadangan, atau impor kode dari perangkat lain.'));
  const tombolKode = tombolShell('Kode cadangan', () => void bukaKodeCadangan());
  kartuKode.append(tombolKode);
  const catatan = el('p', 'gn-catatan',
    'Progres tersimpan di perangkat ini. Sinkronisasi berkode anonim opsional — tanpa login pun warung utuh dan offline.');
  catatan.setAttribute('aria-live', 'polite');
  samping.append(kartuTarget, wadahSync, kartuKode, catatan);
  isi.append(utama, samping);
  panggung.append(isi);
  root.replaceChildren(panggung);

  const layar = new TumpukanLayar(panggung);

  // --- Splash etalase + fullscreen portrait (shell masuk) ---
  let selesaikanSiap!: () => void;
  const janjiSiap = new Promise<void>((r) => { selesaikanSiap = r; });
  const seniSplash = el('div');
  seniSplash.setAttribute('aria-hidden', 'true');
  seniSplash.innerHTML = `<svg viewBox="0 0 520 250" width="100%" role="img" aria-label="Etalase kaca warung makan">
<defs><linearGradient id="gn-warung-langit" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#451a03"/><stop offset="1" stop-color="#7f1d1d"/></linearGradient></defs>
<rect width="520" height="250" rx="24" fill="url(#gn-warung-langit)"/>
<circle cx="452" cy="44" r="24" fill="#fde68a" opacity=".9"/>
<g><path d="M40 34 h440 l26 52 q-28 18-55 0 q-28 18-55 0 q-28 18-55 0 q-28 18-55 0 q-28 18-55 0 q-28 18-55 0 q-28 18-55 0 q-28 18-55 0 q-14 9-28 4 Z" fill="#dc2626"/>
<path d="M96 34 h56 l10 56 q-18 10-38 2 ZM208 34 h56 l8 58 q-18 8-36 0 ZM320 34 h56 l6 58 q-18 8-34 0 ZM424 34 h56 l14 50 q-16 12-34 6 Z" fill="#fff7e8" opacity=".92"/></g>
<rect x="86" y="104" width="348" height="104" rx="12" fill="rgba(186,230,253,.28)" stroke="#fcd9a0" stroke-width="4"/>
<line x1="86" y1="156" x2="434" y2="156" stroke="#fcd9a0" stroke-width="3" opacity=".7"/>
<g>
<ellipse cx="150" cy="140" rx="42" ry="13" fill="#78350f"/><circle cx="132" cy="132" r="13" fill="#b45309"/><circle cx="156" cy="130" r="13" fill="#92400e"/><circle cx="172" cy="136" r="11" fill="#d97706"/>
<ellipse cx="262" cy="140" rx="42" ry="13" fill="#365314"/><circle cx="244" cy="132" r="12" fill="#65a30d"/><circle cx="268" cy="130" r="12" fill="#84cc16"/><circle cx="286" cy="136" r="10" fill="#4d7c0f"/>
<ellipse cx="372" cy="140" rx="42" ry="13" fill="#7f1d1d"/><circle cx="354" cy="132" r="12" fill="#ef4444"/><circle cx="378" cy="130" r="12" fill="#dc2626"/><circle cx="394" cy="136" r="10" fill="#f87171"/>
<ellipse cx="150" cy="192" rx="42" ry="13" fill="#713f12"/><circle cx="138" cy="184" r="12" fill="#facc15"/><circle cx="164" cy="184" r="12" fill="#eab308"/>
<ellipse cx="262" cy="192" rx="42" ry="13" fill="#581c87"/><circle cx="250" cy="184" r="12" fill="#a855f7"/><circle cx="276" cy="184" r="12" fill="#9333ea"/>
<ellipse cx="372" cy="192" rx="42" ry="13" fill="#164e63"/><circle cx="360" cy="184" r="12" fill="#22d3ee"/><circle cx="386" cy="184" r="12" fill="#0891b2"/>
</g>
<g stroke="#fff7e8" stroke-width="4" fill="none" stroke-linecap="round" opacity=".75">
<path d="M140 118 q6-10 0-20M262 118 q6-10 0-20M372 118 q6-10 0-20"/></g>
<rect x="60" y="208" width="400" height="16" rx="8" fill="#451a03"/>
</svg>`;
  const infoSplash = el('div');
  infoSplash.style.cssText = 'display:flex;flex-direction:column;gap:10px;align-items:stretch;width:100%';
  const progresSplash = el('p', 'gn-catatan', '');
  progresSplash.style.textAlign = 'center';
  const tombolSuaraSplash = tombolShell('', () => {
    audio.bukaDariGesture();
    audio.ubahSetting({ bisu: !audio.setting.bisu });
    segarkanSuaraSplash();
  });
  function segarkanSuaraSplash(): void {
    tombolSuaraSplash.textContent = audio.setting.bisu ? '🔇 Suara mati' : '🔊 Suara hidup';
    tombolSuaraSplash.setAttribute('aria-pressed', String(!audio.setting.bisu));
  }
  function segarkanSplash(): void {
    progresSplash.textContent = `${data.namaWarung} · ${tahapDari(meta.tahap).nama}`
      + ` · hari ke-${meta.hariKe} · kas ${formatRupiah(meta.kas)}`
      + (petunjukMasuk(localStorage) ? ' · tersinkron ke akunmu' : ' · tersimpan di perangkat ini');
    segarkanSuaraSplash();
  }
  infoSplash.append(progresSplash, tombolSuaraSplash);
  segarkanSplash();
  pasangLayarMasuk({
    panggung,
    orientasi: 'portrait',
    judul: 'Warung Tycoon',
    subjudul: 'Di balik etalase kaca: masak, layani antrean jam makan, atur harga, buka cabang.',
    seni: seniSplash,
    info: infoSplash,
    labelMasuk: '▶ Masuk Warung',
    siap: janjiSiap,
    onMasuk: () => { audio.bukaDariGesture(); },
    onKeluarPenuh: () => { if (fase === 'buka') jedaPermainan(); },
  });

  const kurangiGerak = () => gerak.kurangiGerak
    || matchMedia('(prefers-reduced-motion: reduce)').matches;

  function bunyi(nama: string): void {
    const resep = RESEP_WARUNG[nama];
    if (resep) audio.mainkanResep(resep);
  }
  function beriPetunjuk(teks: string): void { petunjuk.textContent = teks; }

  // --- Save ---
  async function simpanSekarang(): Promise<void> {
    data = dataDariMeta(meta, data.namaWarung, data.pengaturan);
    if (!pengelola) return;
    try {
      await pengelola.simpan(data);
      if (klienSync && petunjukMasuk(localStorage)) void klienSync.tandaiKotor();
    } catch { /* cap/kuota: permainan tetap jalan */ }
  }
  function dorongSync(): void {
    if (!klienSync || !petunjukMasuk(localStorage)) return;
    void klienSync.dorong({ adaPetunjuk: true })
      .then((hasil) => panelSync?.tampilkanHasil(hasil));
  }
  window.addEventListener('online', () => dorongSync());
  window.addEventListener('pagehide', () => {
    tulisPenandaDarurat(localStorage, ID_GAME_WARUNG, Date.now());
    void simpanSekarang();
  });

  // --- Pagi / hari baru ---
  function siapkanPagi(): void {
    fase = 'pagi';
    targetId = null;
    piring.clear();
    const menu = menuPagi(meta);
    hari = buatHari(meta, {
      menuHariIni: menu,
      masakPagi: ikutSaran ? saranPagi(meta, menu) : {},
      sabarMode: data.pengaturan.sabar,
      pilihanEvent,
    });
    tandaAntrean = ''; tandaEtalase = ''; tandaDapur = '';
    tandaPagi = ''; tandaSamping = ''; menitLangit = -1;
    segarkanSemua();
  }

  function segarkanPagi(): void {
    pagiBox.hidden = fase !== 'pagi';
    if (fase !== 'pagi') return;
    // Guard tanda: kotak pagi tidak dibangun ulang tiap tick.
    const tanda = [meta.hariKe, meta.kas, hari.event?.id, pilihanEvent,
      hari.menuHariIni.join('+'), ikutSaran, data.pengaturan.kecepatan,
      meta.pinjamanTersedia, meta.pinjamanSisa, hari.biayaBahan].join('|');
    if (tanda === tandaPagi) return;
    tandaPagi = tanda;
    pagiBox.replaceChildren();
    const menu = hari.menuHariIni.map((id) => MENU_BY_ID[id].nama).join(', ');
    pagiBox.append(el('h3', undefined, `Pagi hari ke-${meta.hariKe} — ${tahapDari(meta.tahap).nama}`));
    if (meta.hariKe === 1 && meta.totalOmzet === 0) {
      pagiBox.append(el('p', undefined,
        'Hari pertama: etalase sudah terisi stok awal + prep subuh. Tekan Buka Warung, '
        + 'pelanggan pertama datang dalam hitungan detik — ketuk lauk sesuai balon pesanan, '
        + 'lalu tekan Sajikan. Jam makan siang (11.00) paling ramai.'));
    }
    if (hari.event) {
      const ev = EVENT_WARUNG[hari.event.id];
      pagiBox.append(el('p', undefined, `Kabar pasar: ${ev.nama}. ${ev.kabar}`));
      if (ev.pilihan) {
        const baris = el('div', 'baris');
        for (const p of ev.pilihan) {
          const chip = el('button', 'wt-chip-toggle', p.label);
          chip.type = 'button';
          chip.setAttribute('aria-pressed', String((pilihanEvent ?? hari.pilihanEvent) === p.id));
          chip.addEventListener('click', () => { pilihanEvent = p.id; siapkanPagi(); });
          baris.append(chip);
        }
        pagiBox.append(baris);
      }
    }
    if (hari.menuLangka) {
      pagiBox.append(el('p', undefined,
        `Bahan ${MENU_BY_ID[hari.menuLangka].nama} langka hari ini — menu itu tidak bisa dimasak.`));
    }
    pagiBox.append(el('p', undefined,
      `Menu etalase hari ini: ${menu}. Prep subuh sesuai saran memotong biaya bahan `
      + `${formatRupiah(hari.biayaBahan)} dari kas saat warung dibuka. `
      + `Pilih menu etalase (maks ${slotEtalase(meta)} slot; sedikit menu = sisa basi lebih sedikit):`));
    // Pilihan menu pagi (spec §2.3): ketuk untuk tukar isi etalase.
    const barisMenu = el('div', 'baris');
    for (const id of meta.menuTerbuka
      .filter((x) => ['lauk', 'sayur'].includes(MENU_BY_ID[x].kategori))) {
      const aktif = hari.menuHariIni.includes(id);
      const chip = el('button', 'wt-chip-toggle',
        `${aktif ? '✓ ' : ''}${MENU_BY_ID[id].nama}`);
      chip.type = 'button';
      chip.dataset.menuPagi = id;
      chip.setAttribute('aria-pressed', String(aktif));
      chip.addEventListener('click', () => {
        const kini = [...hari.menuHariIni];
        if (aktif) {
          if (kini.length <= 2) {
            beriPetunjuk('Etalase butuh minimal 2 menu lauk/sayur.');
            return;
          }
          pilihanMenu = kini.filter((x) => x !== id);
        } else if (kini.length >= slotEtalase(meta)) {
          beriPetunjuk(`Etalase penuh (${slotEtalase(meta)} slot) — matikan menu lain dulu, atau upgrade etalase.`);
          return;
        } else {
          pilihanMenu = [...kini, id];
        }
        audio.mainkan('klik');
        siapkanPagi();
      });
      barisMenu.append(chip);
    }
    pagiBox.append(barisMenu);
    const baris = el('div', 'baris');
    baris.style.marginTop = '8px';
    const chipSaran = el('button', 'wt-chip-toggle',
      ikutSaran ? '✓ Prep subuh sesuai saran' : 'Tanpa prep subuh (masak sendiri)');
    chipSaran.type = 'button';
    chipSaran.setAttribute('aria-pressed', String(ikutSaran));
    chipSaran.addEventListener('click', () => { ikutSaran = !ikutSaran; siapkanPagi(); });
    baris.append(chipSaran);
    if (meta.hariKe >= 3) {
      // Kecepatan ×2 dibuka progresi (spec §2.1): tampilkan di
      // pagi, bukan terkubur di pengaturan.
      const chipCepat = el('button', 'wt-chip-toggle',
        data.pengaturan.kecepatan === 2 ? '✓ Kecepatan ×2' : 'Kecepatan ×2 (terbuka!)');
      chipCepat.type = 'button';
      chipCepat.dataset.kecepatan = '';
      chipCepat.setAttribute('aria-pressed', String(data.pengaturan.kecepatan === 2));
      chipCepat.addEventListener('click', () => {
        data.pengaturan.kecepatan = data.pengaturan.kecepatan === 2 ? 1 : 2;
        audio.mainkan('klik');
        beriPetunjuk(data.pengaturan.kecepatan === 2
          ? 'Kecepatan ×2 aktif mulai hari ini — hari game berjalan dua kali lebih cepat.'
          : 'Kecepatan kembali ×1.');
        void simpanSekarang();
        tandaPagi = '';
        segarkanPagi();
      });
      baris.append(chipCepat);
    }
    if (modeSeadanya(meta)) {
      baris.append(el('span', undefined,
        'Mode Masak Seadanya: kas di bawah biaya batch termurah — hanya menu termurah, '
        + 'sewa ditunda tanpa bunga. Warung tidak bisa bangkrut permanen.'));
    } else if (meta.kas < 150_000) {
      baris.append(el('span', undefined, 'Kas menipis — hati-hati belanja bahan.'));
    }
    if (meta.pinjamanTersedia && meta.pinjamanSisa <= 0) {
      const pinjam = tombolShell('Ambil pinjaman keluarga Rp300 rb (tanpa bunga)', () => {
        if (ambilPinjamanKeluarga(meta)) {
          bunyi('upgrade');
          beriPetunjuk('Pinjaman keluarga Rp300 rb masuk kas; dicicil otomatis 10% laba harian.');
          void simpanSekarang();
          siapkanPagi();
        }
      });
      pinjam.dataset.pinjaman = '';
      baris.append(pinjam);
    } else if (meta.pinjamanSisa > 0) {
      baris.append(el('span', undefined,
        `Sisa pinjaman keluarga ${formatRupiah(meta.pinjamanSisa)} (cicilan 10% laba harian).`));
    }
    pagiBox.append(baris);
    const barisMeta = el('div', 'baris');
    barisMeta.style.marginTop = '8px';
    for (const t of TAB_META) {
      const b = tombolShell(t.label, () => bukaMeta(t.id));
      b.dataset.metaBuka = t.id;
      barisMeta.append(b);
    }
    const kartuBtn = tombolShell('Kartu Skor', () => bukaKartuSkor());
    kartuBtn.dataset.kartuBuka = '';
    barisMeta.append(kartuBtn);
    pagiBox.append(barisMeta);
  }

  function bukaWarung(): void {
    audio.bukaDariGesture();
    if (hari.status === 'libur') { selesaikanHari(); return; }
    fase = 'buka';
    loop.skalaWaktu = data.pengaturan.kecepatan === 2 && meta.hariKe >= 3 ? 2 : 1;
    loop.lanjut();
    loop.resetJam();
    bunyi('buka');
    beriPetunjuk('Warung dibuka! Pelanggan pertama segera datang — ketuk lauk sesuai pesanan, lalu Sajikan.');
    void mintaPersist(navigator.storage);
    segarkanSemua();
  }

  // --- Render ---
  function targetPelanggan(): Pelanggan | null {
    return hari.antrean.find((p) => p.id === targetId) ?? hari.antrean[0] ?? null;
  }

  function segarkanHud(): void {
    toko.set('kas', fase === 'pagi' ? meta.kas : hari.kas);
    toko.set('jam', formatJamGame(hari.detik));
    toko.set('hari', String(meta.hariKe));
    toko.set('antrean', String(hari.antrean.length));
    const rep = Math.min(5, Math.max(1, meta.reputasi + hari.reputasiDelta));
    toko.set('reputasi', `★ ${rep.toFixed(1).replace('.', ',')}`);
    papanNama.textContent = data.namaWarung;
    papanSub.textContent = `${tahapDari(meta.tahap).nama} · hari ke-${meta.hariKe}`;
    badgeBaru.hidden = !(meta.hariKe === 1 && meta.totalOmzet === 0);
    const target = targetBerikutnya(meta);
    targetLine.textContent = `${labelGelombang(hari.detik)} · ` + (target
      ? `Target: ${target.label}` : 'Semua target tercapai — warung legendaris!');
    const fraksi = hari.detik / DETIK_PER_HARI;
    langit.style.background = warnaLangit(fraksi);
    const menit = Math.floor(fraksi * 100);
    if (menit !== menitLangit) {
      menitLangit = menit;
      langit.innerHTML = svgLangit(fraksi);
    }
  }

  function moodDari(p: Pelanggan): MoodPelanggan {
    const f = p.sabarSisaDetik / p.sabarAwalDetik;
    return f > 0.5 ? 0 : f > 0.25 ? 1 : 2;
  }

  function segarkanAntrean(): void {
    const target = targetPelanggan();
    const tanda = hari.antrean.map((p) =>
      `${p.id}:${moodDari(p)}:${p.pesanan.join('+')}:${p.id === target?.id}`).join('|')
      + `#${[...piring].join('+')}`;
    if (tanda === tandaAntrean) {
      // Perbarui cincin + detik saja (tanpa bangun ulang kartu).
      for (const kartu of antreanEl.querySelectorAll<HTMLElement>('[data-pelanggan]')) {
        const p = hari.antrean.find((x) => x.id === Number(kartu.dataset.pelanggan));
        if (!p) continue;
        const sabar = kartu.querySelector('.wt-sabar');
        if (sabar) {
          sabar.innerHTML = `${svgCincinSabar(p.sabarSisaDetik / p.sabarAwalDetik)}<b>${Math.ceil(p.sabarSisaDetik)}</b>`;
        }
      }
      return;
    }
    tandaAntrean = tanda;
    antreanEl.replaceChildren();
    if (!hari.antrean.length) {
      const kosong = el('div', 'wt-antrean-kosong',
        fase === 'pagi'
          ? 'Etalase siap. Tekan Buka Warung — pelanggan pertama datang dalam hitungan detik.'
          : 'Belum ada pelanggan. Manfaatkan jam sepi: masak batch berikutnya.');
      antreanEl.append(kosong);
      return;
    }
    hari.antrean.forEach((p, i) => {
      const kartu = el('button', 'wt-pelanggan');
      kartu.type = 'button';
      kartu.dataset.pelanggan = String(p.id);
      if (i === 0) kartu.classList.add('depan');
      if (target && p.id === target.id) kartu.classList.add('target');
      if (p.tungguDetik < 0.6 && !kurangiGerak()) kartu.classList.add('masuk');
      kartu.setAttribute('aria-label',
        `${SEGMEN[p.segmen].nama}${p.bungkus ? ', bungkus' : ''}, pesan `
        + p.pesanan.map((id) => MENU_BY_ID[id].nama).join(', ')
        + `, sabar ${Math.ceil(p.sabarSisaDetik)} detik`);
      const potret = el('span', 'wt-potret');
      potret.innerHTML = svgPelanggan(p.segmen, p.id, moodDari(p));
      const info = el('span');
      info.append(el('span', 'nama', SEGMEN[p.segmen].nama));
      if (p.bungkus) info.append(el('span', 'wt-bungkus', 'BUNGKUS'));
      const pesanan = el('span', 'wt-pesanan');
      for (const id of p.pesanan) {
        const item = el('span', 'item');
        if (target && p.id === target.id && piring.has(id)) item.classList.add('di-piring');
        if ((hari.stok[id] ?? 0) <= 0) item.classList.add('habis');
        item.innerHTML = svgMakanan(id);
        item.title = MENU_BY_ID[id].nama;
        pesanan.append(item);
      }
      info.append(pesanan);
      const sabar = el('span', 'wt-sabar');
      sabar.innerHTML = `${svgCincinSabar(p.sabarSisaDetik / p.sabarAwalDetik)}<b>${Math.ceil(p.sabarSisaDetik)}</b>`;
      kartu.append(potret, info, sabar);
      kartu.addEventListener('click', () => {
        if (fase !== 'buka') return;
        if (targetId !== p.id) { targetId = p.id; piring.clear(); }
        audio.mainkan('klik');
        tandaAntrean = ''; tandaEtalase = '';
        segarkanSemua();
      });
      antreanEl.append(kartu);
    });
  }

  function daftarNampan(): string[] {
    const dasar = ['nasi-putih', ...hari.menuHariIni, 'es-teh-manis', 'kerupuk']
      .filter((id) => hari.menuTerbuka.includes(id));
    const tambahan = new Set<string>();
    for (const p of hari.antrean) for (const id of p.pesanan) tambahan.add(id);
    for (const id of Object.keys(hari.stok)) if ((hari.stok[id] ?? 0) > 0) tambahan.add(id);
    for (const b of hari.batch) tambahan.add(b.menuId);
    return [...new Set([...dasar, ...[...tambahan].filter((id) => hari.menuTerbuka.includes(id))])];
  }

  function segarkanEtalase(): void {
    const target = targetPelanggan();
    const nampan = daftarNampan();
    const tanda = nampan.map((id) =>
      `${id}:${hari.stok[id] ?? 0}:${target?.pesanan.includes(id) ? 1 : 0}:${piring.has(id) ? 1 : 0}`)
      .join('|') + `#${fase}:${hari.batch.length}`;
    if (tanda === tandaEtalase) return;
    tandaEtalase = tanda;
    nampanGrid.replaceChildren();
    nampan.forEach((id, indeks) => {
      const menu = MENU_BY_ID[id];
      const stok = hari.stok[id] ?? 0;
      const kartu = el('div', 'wt-nampan');
      kartu.dataset.menu = id;
      if (target?.pesanan.includes(id) && !piring.has(id) && fase === 'buka') {
        kartu.classList.add('perlu');
      }
      if (piring.has(id)) kartu.classList.add('di-piring');
      const utamaBtn = el('button', 'wt-nampan-utama');
      utamaBtn.type = 'button';
      utamaBtn.setAttribute('aria-label',
        `${menu.nama}, stok ${stok}, harga ${formatRupiah(hari.harga[id] ?? menu.harga)}`
        + (indeks < 9 ? `, tombol ${indeks + 1}` : ''));
      if (stok > 0 && menu.kategori !== 'minuman' && menu.kategori !== 'pelengkap'
        && !kurangiGerak()) {
        for (let i = 0; i < 3; i++) utamaBtn.append(el('span', 'wt-uap'));
      }
      const gambar = el('span', 'wt-nampan-gambar');
      gambar.innerHTML = svgMakanan(id);
      utamaBtn.append(gambar, el('span', 'nama', namaSingkat(id)),
        el('span', 'harga', formatRupiah(hari.harga[id] ?? menu.harga)));
      const stokBadge = el('span', 'wt-stok', String(stok));
      if (stok <= 0) stokBadge.classList.add('habis');
      else if (stok <= 3) stokBadge.classList.add('rendah');
      kartu.append(stokBadge, utamaBtn);
      if (stok <= 0) {
        const label = el('div', 'wt-habis-label');
        label.append(el('span', undefined, 'HABIS'));
        kartu.append(label);
      }
      utamaBtn.addEventListener('click', () => ketukNampan(id, kartu));
      const masakBtn = el('button', 'wt-masak-btn',
        menu.masakDetik === 0 ? '＋ Beli stok' : '＋ Masak');
      masakBtn.type = 'button';
      masakBtn.dataset.masak = id;
      masakBtn.setAttribute('aria-label', `Masak satu batch ${menu.nama}`);
      if (stok <= 0 && target?.pesanan.includes(id)) masakBtn.classList.add('menyala');
      masakBtn.disabled = fase !== 'buka';
      masakBtn.addEventListener('click', () => masak(id));
      kartu.append(masakBtn);
      nampanGrid.append(kartu);
    });
    // Piring rakitan.
    piringIsi.replaceChildren();
    for (const id of piring) {
      const s = el('span');
      s.innerHTML = svgMakanan(id);
      piringIsi.append(s);
    }
    if (!target) {
      piringTeks.innerHTML = fase === 'pagi'
        ? 'Piring kosong. <b>Buka warung</b> untuk mulai melayani.'
        : 'Piring kosong — menunggu pelanggan berikutnya.';
    } else {
      const kurang = target.pesanan.filter((id) => !piring.has(id));
      piringTeks.innerHTML = kurang.length
        ? `Pesanan <b>${SEGMEN[target.segmen].nama}</b>${target.bungkus ? ' (bungkus)' : ''}: `
          + `ketuk <b>${kurang.map((id) => namaSingkat(id)).join(', ')}</b>`
        : `Piring lengkap untuk <b>${SEGMEN[target.segmen].nama}</b> — tekan <b>Sajikan</b>!`;
    }
  }

  function segarkanDapur(): void {
    const tanda = hari.batch.map((b) => b.menuId).join('|') + `#${hari.efek.tungku}:${fase}`;
    if (tanda !== tandaDapur) {
      tandaDapur = tanda;
      tungkuGrid.replaceChildren();
      for (let i = 0; i < hari.efek.tungku; i++) {
        const batch = hari.batch[i];
        const tungku = el('div', 'wt-tungku' + (batch ? ' nyala' : ''));
        const kompor = el('div', 'wt-kompor');
        const wajan = el('div', 'wt-wajan');
        if (batch) wajan.innerHTML = svgMakanan(batch.menuId);
        kompor.append(el('div', 'wt-api'), wajan);
        const label = el('div', 'label',
          batch ? MENU_BY_ID[batch.menuId].nama : 'Tungku bebas');
        const bar = el('div', 'wt-batch-bar');
        bar.append(el('i'));
        tungku.append(kompor, label, bar);
        tungkuGrid.append(tungku);
      }
      dapurCatatan.textContent = hari.batch.length
        ? 'Batch sedang dimasak — ding berbunyi saat matang.'
        : 'Semua tungku bebas. Tombol Masak di nampan memulai batch (biaya bahan dipotong sekarang).';
    }
    // Kemajuan batch tiap tick.
    tungkuGrid.querySelectorAll<HTMLElement>('.wt-tungku').forEach((tungku, i) => {
      const batch = hari.batch[i];
      const isiBar = tungku.querySelector<HTMLElement>('.wt-batch-bar i');
      const label = tungku.querySelector<HTMLElement>('.label');
      if (isiBar) {
        isiBar.style.width = batch
          ? `${Math.round((1 - batch.sisaDetik / batch.totalDetik) * 100)}%` : '0%';
      }
      if (label && batch) {
        label.textContent = `${MENU_BY_ID[batch.menuId].nama} · ${Math.ceil(batch.sisaDetik)} dtk`;
      }
    });
  }

  function segarkanAksi(): void {
    tombolJeda.hidden = fase !== 'buka';
    if (fase === 'pagi') {
      tombolUtama.textContent = hari.status === 'libur' ? 'Tutup hari ini (libur)' : 'Buka Warung';
      tombolUtama.disabled = false;
      tombolUtama.classList.add('wt-sajikan-siap');
      return;
    }
    tombolUtama.classList.remove('wt-sajikan-siap');
    const target = targetPelanggan();
    if (fase !== 'buka' || !target) {
      tombolUtama.textContent = 'Sajikan';
      tombolUtama.disabled = true;
      return;
    }
    const favoritHabis = (hari.stok[target.favorit] ?? 0) <= 0;
    const nasiHabis = target.pesanan.some((id) =>
      MENU_BY_ID[id].kategori === 'nasi' && (hari.stok[id] ?? 0) <= 0);
    const lengkap = target.pesanan.every((id) =>
      piring.has(id) || (hari.stok[id] ?? 0) <= 0);
    if (nasiHabis && !piring.has(target.pesanan.find((id) =>
      MENU_BY_ID[id].kategori === 'nasi') ?? '')) {
      tombolUtama.textContent = 'Nasi habis — masak';
      tombolUtama.disabled = true;
    } else if (favoritHabis) {
      tombolUtama.textContent = 'Tawarkan lauk lain';
      tombolUtama.disabled = hari.cooldownSajiDetik > 0;
    } else {
      const nilai = target.pesanan.reduce((s, id) => s + (hari.harga[id] ?? MENU_BY_ID[id].harga), 0);
      tombolUtama.textContent = lengkap
        ? `Sajikan · ${formatRupiah(nilai)}` : 'Sajikan';
      tombolUtama.disabled = !lengkap || hari.cooldownSajiDetik > 0;
      tombolUtama.classList.toggle('wt-sajikan-siap', lengkap && !kurangiGerak());
    }
  }

  function segarkanSamping(): void {
    // Guard tanda: kartu samping (tombol kelola/kartu skor)
    // tidak dibangun ulang tiap tick — fokus & klik aman,
    // alokasi steady-state turun (profil frame sub-sprint 4).
    const tanda = [fase, meta.hariKe, meta.tahap, meta.reputasi,
      meta.totalPelanggan + (fase === 'laporan' ? 0 : hari.terlayani),
      meta.totalOmzet + (fase === 'laporan' ? 0 : hari.omzet),
      targetBerikutnya(meta)?.id, hari.pesananBesarTersedia].join('|');
    if (tanda === tandaSamping) return;
    tandaSamping = tanda;
    kartuTarget.replaceChildren();
    kartuTarget.append(el('h3', undefined, 'Warungmu'));
    const rep = Math.min(5, Math.max(1, meta.reputasi));
    const bintang = el('div', 'wt-bintang');
    bintang.innerHTML = '★★★★★'.split('').map((b, i) =>
      i < Math.round(rep) ? b : `<span class="mati">${b}</span>`).join('');
    bintang.setAttribute('aria-label', `Reputasi ${rep.toFixed(1).replace('.', ',')} dari 5`);
    kartuTarget.append(bintang);
    kartuTarget.append(el('p', undefined,
      `${tahapDari(meta.tahap).nama} · hari ke-${meta.hariKe} · `
      + `${meta.totalPelanggan + (fase === 'laporan' ? 0 : hari.terlayani)} pelanggan terlayani · `
      + `omzet total ${formatRupiah(meta.totalOmzet + (fase === 'laporan' ? 0 : hari.omzet))}.`));
    const target = targetBerikutnya(meta);
    if (target) kartuTarget.append(el('p', undefined, `Target berikutnya: ${target.label}.`));
    const kelola = el('div', 'wt-kelola-grid');
    for (const t of TAB_META) {
      const b = tombolShell(t.label, () => bukaMeta(t.id));
      b.dataset.metaBuka = t.id;
      kelola.append(b);
    }
    const kartuBtn = tombolShell('Kartu Skor', () => bukaKartuSkor());
    kartuBtn.dataset.kartuBuka = '';
    kelola.append(kartuBtn);
    kartuTarget.append(kelola);
    if (hari.pesananBesarTersedia && fase === 'buka') {
      const besar = tombolShell('Layani pesanan besar 20 porsi', () => {
        if (layaniPesananBesar(hari)) {
          bunyi('kaching');
          beriPetunjuk('Pesanan besar syukuran tersaji — reputasi naik!');
          tandaEtalase = '';
          segarkanSemua();
        } else {
          bunyi('error');
          beriPetunjuk('Stok belum cukup untuk 20 porsi (nasi + satu lauk).');
        }
      }, true);
      kartuTarget.append(besar);
    }
  }

  function segarkanSemua(): void {
    panggung.classList.toggle('kurangi-gerak', kurangiGerak());
    segarkanHud();
    segarkanAntrean();
    segarkanEtalase();
    segarkanDapur();
    segarkanPagi();
    segarkanAksi();
    segarkanSamping();
  }

  // --- Aksi pemain ---
  function ketukNampan(id: string, kartu: HTMLElement): void {
    if (fase !== 'buka') {
      beriPetunjuk('Warung belum dibuka — tekan Buka Warung dulu.');
      return;
    }
    const target = targetPelanggan();
    if (!target) { beriPetunjuk('Belum ada pelanggan yang memesan.'); return; }
    if (piring.has(id)) {
      piring.delete(id);
      audio.mainkan('klik');
    } else if (!target.pesanan.includes(id)) {
      bunyi('error');
      if (!kurangiGerak()) {
        kartu.classList.remove('menolak');
        void kartu.offsetWidth;
        kartu.classList.add('menolak');
      }
      beriPetunjuk(`${SEGMEN[target.segmen].nama} tidak memesan ${MENU_BY_ID[id].nama}.`);
      return;
    } else if ((hari.stok[id] ?? 0) <= 0) {
      bunyi('error');
      beriPetunjuk(`${MENU_BY_ID[id].nama} habis — tekan Masak lagi di nampannya.`);
      return;
    } else {
      piring.add(id);
      const kat = MENU_BY_ID[id].kategori;
      bunyi(kat === 'nasi' ? 'sendok' : kat === 'minuman' ? 'tuang' : 'plop');
      terbangkanKePiring(kartu, id);
    }
    tandaAntrean = ''; tandaEtalase = '';
    segarkanSemua();
  }

  function terbangkanKePiring(dari: HTMLElement, id: string): void {
    if (kurangiGerak()) return;
    const a = dari.getBoundingClientRect();
    const b = piringVisual.getBoundingClientRect();
    const p = panggung.getBoundingClientRect();
    const klon = el('div', 'wt-koin');
    klon.innerHTML = svgMakanan(id);
    klon.style.width = '52px';
    klon.style.left = `${a.left - p.left + a.width / 2 - 26}px`;
    klon.style.top = `${a.top - p.top + 8}px`;
    panggung.append(klon);
    const dx = b.left - a.left + b.width / 2 - a.width / 2;
    const dy = b.top - a.top;
    klon.animate([
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: `translate(${dx / 2}px, ${dy / 2 - 46}px) scale(.82)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${dx}px, ${dy}px) scale(.55)`, opacity: 0.25 },
    ], { duration: 300, easing: 'cubic-bezier(.22,1,.36,1)' })
      .addEventListener('finish', () => klon.remove());
  }

  function koinKeKas(nilai: number): void {
    const chipKas = hud.children[0] as HTMLElement;
    chipKas.classList.remove('kas-berdenyut');
    void chipKas.offsetWidth;
    chipKas.classList.add('kas-berdenyut');
    if (kurangiGerak()) return;
    const a = tombolUtama.getBoundingClientRect();
    const b = chipKas.getBoundingClientRect();
    const p = panggung.getBoundingClientRect();
    const label = el('div', 'wt-koin', `+${formatRupiah(nilai)} ★`);
    label.style.left = `${a.left - p.left + a.width / 2 - 34}px`;
    label.style.top = `${a.top - p.top - 8}px`;
    panggung.append(label);
    label.animate([
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: `translate(${(b.left - a.left) / 2}px, ${(b.top - a.top) / 2 - 30}px) scale(1.12)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${b.left - a.left + 16}px, ${b.top - a.top + 8}px) scale(.8)`, opacity: 0 },
    ], { duration: 650, easing: 'cubic-bezier(.22,1,.36,1)' })
      .addEventListener('finish', () => label.remove());
  }

  function masak(id: string): void {
    if (fase !== 'buka') return;
    const galat = mulaiMasak(hari, id, { porsiFaktor: setengahBatch ? 0.5 : 1 });
    if (galat) {
      bunyi('error');
      beriPetunjuk(galat);
      return;
    }
    bunyi('masak');
    beriPetunjuk(MENU_BY_ID[id].masakDetik === 0
      ? `Stok ${MENU_BY_ID[id].nama} ditambah.`
      : `${MENU_BY_ID[id].nama} mulai dimasak${setengahBatch ? ' (½ batch)' : ''}.`);
    tandaEtalase = ''; tandaDapur = '';
    segarkanSemua();
  }

  function aksiUtama(): void {
    if (fase === 'pagi') { bukaWarung(); return; }
    if (fase !== 'buka') return;
    const target = targetPelanggan();
    if (!target) return;
    const terlayaniSebelum = hari.terlayani;
    const pergiSebelum = hari.pergi;
    const nilai = sajikan(hari, target.id);
    if (nilai > 0 && hari.terlayani > terlayaniSebelum) {
      bunyi('kaching');
      koinKeKas(nilai);
      beriPetunjuk(`${SEGMEN[target.segmen].nama} tersaji${target.bungkus ? ' (bungkus)' : ''} — ${formatRupiah(nilai)} masuk kas.`);
      piring.clear();
      targetId = null;
    } else if (hari.pergi > pergiSebelum) {
      bunyi('pergi');
      beriPetunjuk(`${SEGMEN[target.segmen].nama} pergi — lauk favoritnya habis dan tidak mau beralih.`);
      piring.clear();
      targetId = null;
    } else {
      bunyi('error');
      beriPetunjuk(hari.cooldownSajiDetik > 0
        ? 'Tanganmu masih sibuk menyajikan pesanan sebelumnya.'
        : 'Belum bisa disajikan — periksa stok di etalase.');
    }
    tandaAntrean = ''; tandaEtalase = '';
    segarkanSemua();
  }

  // --- Meta: harga/upgrade/rekrut/lokasi/target (sub-sprint 3) ---
  type TabMeta = 'harga' | 'upgrade' | 'rekrut' | 'lokasi' | 'target';
  const TAB_META: { id: TabMeta; label: string }[] = [
    { id: 'harga', label: 'Harga' }, { id: 'upgrade', label: 'Upgrade' },
    { id: 'rekrut', label: 'Rekrut' }, { id: 'lokasi', label: 'Lokasi' },
    { id: 'target', label: 'Target' },
  ];
  let metaKotor = false;
  let timerSimpanMeta: ReturnType<typeof setTimeout> | null = null;

  /** Belanja kas hanya saat kas meta otoritatif (pagi/laporan). */
  const bisaBelanja = () => fase === 'pagi' || fase === 'laporan';
  const kasTampil = () => (fase === 'pagi' || fase === 'laporan' ? meta.kas : hari.kas);

  function perubahanMeta(): void {
    metaKotor = true;
    // Debounce: geser slider harga tidak menulis IndexedDB +
    // menandai sync kotor pada tiap langkah Rp500.
    if (timerSimpanMeta) clearTimeout(timerSimpanMeta);
    timerSimpanMeta = setTimeout(() => {
      timerSimpanMeta = null;
      void simpanSekarang();
    }, 350);
  }
  function tutupMeta(): void {
    if (timerSimpanMeta) {
      clearTimeout(timerSimpanMeta);
      timerSimpanMeta = null;
      void simpanSekarang();
    }
    layar.tutup();
    if (metaKotor && fase === 'pagi') siapkanPagi();
    else segarkanSemua();
    metaKotor = false;
  }

  function bukaMeta(tabAwal: TabMeta = 'harga'): void {
    audio.bukaDariGesture();
    let tab = tabAwal;
    const layarEl = el('div');
    const panel = el('div', 'gn-panel wt-meta-panel');
    panel.dataset.metaPanel = '';
    panel.append(el('h2', undefined, 'Kelola Warung'));
    const kasChip = el('div', 'wt-meta-kas', '');
    const tabBar = el('div', 'wt-meta-tab');
    tabBar.setAttribute('role', 'group');
    tabBar.setAttribute('aria-label', 'Bagian kelola warung');
    const status = el('p', 'wt-meta-status', '');
    status.setAttribute('aria-live', 'polite');
    const isiTab = el('div', 'wt-meta-daftar');
    const aksiPanel = el('div', 'gn-aksi');
    const tutup = tombolShell('Selesai — kembali ke warung', () => tutupMeta(), true);
    aksiPanel.append(tutup);
    panel.append(kasChip, tabBar, status, isiTab, aksiPanel);
    layarEl.append(panel);

    const segarkanKas = () => {
      kasChip.textContent = `Kas ${formatRupiah(kasTampil())} · ${tahapDari(meta.tahap).nama}`
        + ` · hari ke-${meta.hariKe}`;
    };
    const bar = (persen: number) => {
      const b = el('div', 'wt-bar');
      const i = el('i');
      i.style.width = `${Math.min(100, Math.max(0, persen))}%`;
      b.append(i);
      return b;
    };
    const tombolBeli = (
      teks: string, aktif: boolean, onKlik: () => void,
    ): HTMLButtonElement => {
      const b = tombolShell(teks, onKlik, aktif);
      b.classList.add('wt-beli');
      b.disabled = !aktif;
      return b;
    };
    const selesaiAksi = (pesan: string, bunyiNama: string) => {
      bunyi(bunyiNama);
      status.textContent = pesan;
      beriPetunjuk(pesan);
      perubahanMeta();
      segarkanKas();
      renderTab();
    };

    function renderHarga(): void {
      isiTab.append(el('p', 'kecil',
        fase === 'pagi'
          ? 'Geser harga per menu (0,6×–1,8× acuan, langkah Rp500). Berlaku mulai hari ini; permintaan berubah mengikuti elastisitas.'
          : 'Geser harga per menu (0,6×–1,8× acuan, langkah Rp500). Harga hari berjalan terkunci di etalase — perubahan berlaku mulai besok pagi.'));
      for (const { menu, harga, pratinjau } of daftarHarga(meta)) {
        const baris = el('section', 'wt-meta-baris');
        baris.dataset.hargaMenu = menu.id;
        const atas = el('div', 'wt-harga-atas');
        const ikon = el('span', 'wt-harga-ikon');
        ikon.innerHTML = svgMakanan(menu.id);
        const judul = el('div');
        judul.append(el('h3', undefined, menu.nama));
        judul.append(el('p', 'kecil',
          `Acuan ${formatRupiah(menu.harga)} · bahan ${formatRupiah(menu.cogs)}/porsi`));
        const stepper = el('div', 'wt-stepper');
        const kurang = el('button', undefined, '−');
        kurang.type = 'button';
        kurang.setAttribute('aria-label', `Turunkan harga ${menu.nama} Rp500`);
        const keluaran = el('output', undefined, formatRupiah(harga));
        const tambah = el('button', undefined, '+');
        tambah.type = 'button';
        tambah.setAttribute('aria-label', `Naikkan harga ${menu.nama} Rp500`);
        stepper.append(kurang, keluaran, tambah);
        atas.append(ikon, judul, stepper);
        const slider = el('input');
        slider.type = 'range';
        slider.min = String(Math.ceil(menu.harga * 0.6 / 500) * 500);
        slider.max = String(Math.floor(menu.harga * 1.8 / 500) * 500);
        slider.step = '500';
        slider.value = String(harga);
        slider.setAttribute('aria-label', `Harga ${menu.nama}`);
        const umpan = el('p', undefined, '');
        const barPermintaan = bar(pratinjau.faktorPermintaan * 100 / 1.28);
        const tampilUmpan = (nilai: number) => {
          const p = daftarHarga(meta).find((d) => d.menu.id === menu.id)?.pratinjau;
          keluaran.textContent = formatRupiah(nilai);
          slider.value = String(nilai);
          if (p) {
            umpan.textContent = `${p.label} · margin kotor ${Math.round(p.margin * 100)}%`;
            const isiBar = barPermintaan.querySelector('i');
            if (isiBar) isiBar.style.width = `${Math.min(100, p.faktorPermintaan * 100 / 1.28)}%`;
          }
        };
        const terapkan = (nilai: number) => {
          const hasil = aturHarga(meta, menu.id, nilai);
          if (hasil.ok) {
            tampilUmpan(daftarHarga(meta).find((d) => d.menu.id === menu.id)?.harga ?? nilai);
            status.textContent = hasil.pesan
              + (fase === 'pagi' ? ' Berlaku hari ini.' : ' Berlaku besok pagi.');
            perubahanMeta();
          } else {
            status.textContent = hasil.pesan;
            bunyi('error');
          }
        };
        slider.addEventListener('input', () => terapkan(Number(slider.value)));
        kurang.addEventListener('click', () => {
          audio.mainkan('klik');
          terapkan(Number(slider.value) - 500);
        });
        tambah.addEventListener('click', () => {
          audio.mainkan('klik');
          terapkan(Number(slider.value) + 500);
        });
        tampilUmpan(harga);
        baris.append(atas, slider, umpan, barPermintaan);
        isiTab.append(baris);
      }
    }

    function renderUpgrade(): void {
      if (!bisaBelanja()) {
        isiTab.append(el('p', 'kecil',
          'Warung sedang buka: upgrade dibeli pagi sebelum buka atau sesudah laporan tutup, agar kas hari berjalan tidak kacau.'));
      }
      for (const jalur of Object.keys(UPGRADE) as JalurUpgrade[]) {
        const info = infoUpgrade(meta, jalur);
        const baris = el('section', 'wt-meta-baris');
        baris.dataset.upgradeJalur = jalur;
        const pip = el('span', 'wt-pip');
        pip.innerHTML = [0, 1, 2].map((i) =>
          i < info.tingkat ? '●' : '<span class="mati">●</span>').join('');
        pip.setAttribute('aria-label', `Tingkat ${info.tingkat} dari 3`);
        const judul = el('h3', undefined, info.namaJalur);
        judul.append(pip);
        baris.append(judul);
        if (info.berikut) {
          baris.append(el('p', undefined,
            `Berikutnya: ${info.berikut.nama} — ${info.berikut.efek}.`));
          baris.append(el('p', 'kecil', info.balikModal));
          const aksiBaris = el('div', 'wt-meta-aksi');
          aksiBaris.append(tombolBeli(
            `Beli · ${formatRupiah(info.berikut.biaya)}`,
            bisaBelanja() && info.bisaBeli,
            () => {
              const hasil = beliUpgradeMeta(meta, jalur);
              if (hasil.ok) selesaiAksi(hasil.pesan, 'upgrade');
              else { status.textContent = hasil.pesan; bunyi('error'); }
            },
          ));
          aksiBaris.append(el('span', 'kecil',
            bisaBelanja() ? info.alasan : 'Beli pagi/sesudah tutup.'));
          baris.append(aksiBaris);
        } else {
          baris.append(el('p', undefined, 'Sudah tingkat tertinggi.'));
        }
        isiTab.append(baris);
      }
    }

    function renderRekrut(): void {
      isiTab.append(el('p', 'kecil',
        `Total gaji kini ${formatRupiah(gajiHarian(meta.karyawan))}/hari (manajer cabang terhitung di laba cabang). `
        + 'Karyawan membeli ketenangan, bukan izin bermain — tanpa karyawan pun warung jalan.'));
      for (const peran of Object.keys(KARYAWAN) as PeranKaryawan[]) {
        const info = infoKaryawan(meta, peran);
        const baris = el('section', 'wt-meta-baris');
        baris.dataset.rekrutPeran = peran;
        const judul = el('h3', undefined, info.nama);
        judul.append(el('span', 'wt-lencana',
          `${info.jumlah}${info.maks ? `/${info.maks}` : ''} orang`));
        baris.append(judul);
        baris.append(el('p', undefined,
          `${info.efek}. Gaji ${formatRupiah(info.gajiPerHari)}/hari.`));
        const aksiBaris = el('div', 'wt-meta-aksi');
        aksiBaris.append(tombolBeli(
          `Rekrut ${info.nama}`, info.bisaRekrut,
          () => {
            const hasil = rekrutMeta(meta, peran);
            if (hasil.ok) selesaiAksi(hasil.pesan, 'upgrade');
            else { status.textContent = hasil.pesan; bunyi('error'); }
          },
        ));
        aksiBaris.append(el('span', 'kecil', info.alasan));
        baris.append(aksiBaris);
        isiTab.append(baris);
      }
    }

    function renderLokasi(): void {
      if (!bisaBelanja()) {
        isiTab.append(el('p', 'kecil',
          'Pindah lokasi/cabang dilakukan pagi sebelum buka atau sesudah laporan tutup.'));
      }
      for (const info of daftarTahap(meta)) {
        const baris = el('section', 'wt-meta-baris'
          + (info.status === 'kini' ? ' kini' : '')
          + (info.status === 'tercapai' ? ' selesai' : ''));
        baris.dataset.tahap = String(info.tahap);
        const judul = el('h3', undefined, `${info.tahap}. ${info.nama}`);
        if (info.status === 'kini') judul.append(el('span', 'wt-lencana hijau', 'LOKASIMU'));
        if (info.status === 'cabang' && meta.cabang > 0) {
          judul.append(el('span', 'wt-lencana hijau', `${meta.cabang} CABANG`));
        }
        baris.append(judul);
        baris.append(el('p', undefined, info.karakter + '.'));
        if (info.syaratKas > 0 && info.status !== 'tercapai') {
          baris.append(el('p', 'kecil',
            `Syarat kas ${formatRupiah(info.syaratKas)}`
            + (info.syaratReputasi
              ? ` + reputasi ★ ${info.syaratReputasi.toFixed(1).replace('.', ',')} (kini ★ ${meta.reputasi.toFixed(1).replace('.', ',')})`
              : '')
            + (info.sewaPerHari ? ` · sewa ${formatRupiah(info.sewaPerHari)}/hari` : '')));
          baris.append(bar(meta.kas / info.syaratKas * 100));
        }
        baris.append(el('p', 'kecil', info.alasan));
        if (info.status === 'berikut' || info.status === 'cabang') {
          const aksiBaris = el('div', 'wt-meta-aksi');
          aksiBaris.append(tombolBeli(
            info.status === 'cabang'
              ? `Buka cabang · ${formatRupiah(info.syaratKas)}`
              : `Pindah ke ${info.nama}`,
            bisaBelanja() && info.bisaPindah,
            () => {
              const hasil = info.status === 'cabang'
                ? beliCabangMeta(meta) : pindahTahapMeta(meta);
              if (hasil.ok) selesaiAksi(hasil.pesan, 'pindah');
              else { status.textContent = hasil.pesan; bunyi('error'); }
            },
          ));
          baris.append(aksiBaris);
        }
        isiTab.append(baris);
      }
    }

    function renderTarget(): void {
      const daftar = daftarTarget(meta);
      const selesai = daftar.filter((t) => t.selesai).length;
      isiTab.append(el('p', 'kecil',
        `${selesai} dari ${daftar.length} target tercapai. Selalu ada target dekat dan target jangka panjang.`));
      let berikutDitandai = false;
      for (const t of daftar) {
        const berikutnya = !t.selesai && !berikutDitandai;
        if (berikutnya) berikutDitandai = true;
        const baris = el('section', 'wt-meta-baris'
          + (berikutnya ? ' kini' : '') + (t.selesai ? ' selesai' : ''));
        const judul = el('h3', undefined, `${t.selesai ? '✓ ' : ''}${t.label}`);
        if (berikutnya) judul.append(el('span', 'wt-lencana hijau', 'BERIKUTNYA'));
        baris.append(judul);
        baris.append(el('p', 'kecil', t.teksKini));
        baris.append(bar(t.persen));
        isiTab.append(baris);
      }
    }

    function renderTab(): void {
      segarkanKas();
      tabBar.replaceChildren();
      for (const t of TAB_META) {
        const b = el('button', undefined, t.label);
        b.type = 'button';
        b.dataset.metaTab = t.id;
        b.setAttribute('aria-pressed', String(tab === t.id));
        if (tab === t.id) b.dataset.fokusAwal = '';
        b.addEventListener('click', () => {
          tab = t.id;
          audio.mainkan('klik');
          renderTab();
        });
        tabBar.append(b);
      }
      isiTab.replaceChildren();
      if (tab === 'harga') renderHarga();
      else if (tab === 'upgrade') renderUpgrade();
      else if (tab === 'rekrut') renderRekrut();
      else if (tab === 'lokasi') renderLokasi();
      else renderTarget();
    }
    renderTab();
    layar.dorong(layarEl);
  }

  /** Kartu skor 1200×630 shell; nama tersaring hanya di kartu. */
  function bukaKartuSkor(): void {
    audio.bukaDariGesture();
    const ringkasan = ringkasanKartu(meta, data.namaWarung);
    const panel = buatPanelHasil({
      slug: ID_GAME_WARUNG,
      judul: ringkasan.judul,
      skor: ringkasan.skor,
      subjudul: ringkasan.subjudul,
      baris: ringkasan.baris,
      gradien: ['#7f1d1d', '#b45309'],
      aksen: (ctx, x, y, w, h) => {
        // Tenda warung + piring lauk di kartu (buatan sendiri).
        ctx.save();
        for (let i = 0; i < 8; i++) {
          ctx.fillStyle = i % 2 ? '#fff7e8' : '#b91c1c';
          ctx.fillRect(x + (w / 8) * i, y, w / 8, h * 0.16);
        }
        ctx.fillStyle = '#fffbeb';
        ctx.beginPath();
        ctx.ellipse(x + w / 2, y + h * 0.72, w * 0.34, h * 0.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.ellipse(x + w / 2, y + h * 0.68, w * 0.24, h * 0.13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#dc2626';
        for (const dx of [-0.14, 0, 0.14]) {
          ctx.beginPath();
          ctx.arc(x + w * (0.5 + dx), y + h * 0.66, h * 0.07, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      },
      judulPanel: 'Kartu Skor Warungmu',
      isi: ringkasan.tersaring
        ? 'Nama warung disensor pada kartu yang dibagikan; nama di spanduk perangkatmu tidak berubah.'
        : 'Bagikan pencapaian warungmu — kartu ini dibuat di perangkatmu, tanpa server.',
      aksi: [{ teks: 'Tutup', primer: true, onKlik: () => layar.tutup() }],
    });
    panel.dataset.kartuSkor = '';
    layar.dorong(panel);
  }

  /**
   * Sambutan offline terbuka (spec §3.7): settle cap ganda dari
   * lastSeen, rincian + cap pengikat ditampilkan sebelum prep pagi
   * dilanjutkan. Hasil diterapkan sekali lalu disimpan.
   */
  function tampilkanSambutanOffline(lastSeenMs: number): boolean {
    const sambutan = sambutanOffline(meta, lastSeenMs, Date.now());
    if (!sambutan.tampil) return false;
    meta.kas += sambutan.hasil.hasil;
    void simpanSekarang();
    if (fase === 'pagi') siapkanPagi();
    const layarEl = el('div');
    const panel = el('div', 'gn-panel wt-sambutan');
    panel.dataset.sambutanOffline = '';
    panel.append(el('h2', undefined, 'Selamat datang kembali!'));
    panel.append(el('p', undefined,
      `Kamu pergi ${sambutan.teksPergi}. Warung tetap buka dijaga seadanya: `
      + 'tidak ada lauk terbuang, reputasi tidak berubah, dan sewa/gaji tidak '
      + 'ditagih terpisah karena sudah terpotong di dalam laba bersih.'));
    const tabel = el('table');
    const baris = (label: string, nilai: string, kelas = '') => {
      const tr = el('tr', kelas);
      tr.append(el('td', undefined, label), el('td', undefined, nilai));
      return tr;
    };
    const h = sambutan.hasil;
    tabel.append(
      baris(`Rata-rata laba bersih (${h.hariTerpakai} hari terakhir)`,
        `${formatRupiah(h.rataLabaHarian)}/hari`),
      baris(`Hasil cap waktu ${h.capJam} jam @50%`, formatRupiah(h.hasilCapWaktu)),
      baris('Plafon ≤3× laba harian', formatRupiah(h.capTigaHari)),
      baris('Laba offline masuk kas', `+${formatRupiah(h.hasil)}`, 'total'),
      baris('Kas sekarang', formatRupiah(meta.kas)),
    );
    panel.append(tabel);
    panel.append(el('p', 'gn-catatan', sambutan.teksCap));
    const aksiPanel = el('div', 'gn-aksi');
    const mulai = tombolShell(
      `Mulai pagi hari ke-${meta.hariKe}`,
      () => { layar.tutup(); bunyi('buka'); },
      true,
    );
    mulai.dataset.fokusAwal = '';
    aksiPanel.append(mulai);
    panel.append(aksiPanel);
    layarEl.append(panel);
    layar.dorong(layarEl);
    return true;
  }

  // --- Jeda / panel ---
  function jedaPermainan(): void {
    if (fase !== 'buka') return;
    fase = 'jeda';
    loop.jeda();
    audio.mainkan('jeda');
    const panel = buatPanel({
      judul: 'Jeda',
      isi: `Warung berhenti di jam ${formatJamGame(hari.detik)} — antrean dan masakan membeku, tidak ada yang basi selama jeda.`,
      aksi: [
        { teks: 'Lanjut melayani', primer: true, onKlik: () => { layar.tutup(); lanjutDariJeda(); } },
        { teks: 'Kelola warung (harga/upgrade/rekrut)', onKlik: () => bukaMeta('harga') },
        { teks: 'Pengaturan', onKlik: () => bukaPengaturan() },
        { teks: 'Cara main', onKlik: () => bukaBantuan() },
        {
          teks: 'Ulangi hari ini dari pagi',
          onKlik: () => { layar.tutup(); pilihanEvent = undefined; siapkanPagi(); },
        },
      ],
    });
    layar.dorong(panel);
    segarkanAksi();
  }
  function lanjutDariJeda(): void {
    if (fase !== 'jeda') return;
    fase = 'buka';
    loop.lanjut();
    loop.resetJam();
    segarkanSemua();
  }

  function bukaPengaturan(): void {
    const layarEl = el('div');
    const panel = el('div', 'gn-panel');
    panel.append(el('h2', undefined, 'Pengaturan'));
    const slider = (label: string, nilai: number, onUbah: (v: number) => void) => {
      const bungkus = el('label', 'gn-slider');
      bungkus.append(el('span', undefined, label));
      const input = el('input');
      input.type = 'range'; input.min = '0'; input.max = '100';
      input.value = String(Math.round(nilai * 100));
      input.setAttribute('aria-label', label);
      input.addEventListener('input', () => onUbah(Number(input.value) / 100));
      bungkus.append(input);
      return bungkus;
    };
    const saklar = (label: string, nilai: boolean, onUbah: (v: boolean) => void) => {
      const bungkus = el('label', 'gn-saklar');
      bungkus.append(el('span', undefined, label));
      const input = el('input');
      input.type = 'checkbox'; input.checked = nilai;
      input.setAttribute('aria-label', label);
      input.addEventListener('change', () => onUbah(input.checked));
      bungkus.append(input);
      return bungkus;
    };
    panel.append(
      slider('Efek suara', audio.setting.sfx, (v) => {
        audio.ubahSetting({ sfx: v });
        data.pengaturan.sfx = v;
        void simpanSekarang();
      }),
      saklar('Bisukan semua', audio.setting.bisu, (v) => audio.ubahSetting({ bisu: v })),
      saklar('Kurangi gerak', gerak.kurangiGerak, (v) => {
        gerak = { ...gerak, kurangiGerak: v };
        data.pengaturan.gerak = v ? 'kurangi' : 'penuh';
        tandaEtalase = '';
        segarkanSemua();
        void simpanSekarang();
      }),
      saklar('Antrean Sabar (kesabaran ×1,5, laba −10%)', data.pengaturan.sabar, (v) => {
        data.pengaturan.sabar = v;
        beriPetunjuk('Mode Antrean Sabar berlaku mulai hari berikutnya.');
        void simpanSekarang();
      }),
      saklar('Kecepatan ×2 (terbuka hari ke-3)', data.pengaturan.kecepatan === 2, (v) => {
        data.pengaturan.kecepatan = v ? 2 : 1;
        if (fase === 'buka') loop.skalaWaktu = v && meta.hariKe >= 3 ? 2 : 1;
        void simpanSekarang();
      }),
    );
    const labelNama = el('label', 'gn-saklar');
    labelNama.append(el('span', undefined, 'Nama warung (di spanduk)'));
    const inputNama = el('input');
    inputNama.type = 'text';
    inputNama.maxLength = 24;
    inputNama.value = data.namaWarung;
    inputNama.setAttribute('aria-label', 'Nama warung');
    inputNama.style.cssText = 'min-height:44px;border-radius:10px;padding:8px 12px;font:inherit;'
      + 'background:rgba(20,6,4,.65);color:#fff7e8;border:1.5px solid rgba(255,214,150,.45);max-width:190px';
    inputNama.addEventListener('change', () => {
      data.namaWarung = bersihkanNama(inputNama.value);
      inputNama.value = data.namaWarung;
      segarkanHud();
      void simpanSekarang();
    });
    labelNama.append(inputNama);
    panel.append(labelNama);
    panel.append(el('p', 'gn-catatan',
      'Musik latar ditunda — permainan dirancang enak dalam senyap, SFX sintesis saja.'));
    const aksiPanel = el('div', 'gn-aksi');
    const tutup = tombolShell('Selesai', () => layar.tutup(), true);
    tutup.dataset.fokusAwal = '';
    aksiPanel.append(tutup);
    panel.append(aksiPanel);
    layarEl.append(panel);
    layar.dorong(layarEl);
  }

  function bukaBantuan(): void {
    const layarEl = el('div');
    const panel = el('div', 'gn-panel');
    panel.append(el('h2', undefined, 'Cara main'));
    const langkah = el('div', 'wt-bantuan-langkah');
    const baris = (ikon: string, teks: string) => {
      const b = el('div', 'langkah');
      const i = el('span', 'ikon');
      i.innerHTML = ikon;
      b.append(i, el('p', undefined, teks));
      return b;
    };
    langkah.append(
      baris(svgPelanggan('anak-kos', 1, 0),
        'Pelanggan antre dengan balon pesanan bergambar. Cincin di atasnya adalah kesabaran — sajikan sebelum habis.'),
      baris(svgMakanan('telur-balado'),
        'Ketuk lauk, nasi, dan minuman di etalase kaca sesuai pesanan sampai masuk piring, lalu tekan Sajikan.'),
      baris(svgMakanan('nasi-putih'),
        'Stok habis? Tekan Masak lagi di nampan — batch butuh waktu dan tungku terbatas, jadi masak sebelum jam makan siang.'),
      baris(svgMakanan('es-teh-manis'),
        'Tutup jam 21.00: laporan hari menghitung omzet, biaya bahan, sewa, dan laba. Sisa lauk basi malam ini.'),
    );
    panel.append(langkah);
    panel.append(el('p', 'gn-catatan',
      'Keyboard: 1–9 pilih nampan, Enter sajikan, M masak stok yang habis, Spasi/Esc jeda. '
      + 'Semua angka adalah angka balancing game, bukan nasihat bisnis.'));
    const aksiPanel = el('div', 'gn-aksi');
    const tutup = tombolShell('Mengerti', () => layar.tutup(), true);
    tutup.dataset.fokusAwal = '';
    aksiPanel.append(tutup);
    panel.append(aksiPanel);
    layarEl.append(panel);
    layar.dorong(layarEl);
  }

  async function bukaKodeCadangan(): Promise<void> {
    const layarEl = el('div');
    const panel = el('div', 'gn-panel');
    panel.append(el('h2', undefined, 'Kode cadangan'));
    panel.append(el('p', undefined,
      'Salin kode ini untuk memindahkan progres Warung Tycoon ke perangkat lain tanpa akun. Impor menimpa progres di perangkat ini.'));
    const area = el('textarea');
    area.rows = 5;
    area.style.cssText = 'width:100%;border-radius:12px;padding:10px;font:inherit;font-size:13px;'
      + 'background:rgba(20,6,4,.65);color:#fff7e8;border:1.5px solid rgba(255,214,150,.45);box-sizing:border-box';
    area.setAttribute('aria-label', 'Kode cadangan Warung Tycoon');
    if (pengelola) {
      try { area.value = await eksporKode(await pengelola.simpan(data)); } catch { /* impor tetap bisa */ }
    }
    const catatanKode = el('p', 'gn-catatan', '');
    catatanKode.setAttribute('aria-live', 'polite');
    const aksiPanel = el('div', 'gn-aksi');
    aksiPanel.append(
      tombolShell('Salin kode', async () => {
        try {
          await navigator.clipboard.writeText(area.value);
          catatanKode.textContent = 'Kode tersalin.';
        } catch {
          area.select();
          catatanKode.textContent = 'Salin manual teks yang terpilih.';
        }
      }),
      tombolShell('Impor kode ini', async () => {
        try {
          const env = await imporKode(area.value.trim(), ID_GAME_WARUNG, VERSI_SAVE_WARUNG);
          const hasil = normalisasiDataWarung(env.data);
          if (!hasil) throw new Error('Isi kode tidak dikenali sebagai progres Warung Tycoon.');
          data = hasil;
          meta = metaDariData(data);
          pilihanEvent = undefined;
          pilihanMenu = null;
          await simpanSekarang();
          catatanKode.textContent = 'Progres berhasil diimpor.';
          siapkanPagi();
        } catch (e) {
          catatanKode.textContent = e instanceof Error ? e.message : 'Kode tidak valid.';
        }
      }),
      tombolShell('Tutup', () => layar.tutup(), true),
    );
    panel.append(area, catatanKode, aksiPanel);
    layarEl.append(panel);
    layar.dorong(layarEl);
  }

  // --- Laporan hari ---
  function selesaikanHari(): void {
    const laporan = tutupHari(hari, meta);
    fase = 'laporan';
    loop.jeda();
    bunyi('stempel');
    catatRiwayatGame(localStorage, ID_GAME_WARUNG,
      `Hari ke-${laporan.hariKe}: laba ${formatRupiah(laporan.labaBersih)}, ${laporan.terlayani} pelanggan`);
    void simpanSekarang().then(() => dorongSync());
    tampilkanLaporan(laporan);
    segarkanSemua();
  }

  function tampilkanLaporan(l: LaporanHari): void {
    const layarEl = el('div');
    const nota = el('div', 'wt-nota');
    nota.setAttribute('role', 'document');
    nota.append(el('h2', undefined, data.namaWarung));
    nota.append(el('p', 'sub',
      l.libur ? `Hari ke-${l.hariKe} · tutup libur` : `Laporan tutup hari ke-${l.hariKe} · 21.00`));
    const stempel = el('div', 'wt-stempel',
      l.libur ? 'LIBUR' : l.labaBersih > 30_000 ? 'LABA!' : l.labaBersih >= 0 ? 'SEPI' : 'RUGI');
    if (l.libur || (l.labaBersih >= 0 && l.labaBersih <= 30_000)) stempel.classList.add('sepi');
    if (l.labaBersih < 0) stempel.classList.add('rugi');
    nota.append(stempel);
    const tabel = el('table');
    const baris = (label: string, nilai: string, kelas = '') => {
      const tr = el('tr', kelas);
      tr.append(el('td', undefined, label), el('td', undefined, nilai));
      return tr;
    };
    const rp = (n: number) => formatRupiah(n);
    tabel.append(
      baris('Omzet', rp(l.omzet)),
      baris('Biaya bahan', `−${rp(l.biayaBahan)}`),
      baris('Gaji karyawan', `−${rp(l.gaji)}`),
      baris('Sewa tempat', l.sewa ? `−${rp(l.sewa)}` : 'ditunda'),
      baris('Gas, listrik, air', `−${rp(l.utilitas)}`),
    );
    if (l.labaCabang) tabel.append(baris('Laba cabang', `+${rp(l.labaCabang)}`));
    if (l.cicilanPinjaman) tabel.append(baris('Cicilan pinjaman keluarga', `−${rp(l.cicilanPinjaman)}`));
    const totalNilai = el('td', undefined, rp(0));
    const trTotal = el('tr', 'total' + (l.labaBersih < 0 ? ' rugi' : ''));
    trTotal.append(el('td', undefined, 'Laba bersih'), totalNilai);
    tabel.append(trTotal);
    tabel.append(
      baris('Kas akhir', rp(l.kasAkhir), 'garis'),
      baris('Pelanggan terlayani / pergi', `${l.terlayani} / ${l.pergi}`),
      baris('Lauk terbuang basi', `${l.terbuangPorsi} porsi (${rp(l.nilaiTerbuang)})`),
      baris('Reputasi', `★ ${l.reputasiAkhir.toFixed(2).replace('.', ',')} (${l.reputasiDelta >= 0 ? '+' : ''}${l.reputasiDelta.toFixed(2).replace('.', ',')})`),
    );
    nota.append(tabel);
    const lencana = el('p');
    for (const id of l.menuBaru) {
      lencana.append(el('span', 'wt-lencana-baru', `Menu baru: ${MENU_BY_ID[id].nama}`));
    }
    for (const id of l.targetBaru) {
      const target = TARGET_WARUNG.find((t) => t.id === id);
      if (target) lencana.append(el('span', 'wt-lencana-baru', `Target tercapai: ${target.label}`));
    }
    if (l.event) {
      lencana.append(el('span', 'wt-lencana-baru', `Kabar pasar hari ini: ${EVENT_WARUNG[l.event].nama}`));
    }
    if (l.turunTahap) lencana.append(el('span', 'wt-lencana-baru', 'Pindah turun lokasi — bangkit lagi besok.'));
    if (l.karyawanBerhenti) lencana.append(el('span', 'wt-lencana-baru', 'Karyawan berhenti: kas tidak cukup gaji.'));
    if (lencana.childNodes.length) nota.append(lencana);
    const aksiPanel = el('div', 'gn-aksi');
    const berikut = tombolShell(`Hari ke-${meta.hariKe} — pagi berikutnya`, () => {
      layar.tutup();
      pilihanEvent = undefined;
      pilihanMenu = null;
      siapkanPagi();
      beriPetunjuk('Pagi baru. Atur prep subuh, lalu buka warung.');
    }, true);
    berikut.dataset.fokusAwal = '';
    aksiPanel.append(
      berikut,
      tombolShell('Harga', () => bukaMeta('harga')),
      tombolShell('Upgrade', () => bukaMeta('upgrade')),
      tombolShell('Rekrut', () => bukaMeta('rekrut')),
      tombolShell('Kartu Skor', () => bukaKartuSkor()),
      tombolShell('Pengaturan', () => bukaPengaturan()),
    );
    nota.append(aksiPanel);
    layarEl.append(nota);
    layar.dorong(layarEl);
    // Count-up laba bersih (diam di reduced-motion).
    if (kurangiGerak()) { totalNilai.textContent = rp(l.labaBersih); return; }
    const mulai = performance.now();
    const langkahCount = (sekarang: number) => {
      const t = Math.min(1, (sekarang - mulai) / 750);
      totalNilai.textContent = rp(Math.round(l.labaBersih * (1 - (1 - t) ** 3)));
      if (t < 1) requestAnimationFrame(langkahCount);
    };
    requestAnimationFrame(langkahCount);
  }

  // --- Loop simulasi 10 Hz ---
  function tanganiEvents(events: ReturnType<typeof langkahHari>): void {
    for (const e of events) {
      if (e.jenis === 'pelanggan-datang') {
        const sekarang = performance.now();
        if (sekarang - belTerakhirMs > 900) { belTerakhirMs = sekarang; bunyi('bel'); }
        tandaAntrean = '';
      } else if (e.jenis === 'terlayani') {
        bunyi('kaching');
        koinKeKas(e.nilai);
        tandaAntrean = ''; tandaEtalase = '';
      } else if (e.jenis === 'pergi') {
        bunyi('pergi');
        beriPetunjuk(e.sebab === 'kesabaran'
          ? 'Seorang pelanggan pergi — kesabarannya habis.'
          : 'Seorang pelanggan pergi — antrean terlalu penuh.');
        if (e.pelangganId === targetId) { targetId = null; piring.clear(); }
        tandaAntrean = ''; tandaEtalase = '';
      } else if (e.jenis === 'batch-matang') {
        bunyi('matang');
        beriPetunjuk(`${MENU_BY_ID[e.menuId].nama} matang — ${e.porsi} porsi masuk etalase.`);
        tandaEtalase = ''; tandaDapur = '';
      } else if (e.jenis === 'hari-tutup') {
        selesaikanHari();
      }
    }
  }

  let frameTerakhir = performance.now();
  function frame(sekarangMs: number): void {
    requestAnimationFrame(frame);
    const dtMs = sekarangMs - frameTerakhir;
    frameTerakhir = sekarangMs;
    statistik.catat(dtMs);
    if (fase !== 'buka') return;
    const hasil = loop.maju(sekarangMs);
    for (let i = 0; i < hasil.langkah && fase === 'buka'; i++) {
      tanganiEvents(langkahHari(hari));
    }
    if (hasil.langkah > 0) segarkanSemua();
  }

  document.addEventListener('keydown', (ev) => {
    if (!panggung.isConnected) return;
    const target = ev.target as HTMLElement;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
    if (ev.key === 'Escape') {
      if (layar.jumlah > 0 && fase !== 'laporan') {
        if (layar.atas?.querySelector('[data-meta-panel]')) tutupMeta();
        else if (fase === 'jeda' && layar.jumlah === 1) {
          // Esc dari panel jeda = lanjut; menutup panel saja
          // meninggalkan fase jeda tanpa jalan keluar mouse.
          layar.tutup();
          lanjutDariJeda();
        } else layar.tutup();
      } else if (fase === 'buka') jedaPermainan();
      return;
    }
    if (layar.jumlah > 0) return;
    if (ev.key === ' ' && target?.tagName !== 'BUTTON') {
      ev.preventDefault();
      if (fase === 'buka') jedaPermainan();
      else if (fase === 'jeda') lanjutDariJeda();
    } else if (ev.key === 'Enter' && target?.tagName !== 'BUTTON') {
      ev.preventDefault();
      aksiUtama();
    } else if (/^[1-9]$/.test(ev.key) && fase === 'buka') {
      const id = daftarNampan()[Number(ev.key) - 1];
      const kartu = nampanGrid.querySelector<HTMLElement>(`[data-menu="${id}"]`);
      if (id && kartu) ketukNampan(id, kartu);
    } else if ((ev.key === 'm' || ev.key === 'M') && fase === 'buka') {
      // Paritas keyboard: masak item pesanan target yang habis,
      // atau stok terendah di etalase.
      const target = targetPelanggan();
      const habis = target?.pesanan.find((id) => (hari.stok[id] ?? 0) <= 0);
      const rendah = [...hari.menuHariIni, 'nasi-putih', 'es-teh-manis']
        .filter((id) => hari.menuTerbuka.includes(id))
        .sort((a, b) => (hari.stok[a] ?? 0) - (hari.stok[b] ?? 0))[0];
      const id = habis ?? rendah;
      if (id) masak(id);
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      tulisPenandaDarurat(localStorage, ID_GAME_WARUNG, Date.now());
      if (fase === 'buka') jedaPermainan();
    } else audio.saatTerlihat();
  });

  // --- Muat save + sync ---
  void (async () => {
    const { store, pesan } = await bukaStoreSave();
    if (pesan) catatan.textContent = pesan;
    pengelola = buatPengelolaWarung(store, idPerangkat(localStorage));
    const muat = await pengelola.muat();
    let adaSave = false;
    let lastSeenMs = bacaPenandaDarurat(localStorage, ID_GAME_WARUNG) ?? 0;
    if ((muat.status === 'ok' || muat.status === 'pulih-dari-cadangan') && muat.data) {
      const normal = normalisasiDataWarung(muat.data);
      if (normal) {
        data = normal;
        meta = metaDariData(data);
        adaSave = true;
        lastSeenMs = Math.max(lastSeenMs, muat.envelope.lastSeenMs);
      }
      if (muat.pesan) catatan.textContent = muat.pesan;
    } else if (muat.status === 'versi-lebih-baru' || muat.status === 'rusak') {
      catatan.textContent = muat.pesan;
    }
    gerak = gerakAwal({
      kurangiGerak: data.pengaturan.gerak === 'kurangi',
      kurangiGuncangan: false,
    });
    audio.ubahSetting({ sfx: data.pengaturan.sfx });
    siapkanPagi();
    segarkanSplash();
    selesaikanSiap();

    klienSync = new KlienSync<DataWarung>({
      gameId: ID_GAME_WARUNG, versiKini: VERSI_SAVE_WARUNG, store,
      deviceId: idPerangkat(localStorage),
      ambilEnvelope: async () => {
        const berarti = meta.totalPelanggan > 0 || meta.hariKe > 1 || meta.totalOmzet > 0;
        if (!berarti || !pengelola) return null;
        // Blob sync menanggalkan nama warung (teks lokal saja,
        // spec §4.1); envelope dibuat tanpa menimpa save lokal
        // yang tetap membawa nama spanduk perangkat ini.
        data = dataDariMeta(meta, data.namaWarung, data.pengaturan);
        await pengelola.simpan(data);
        return buatEnvelope(ID_GAME_WARUNG, VERSI_SAVE_WARUNG,
          dataUntukSync(data), idPerangkat(localStorage), Date.now());
      },
      terapkanEnvelope: async (env) => {
        const hasil = normalisasiDataWarung(env.data);
        if (!hasil) throw new Error('Save tersinkron tidak dikenali sebagai progres Warung Tycoon.');
        data = gabungNamaLokal(hasil, data.namaWarung);
        meta = metaDariData(data);
        adaSave = true;
        lastSeenMs = env.lastSeenMs;
        await pengelola?.simpan(data);
        pilihanEvent = undefined;
        pilihanMenu = null;
        if (fase === 'pagi' || fase === 'laporan') siapkanPagi();
        else segarkanSemua();
      },
    });
    panelSync = pasangPanelSync({
      klien: klienSync,
      namaGame: 'Warung Tycoon',
      ringkasanLokal: async () =>
        `${data.namaWarung}: hari ke-${meta.hariKe}, kas ${formatRupiah(meta.kas)}, `
        + `${meta.totalPelanggan} pelanggan, reputasi ★ ${meta.reputasi.toFixed(1).replace('.', ',')}.`,
      salinCadanganLokal: async () => {
        if (!pengelola) throw new Error('Penyimpanan belum siap.');
        return eksporKode(await pengelola.simpan(data));
      },
      onBerubah: () => segarkanSemua(),
    });
    wadahSync.replaceChildren(panelSync.elemen);
    let konflikSync = false;
    if (petunjukMasuk(localStorage)) {
      const hasil = await klienSync.rekonsiliasi({ adaPetunjuk: true });
      panelSync.tampilkanHasil(hasil);
      konflikSync = hasil.jenis === 'konflik';
      if (hasil.jenis !== 'belum-masuk') {
        catatan.textContent = 'Progres tersimpan di perangkat ini dan tersinkron ke akunmu.';
      }
    }
    // Settle offline sesudah rekonsiliasi agar save cloud yang
    // lebih baru tidak tertimpa; konflik belum selesai = tunda.
    if (adaSave && !konflikSync && lastSeenMs > 0 && fase === 'pagi') {
      tampilkanSambutanOffline(lastSeenMs);
    }
  })();

  segarkanSemua();
  requestAnimationFrame(frame);

  // Pegangan bukti smoke headless: baca state + majukan sim
  // deterministik (tanpa UI pemain) untuk mencapai laporan hari.
  (window as unknown as Record<string, unknown>).__warung = {
    fase: () => fase,
    state: () => salinStateHari(hari),
    meta: () => JSON.parse(JSON.stringify(meta)) as MetaWarung,
    data: () => JSON.parse(JSON.stringify(data)) as DataWarung,
    audioLahir: () => audio.konteksLahir,
    statistik: () => statistik.ringkasan(),
    bukaMeta: (tab: TabMeta) => bukaMeta(tab),
    bukaKartuSkor: () => bukaKartuSkor(),
    // Simulasi kembali sesudah pergi N jam (bukti smoke sambutan).
    simulasiOffline: (jam: number) =>
      tampilkanSambutanOffline(Date.now() - jam * 3600_000),
    majukanDetik: (detik: number, sajikanOtomatis = true) => {
      const ticks = Math.round(detik * 10);
      for (let i = 0; i < ticks && fase === 'buka'; i++) {
        tanganiEvents(langkahHari(hari,
          sajikanOtomatis && hari.antrean.length && hari.cooldownSajiDetik <= 0
            ? { sajikan: true } : {}));
      }
      tandaAntrean = ''; tandaEtalase = ''; tandaDapur = '';
      if (fase === 'buka') segarkanSemua();
    },
  };
}
