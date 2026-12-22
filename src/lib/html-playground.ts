// html-playground (Wave E): perakit dokumen pratinjau murni.
// Keamanan: pratinjau hidup di iframe sandbox="allow-scripts"
// TANPA allow-same-origin (origin buram/opaque) + srcdoc.
// Probe CSP 2026-12-17 (CSP situs persis, Chromium headless):
// skrip inline jalan; origin "null"; akses parent & localStorage
// SecurityError; fetch eksternal diblokir CSP warisan induk
// (connect-src 'self' blob: data:); eval/new Function EvalError
// (script-src tanpa 'unsafe-eval'). CSP situs TIDAK dilonggarkan.

export interface KodePlayground { html: string; css: string; js: string }

/** Cegah penutup tag di dalam kode pengguna memecah dokumen srcdoc. */
export function amankanPenutup(kode: string, tag: 'script' | 'style'): string {
  return kode.replace(new RegExp(`</${tag}`, 'gi'), `<\\/${tag}`);
}

// Shim konsol: diteruskan ke induk via postMessage. Induk WAJIB
// memvalidasi event.source === iframe.contentWindow.
export function shimKonsol(locale: 'id' | 'en' = 'id'): string {
  const baris = locale === 'en' ? 'line' : 'baris';
  const ditolak = locale === 'en' ? 'Promise rejected: ' : 'Promise ditolak: ';
  return `<script>
(function(){
  var kirim=function(jenis,args){
    try{parent.postMessage({sumber:'ftk-playground',jenis:jenis,
      teks:[].map.call(args,function(a){
        if(typeof a==='string')return a;
        try{return JSON.stringify(a)}catch(e){return String(a)}
      }).join(' ')},'*')}catch(e){}
  };
  ['log','info','warn','error'].forEach(function(j){
    var asli=console[j];
    console[j]=function(){kirim(j,arguments);asli.apply(console,arguments)};
  });
  addEventListener('error',function(e){
    kirim('error',[e.message+' (${baris} '+(e.lineno||'?')+')']);
  });
  addEventListener('unhandledrejection',function(e){
    kirim('error',['${ditolak}'+String(e.reason&&e.reason.message||e.reason)]);
  });
})();
<\/script>`;
}
export const SHIM_KONSOL = shimKonsol();

export function bangunDokumen(kode: KodePlayground, locale: 'id' | 'en' = 'id'): string {
  return `<!doctype html>\n<html lang="${locale}">\n<head>\n<meta charset="utf-8">\n`
    + '<meta name="viewport" content="width=device-width, initial-scale=1">\n'
    + `<style>\n${amankanPenutup(kode.css, 'style')}\n</style>\n</head>\n<body>\n`
    + `${kode.html}\n${shimKonsol(locale)}\n<script>\n${amankanPenutup(kode.js, 'script')}\n<\/script>\n</body>\n</html>`;
}

export interface PresetPlayground extends KodePlayground { nama: string; ikon: string }

