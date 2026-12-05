# Spec: Notifikasi Selesai — V1

Module: notif (lihat spec/capability-map.md). Depends on: pwa-core, bg-jobs.

## Objective
Saat proses selesai dan pengguna tidak sedang melihat tool tsb, tampil
notifikasi sistem "proses selesai"; diklik, aplikasi fokus ke halaman tool
dengan hasil yang sudah menunggu (dari registry bg-jobs).

## Tech Stack
Notification API + ServiceWorkerRegistration.showNotification (dari sw.js
modul pwa-core). Handler notificationclick di sw.js: fokuskan client yang ada
dan navigasikan ke URL tool, atau openWindow bila tidak ada client.

## Commands
Build: npm run build. Uji: Chromium headless (CDP) dengan izin notifikasi
diberikan ke origin lokal.

## Project Structure
- src/components/ui/SiteNav.astro -> tombol lonceng (ikon SVG gambar sendiri,
  gaya ToolIcon) untuk opt-in/opt-out; state mencerminkan Notification.permission
  dan preferensi pengguna (localStorage satu kunci: fee.notif = on/off).
- src/lib/jobs/store.ts -> hook complete: bila izin granted + preferensi on +
  (document.hidden ATAU route saat ini bukan tool ybs) ->
  navigator.serviceWorker.ready.then(reg => reg.showNotification(...))
  dengan tag = jobId (notif tidak menumpuk duplikat), icon /icons/icon-192.png,
  data.url = /tools/<slug>/.
- public/sw.js -> notificationclick: clients.matchAll -> focus + navigate, else openWindow.

## Code Style
Judul notif: nama tool. Isi: ringkas faktual ("3 file selesai diproses — ketuk untuk melihat hasil").
Bahasa Indonesia, tanpa klaim berlebihan.

## Testing Strategy
- CDP: grant permission, mulai job, pindah tab/navigasi, tunggu selesai ->
  notifikasi tercatat tampil (getNotifications via SW registration).
- Klik notif (simulasi via CDP/SW event) -> window fokus di URL tool, hasil tampil.
- Kasus negatif: izin ditolak -> tidak ada prompt ulang, tidak ada error;
  pengguna sedang membuka tool ybs & tab aktif -> tidak ada notifikasi.

## Boundaries
- Always: izin hanya diminta dari gestur pengguna (klik tombol lonceng);
  penolakan dihormati diam-diam.
- Ask first: notifikasi untuk kejadian selain job selesai (promo/pengumuman = tidak).
- Never: notifikasi saat tab ditutup total dijanjikan bisa — secara fisik SW
  tidak dapat membangunkan proses yang sudah mati; spek tidak mengklaim itu.

## Success Criteria
1. Opt-in/opt-out berfungsi; state tombol konsisten antar halaman & kunjungan.
2. Job selesai saat pengguna di halaman lain/tab tidak aktif -> tepat satu notifikasi.
3. Klik notifikasi memfokuskan aplikasi di halaman tool dengan hasil terpasang.
4. Tidak ada notifikasi bila pengguna sedang melihat tool yang selesai tsb.
5. Tanpa izin, semua fungsi lain tidak terganggu; build lolos.

## Out of Scope (Deferred)
- Push notification server (mustahil & dilarang oleh arsitektur zero-backend).
- Notifikasi progress berkala (hanya selesai/gagal).

## Open Questions
- Bunyi/vibrasi notif mengikuti default sistem; tidak dikustomisasi di V1. OK?
