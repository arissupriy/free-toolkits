// Notifikasi penyelesaian generik (delta 10-13 Kategori 10).
//
// Diekstrak dari maybeNotifyDone di src/lib/jobs/store.ts (pola F13
// konsep Kategori 10 / SPEC-notif.md) agar bg-jobs dan tool lain
// (pertama: #141 Pomodoro) berbagi SATU gerbang yang identik:
//   - preferensi pengguna localStorage 'free.notif' === 'on'
//   - Notification tersedia dan permission === 'granted'
//   - navigator.serviceWorker tersedia; pengiriman lewat
//     serviceWorker.ready → reg.showNotification(...)
//   - semua kegagalan ditelan (try/catch + .catch) — notifikasi yang
//     gagal tidak pernah mengganggu fitur pemanggil.
// Izin TIDAK PERNAH diminta di sini: permintaan permission hanya
// boleh berasal dari klik eksplisit pengguna pada kontrol opt-in
// (bell nav / kontrol notifikasi tool), mengikuti pola situs.
//
// Supresi kontekstual (mis. bg-jobs menekan notifikasi saat pengguna
// sedang melihat halaman tool ybs) adalah keputusan pemanggil dan
// tetap berada di pemanggil — modul ini murni gerbang + pengiriman.

export interface NotifyCompletionOptions {
  title: string;
  body: string;
  /** Tag notifikasi (pengiriman dengan tag sama saling menggantikan). */
  tag: string;
  /** Path tujuan saat notifikasi diketuk, mis. '/tools/<slug>/'. */
  path: string;
}

export function notifyCompletion({ title, body, tag, path }: NotifyCompletionOptions): void {
  try {
    if (localStorage.getItem('free.notif') !== 'on') return;
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    if (!('serviceWorker' in navigator)) return;
    void navigator.serviceWorker.ready.then((reg) => reg.showNotification(title, {
      body,
      icon: '/icons/icon-192.png',
      tag,
      data: { url: path },
    })).catch(() => { /* notifikasi gagal tidak boleh mengganggu pemanggil */ });
  } catch { /* abaikan */ }
}