export const PRESET: PresetPlayground[] = [
  {
    nama: 'Kartu interaktif', ikon: '▣',
    html: '<main class="kartu">\n  <h1>Halo, dunia!</h1>\n  <p>Klik tombolnya — penghitung ini jalan di sandbox.</p>\n  <button id="tombol">Diklik 0 kali</button>\n</main>',
    css: 'body{font-family:system-ui;margin:0;min-height:100vh;display:grid;place-items:center;background:linear-gradient(135deg,#dbeafe,#fce7f3)}\n.kartu{background:#fff;padding:2rem;border-radius:20px;box-shadow:0 20px 50px rgba(0,0,0,.15);text-align:center;max-width:320px}\nbutton{background:#2563eb;color:#fff;border:0;padding:.8rem 1.4rem;border-radius:999px;font-size:1rem;cursor:pointer}\nbutton:active{transform:scale(.96)}',
    js: "let n = 0;\nconst tombol = document.getElementById('tombol');\ntombol.addEventListener('click', () => {\n  n++;\n  tombol.textContent = `Diklik ${n} kali`;\n  console.log('klik ke-', n);\n});\nconsole.log('Playground siap.');",
  },
  {
    nama: 'Animasi CSS', ikon: '◐',
    html: '<div class="panggung">\n  <div class="bola"></div>\n  <p>Bola memantul murni CSS</p>\n</div>',
    css: 'body{font-family:system-ui;margin:0;background:#0f172a;color:#e2e8f0}\n.panggung{height:100vh;display:grid;place-items:center;align-content:center;gap:1rem}\n.bola{width:90px;height:90px;border-radius:50%;background:radial-gradient(circle at 32% 30%,#fda4af,#e11d48);animation:pantul 1s ease-in-out infinite alternate}\n@keyframes pantul{from{transform:translateY(-70px)}to{transform:translateY(50px) scale(1.08,.88)}}',
    js: "console.log('Tidak ada JS di preset ini — animasinya CSS.');",
  },
  {
    nama: 'Daftar tugas', ikon: '☑',
    html: '<main>\n  <h1>Daftar tugas</h1>\n  <form id="form"><input id="masukan" placeholder="Tugas baru…" autocomplete="off"><button>Tambah</button></form>\n  <ul id="daftar"></ul>\n</main>',
    css: 'body{font-family:system-ui;margin:2rem auto;max-width:420px;padding:0 1rem}\nform{display:flex;gap:.5rem}input{flex:1;padding:.7rem;border:1.5px solid #cbd5e1;border-radius:10px}button{padding:.7rem 1rem;border:0;border-radius:10px;background:#16a34a;color:#fff;cursor:pointer}\nli{margin:.5rem 0;cursor:pointer}li.selesai{text-decoration:line-through;opacity:.55}',
    js: "const daftar = document.getElementById('daftar');\ndocument.getElementById('form').addEventListener('submit', (e) => {\n  e.preventDefault();\n  const teks = document.getElementById('masukan').value.trim();\n  if (!teks) return;\n  const li = document.createElement('li');\n  li.textContent = teks;\n  li.title = 'Klik untuk tandai selesai';\n  li.addEventListener('click', () => li.classList.toggle('selesai'));\n  daftar.append(li);\n  e.target.reset();\n});",
  },
  {
    nama: 'Kanvas gambar', ikon: '✎',
    html: '<canvas id="kanvas" width="640" height="400"></canvas>\n<p>Gerakkan pointer di atas kanvas.</p>',
    css: 'body{font-family:system-ui;margin:1rem;background:#111827;color:#f9fafb;text-align:center}\ncanvas{background:#1f2937;border-radius:14px;max-width:100%;touch-action:none}',
    js: "const c = document.getElementById('kanvas');\nconst x = c.getContext('2d');\nlet hue = 0;\nc.addEventListener('pointermove', (e) => {\n  const r = c.getBoundingClientRect();\n  const px = (e.clientX - r.left) * c.width / r.width;\n  const py = (e.clientY - r.top) * c.height / r.height;\n  x.fillStyle = `hsl(${hue++ % 360} 90% 65%)`;\n  x.beginPath(); x.arc(px, py, 14, 0, 7); x.fill();\n});",
  },
];

