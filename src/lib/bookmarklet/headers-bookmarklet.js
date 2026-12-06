// Bookmarklet "Salin Header Halaman Ini" — free-toolkits (#151).
//
// CARA KERJA: bookmarklet berjalan di origin halaman yang sedang dikunjungi
// pengguna, jadi fetch(location.href) adalah SAME-ORIGIN dan response.headers
// BISA dibaca (tanpa CORS). Hanya bekerja di halaman yang sedang dibuka —
// TIDAK bisa membaca header situs lain. GET dipakai (bukan HEAD) karena
// sebagian server mengembalikan header berbeda untuk HEAD.
//
// PRIVASI: tidak mengirim apa pun ke mana pun. Header hanya disalin ke
// clipboard, lalu halaman tool #151 dibuka agar pengguna menempelkannya
// sendiri (aksi pengguna). Tidak ada pencatatan ke konsol, tidak ada
// cookies di output (header Set-Cookie memang tidak pernah terlihat oleh JS).
//
// Placeholder __SITE__ diganti saat render oleh HeadersAuditTool.astro
// (src/lib/site.ts) — file ini sendiri tidak mengandung URL absolut.
(async function () {
  var TOOL_URL = '__SITE__/tools/headers-audit/?source=bookmarklet';

  function gagal(pesan) {
    alert(
      'Bookmarklet free-toolkits: ' + pesan +
      '\n\nCara manual: di halaman ini buka DevTools \u2192 Network \u2192 klik request utama \u2192 Response Headers \u2192 salin, lalu tempel di tool HTTP Security Headers Auditor.'
    );
  }

  var res;
  try {
    // credentials 'same-origin': header harus sama dengan yang diterima
    // browser pengguna saat memuat halaman (tanpa mengirim kredensial
    // ke pihak lain — ini request ke origin halaman itu sendiri).
    res = await fetch(location.href, { credentials: 'same-origin' });
  } catch (e) {
    gagal('tidak bisa mengambil header halaman ini (' + (e && e.message ? e.message : 'fetch gagal') + ').');
    return;
  }

  var lines = [];
  res.headers.forEach(function (value, name) {
    lines.push(name + ': ' + value);
  });
  var text = lines.join('\n');
  if (!text) {
    gagal('server tidak mengembalikan header yang bisa dibaca.');
    return;
  }

  var disalin = false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      disalin = true;
    }
  } catch (e) {
    // jatuh ke fallback textarea di bawah
  }

  if (!disalin) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      disalin = document.execCommand('copy');
      document.body.removeChild(ta);
    } catch (e) {
      disalin = false;
    }
  }

  if (!disalin) {
    // Terakhir: minta pengguna menyalin sendiri lewat prompt.
    var manual = window.prompt(
      'Salin header di bawah ini (Ctrl+C / Cmd+C), lalu tempel di tool HTTP Security Headers Auditor:',
      text
    );
    if (manual === null) return; // pengguna membatalkan
  }

  window.open(TOOL_URL, '_blank');
})();