// Preset EN sejajar PRESET (nama + isi contoh Inggris).
export const PRESET_EN: PresetPlayground[] = [
  {
    nama: 'Interactive card', ikon: '▣',
    html: '<main class="card">\n  <h1>Hello, world!</h1>\n  <p>Click the button — this counter runs in the sandbox.</p>\n  <button id="btn">Clicked 0 times</button>\n</main>',
    css: 'body{font-family:system-ui;margin:0;min-height:100vh;display:grid;place-items:center;background:linear-gradient(135deg,#dbeafe,#fce7f3)}\n.card{background:#fff;padding:2rem;border-radius:20px;box-shadow:0 20px 50px rgba(0,0,0,.15);text-align:center;max-width:320px}\nbutton{background:#2563eb;color:#fff;border:0;padding:.8rem 1.4rem;border-radius:999px;font-size:1rem;cursor:pointer}\nbutton:active{transform:scale(.96)}',
    js: "let n = 0;\nconst btn = document.getElementById('btn');\nbtn.addEventListener('click', () => {\n  n++;\n  btn.textContent = `Clicked ${n} times`;\n  console.log('click #', n);\n});\nconsole.log('Playground ready.');",
  },
  {
    nama: 'CSS animation', ikon: '◐',
    html: '<div class="stage">\n  <div class="ball"></div>\n  <p>A pure-CSS bouncing ball</p>\n</div>',
    css: 'body{font-family:system-ui;margin:0;background:#0f172a;color:#e2e8f0}\n.stage{height:100vh;display:grid;place-items:center;align-content:center;gap:1rem}\n.ball{width:90px;height:90px;border-radius:50%;background:radial-gradient(circle at 32% 30%,#fda4af,#e11d48);animation:bounce 1s ease-in-out infinite alternate}\n@keyframes bounce{from{transform:translateY(-70px)}to{transform:translateY(50px) scale(1.08,.88)}}',
    js: "console.log('No JS in this preset — the animation is CSS.');",
  },
  {
    nama: 'Task list', ikon: '☑',
    html: '<main>\n  <h1>Task list</h1>\n  <form id="form"><input id="entry" placeholder="New task…" autocomplete="off"><button>Add</button></form>\n  <ul id="list"></ul>\n</main>',
    css: 'body{font-family:system-ui;margin:2rem auto;max-width:420px;padding:0 1rem}\nform{display:flex;gap:.5rem}input{flex:1;padding:.7rem;border:1.5px solid #cbd5e1;border-radius:10px}button{padding:.7rem 1rem;border:0;border-radius:10px;background:#16a34a;color:#fff;cursor:pointer}\nli{margin:.5rem 0;cursor:pointer}li.done{text-decoration:line-through;opacity:.55}',
    js: "const list = document.getElementById('list');\ndocument.getElementById('form').addEventListener('submit', (e) => {\n  e.preventDefault();\n  const text = document.getElementById('entry').value.trim();\n  if (!text) return;\n  const li = document.createElement('li');\n  li.textContent = text;\n  li.title = 'Click to mark done';\n  li.addEventListener('click', () => li.classList.toggle('done'));\n  list.append(li);\n  e.target.reset();\n});",
  },
  {
    nama: 'Drawing canvas', ikon: '✎',
    html: '<canvas id="canvas" width="640" height="400"></canvas>\n<p>Move your pointer over the canvas.</p>',
    css: 'body{font-family:system-ui;margin:1rem;background:#111827;color:#f9fafb;text-align:center}\ncanvas{background:#1f2937;border-radius:14px;max-width:100%;touch-action:none}',
    js: "const c = document.getElementById('canvas');\nconst x = c.getContext('2d');\nlet hue = 0;\nc.addEventListener('pointermove', (e) => {\n  const r = c.getBoundingClientRect();\n  const px = (e.clientX - r.left) * c.width / r.width;\n  const py = (e.clientY - r.top) * c.height / r.height;\n  x.fillStyle = `hsl(${hue++ % 360} 90% 65%)`;\n  x.beginPath(); x.arc(px, py, 14, 0, 7); x.fill();\n});",
  },
];

/** Kode <-> hash URL untuk berbagi tautan (tanpa server). */
export function kodeKeHash(kode: KodePlayground): string {
  const bytes = new TextEncoder().encode(JSON.stringify(kode));
  let bin = '';
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}
export function hashKeKode(hash: string): KodePlayground | null {
  try {
    const b64 = hash.replaceAll('-', '+').replaceAll('_', '/');
    const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const obj = JSON.parse(new TextDecoder().decode(bytes));
    if (typeof obj?.html === 'string' && typeof obj?.css === 'string' && typeof obj?.js === 'string') {
      return { html: obj.html.slice(0, 200_000), css: obj.css.slice(0, 200_000), js: obj.js.slice(0, 200_000) };
    }
  } catch { /* hash rusak: abaikan */ }
  return null;
}
