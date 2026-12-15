// Art direction Warung Tycoon (spec §4.1/§4.4): vektor SVG buatan
// sendiri, nol berkas gambar. Etalase kaca warteg: nampan logam
// bergradien, lauk berwarna di atas daun pisang/kertas bungkus,
// uap CSS di controller. Tiap menu punya siluet + palet sendiri
// (telur balado merah mengkilap, rendang cokelat pekat, es teh
// amber beres) agar terbaca sekilas di antrean puncak; pelanggan
// lima arketipe segmen dengan ekspresi sabar/gelisah/kesal —
// kesabaran tidak hanya warna. Semua fungsi murni string SVG.

import { MENU_BY_ID, type SegmenId } from './warung-rules.ts';

const tray = (id: string, isi: string, alas = '#166534'): string => `
<svg viewBox="0 0 96 72" role="img" aria-hidden="true" focusable="false">
<defs><linearGradient id="wt-${id}" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#e7e5e4"/><stop offset=".55" stop-color="#a8a29e"/>
<stop offset="1" stop-color="#78716c"/></linearGradient></defs>
<ellipse cx="48" cy="63" rx="40" ry="6" fill="rgba(0,0,0,.28)"/>
<rect x="7" y="18" width="82" height="44" rx="9" fill="url(#wt-${id})"/>
<rect x="11" y="22" width="74" height="36" rx="7" fill="${alas}"/>
<path d="M11 40 Q48 30 85 40 L85 51 Q48 60 11 51 Z" fill="rgba(255,255,255,.10)"/>
${isi}
<rect x="7" y="18" width="82" height="7" rx="3.5" fill="rgba(255,255,255,.35)"/>
</svg>`;

const bulat = (cx: number, cy: number, r: number, fill: string, ekstra = '') =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" ${ekstra}/>`;
const kilau = (cx: number, cy: number, rx = 5, ry = 2.4) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="rgba(255,255,255,.5)" transform="rotate(-18 ${cx} ${cy})"/>`;
const cabai = (x: number, y: number, putar = 0) =>
  `<path d="M0 0 Q7 -3 13 1 Q7 5 1 4 Q-2 2 0 0Z" fill="#dc2626" transform="translate(${x} ${y}) rotate(${putar})"/>
   <path d="M0 0 q-3 -3 -5 -2" stroke="#16a34a" stroke-width="2" fill="none" stroke-linecap="round" transform="translate(${x} ${y}) rotate(${putar})"/>`;
const daun = (x: number, y: number, putar = 0, warna = '#22c55e') =>
  `<path d="M0 0 Q8 -7 17 -3 Q10 5 0 0Z" fill="${warna}" transform="translate(${x} ${y}) rotate(${putar})"/>`;
const kubus = (x: number, y: number, s: number, fill: string, putar = 0) =>
  `<rect x="${x}" y="${y}" width="${s}" height="${s * 0.78}" rx="3" fill="${fill}" transform="rotate(${putar} ${x + s / 2} ${y + s / 2})"/>`;
const mangkuk = (kuah: string, isi: string, badan = '#f8fafc') => `
<ellipse cx="48" cy="62" rx="34" ry="5" fill="rgba(0,0,0,.25)"/>
<path d="M14 30 h68 q-3 26 -22 31 h-24 q-19 -5 -22 -31Z" fill="${badan}"/>
<path d="M14 30 h68 q-1 8 -5 13 h-58 q-4 -5 -5 -13Z" fill="rgba(0,0,0,.08)"/>
<ellipse cx="48" cy="30" rx="34" ry="8" fill="${kuah}"/>
${isi}
<path d="M20 44 q4 10 12 14" stroke="rgba(255,255,255,.65)" stroke-width="3" fill="none" stroke-linecap="round"/>`;
const gelas = (isiWarna: string, ekstra: string, sedotan = '#dc2626') => `
<ellipse cx="48" cy="64" rx="24" ry="4.5" fill="rgba(0,0,0,.25)"/>
<path d="M56 6 L50 30" stroke="${sedotan}" stroke-width="5" stroke-linecap="round"/>
<path d="M30 22 h36 l-4 40 h-28 Z" fill="rgba(224,242,254,.55)"/>
<path d="M32.5 30 h31 l-3.2 30 h-24.6 Z" fill="${isiWarna}"/>
${ekstra}
<path d="M35 26 l3 32" stroke="rgba(255,255,255,.55)" stroke-width="3.5" stroke-linecap="round"/>`;
const esBatu = (x: number, y: number, s = 10, putar = 12) =>
  `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="2.5" fill="rgba(255,255,255,.75)" transform="rotate(${putar} ${x + s / 2} ${y + s / 2})"/>`;
const ikan = (badan: string, sirip: string, panjang = 62) => `
<path d="M${48 - panjang / 2} 42 Q40 24 62 30 Q78 34 ${48 + panjang / 2} 42 Q78 50 62 55 Q40 60 ${48 - panjang / 2} 42Z" fill="${badan}"/>
<path d="M${48 - panjang / 2} 42 l-11 -9 q2 9 0 18Z" fill="${sirip}"/>
<path d="M44 31 q7 -8 15 -6 q-4 6 -9 8Z" fill="${sirip}"/>
<path d="M52 48 q7 7 14 6 q-5 -7 -11 -8Z" fill="${sirip}"/>
${bulat(68, 39, 3.2, '#1c1917')}${bulat(69.2, 37.8, 1.1, '#fff')}
<path d="M60 34 q5 8 0 17 M50 33 q5 9 0 18" stroke="rgba(0,0,0,.22)" stroke-width="2.4" fill="none"/>
${kilau(46, 36, 9, 3)}`;
const pahaAyam = (x: number, y: number, kulit: string, putar = 0) => `
<g transform="translate(${x} ${y}) rotate(${putar})">
<path d="M4 22 Q-6 4 8 -4 Q24 -8 27 6 Q29 20 16 25 Q8 27 4 22Z" fill="${kulit}"/>
<path d="M14 24 l4 12" stroke="#fef3c7" stroke-width="6" stroke-linecap="round"/>
${bulat(19, 39, 4.6, '#fef3c7')}${bulat(13, 40, 4, '#fef3c7')}
${kilau(9, 4, 7, 3)}</g>`;
const mi = (warna: string, ekstra: string) => tray('mi', `
<path d="M22 46 q6 -14 16 -8 q12 7 22 -2 q10 -8 16 4 q-4 12 -18 13 q-24 2 -36 -7Z" fill="${warna}"/>
<path d="M28 42 q8 -8 16 -2 M42 48 q10 -7 20 -2 M34 36 q9 -5 18 0" stroke="rgba(120,53,15,.45)" stroke-width="2.6" fill="none" stroke-linecap="round"/>
${ekstra}`);

const ISI_MENU: Record<string, () => string> = {
  'nasi-putih': () => tray('nasi', `
    <path d="M24 54 Q26 30 48 27 Q70 30 72 54 Q48 60 24 54Z" fill="#fffdf5"/>
    <path d="M32 42 q4 -8 10 -9 M48 34 q6 1 9 7 M40 50 q8 3 16 0" stroke="#e7e0c8" stroke-width="3" fill="none" stroke-linecap="round"/>
    ${kilau(40, 34, 8, 3)}${daun(58, 48, -14)}`),
  'telur-balado': () => tray('telur', `
    <ellipse cx="48" cy="44" rx="33" ry="14" fill="#b91c1c"/>
    <ellipse cx="48" cy="41" rx="30" ry="12" fill="#dc2626"/>
    ${[30, 48, 66].map((x, i) => `
      <ellipse cx="${x}" cy="${40 + (i % 2) * 7}" rx="11" ry="9" fill="#fff7ed"/>
      ${bulat(x, 40 + (i % 2) * 7, 5, '#f59e0b')}${kilau(x - 3, 36 + (i % 2) * 7, 4, 2)}`).join('')}
    ${cabai(24, 52, -12)}${cabai(62, 30, 18)}`, '#7f1d1d'),
  'orek-tempe': () => tray('tempe', `
    ${[[24, 30, -8], [42, 26, 10], [60, 30, -14], [32, 42, 16], [52, 44, -6], [68, 43, 8]]
      .map(([x, y, r]) => kubus(x, y, 17, '#b45309', r)).join('')}
    ${[[30, 36], [50, 33], [66, 38], [42, 49], [60, 50]].map(([x, y]) => bulat(x, y, 2.2, '#fde68a')).join('')}
    ${cabai(38, 28, 24)}${kilau(48, 34, 10, 3)}`, '#451a03'),
  'sayur-lodeh': () => mangkuk('#f59e0b', `
    ${kubus(30, 24, 12, '#fef3c7', -10)}${kubus(52, 22, 12, '#fde68a', 14)}
    <path d="M38 34 q10 -8 20 -2" stroke="#16a34a" stroke-width="5" fill="none" stroke-linecap="round"/>
    ${bulat(44, 29, 4, '#dc2626')}${bulat(62, 31, 3.4, '#dc2626')}${kilau(38, 27, 7, 2.4)}`),
  'es-teh-manis': () => gelas('#b45309', `${esBatu(38, 34, 11, 14)}${esBatu(50, 42, 10, -16)}${esBatu(42, 50, 9, 24)}`),
  kerupuk: () => tray('kerupuk', `
    ${[[34, 40], [52, 34], [64, 46], [42, 50]].map(([x, y]) => `
      <path d="M${x - 13} ${y} q4 -11 13 -10 q10 1 12 10 q-2 10 -12 11 q-11 0 -13 -11Z" fill="#fef3c7"/>
      <path d="M${x - 8} ${y} q8 -6 16 0 M${x} ${y - 7} q1 8 0 14" stroke="#f59e0b" stroke-width="2" fill="none" opacity=".65"/>`).join('')}`, '#92400e'),
  'sambal-lalapan': () => `
    <ellipse cx="48" cy="62" rx="32" ry="5" fill="rgba(0,0,0,.25)"/>
    <path d="M18 34 h60 q-4 22 -20 27 h-20 q-16 -5 -20 -27Z" fill="#44403c"/>
    <ellipse cx="48" cy="34" rx="30" ry="8" fill="#292524"/>
    <ellipse cx="48" cy="33" rx="24" ry="6.5" fill="#dc2626"/>
    ${bulat(38, 32, 2.4, '#fca5a5')}${bulat(52, 35, 2.2, '#fca5a5')}${bulat(60, 31, 2, '#fecaca')}
    <path d="M62 12 l-12 16" stroke="#78716c" stroke-width="9" stroke-linecap="round"/>
    ${daun(16, 50, -20)}${daun(66, 52, 160, '#16a34a')}`,
  'pisang-goreng': () => tray('pisang', `
    ${[[26, 44, -24], [46, 38, 8], [64, 46, 30]].map(([x, y, r]) => `
      <path d="M-16 6 Q-8 -10 12 -8 Q20 2 8 10 Q-8 14 -16 6Z" fill="#f59e0b" transform="translate(${x} ${y}) rotate(${r})"/>
      <path d="M-10 2 Q2 -6 12 -3" stroke="#b45309" stroke-width="3" fill="none" transform="translate(${x} ${y}) rotate(${r})"/>`).join('')}`, '#713f12'),
  'kopi-tubruk': () => `
    <ellipse cx="48" cy="63" rx="30" ry="5" fill="rgba(0,0,0,.25)"/>
    <path d="M24 28 h44 l-5 32 h-34Z" fill="rgba(224,242,254,.6)"/>
    <path d="M26.5 38 h39 l-3.6 20 h-31.8Z" fill="#292524"/>
    <ellipse cx="46" cy="38" rx="19.5" ry="4" fill="#44403c"/>
    <path d="M38 20 q-5 -7 0 -13 M52 20 q-5 -7 0 -13" stroke="rgba(255,247,232,.75)" stroke-width="3.4" fill="none" stroke-linecap="round"/>
    ${bulat(40, 37, 2, '#a8a29e')}${bulat(52, 39, 1.7, '#a8a29e')}`,
  'ayam-goreng': () => tray('ayam', `${pahaAyam(26, 26, '#d97706', -18)}${pahaAyam(54, 22, '#b45309', 16)}`, '#451a03'),
  'ikan-kembung': () => tray('kembung', ikan('#94a3b8', '#64748b'), '#164e63'),
  'rendang-sapi': () => tray('rendang', `
    <ellipse cx="48" cy="45" rx="33" ry="14" fill="#451a03"/>
    ${[[24, 32, -10], [43, 27, 12], [61, 33, -16], [34, 44, 8], [54, 45, -8]]
      .map(([x, y, r]) => kubus(x, y, 18, '#78350f', r)).join('')}
    ${cabai(30, 50, -8)}${cabai(60, 28, 22)}${kilau(48, 34, 11, 3)}`, '#292524'),
  perkedel: () => tray('perkedel', `
    ${[[32, 40], [52, 34], [64, 48], [42, 51]].map(([x, y]) => `
      <ellipse cx="${x}" cy="${y}" rx="13" ry="9" fill="#d97706"/>
      <ellipse cx="${x - 3}" cy="${y - 3}" rx="7" ry="4" fill="#f59e0b"/>`).join('')}
    ${daun(56, 42, -18)}`, '#713f12'),
  'tahu-isi': () => tray('tahu', `
    ${[[28, 46, -14], [50, 38, 6], [66, 50, 22]].map(([x, y, r]) => `
      <path d="M-14 10 L0 -14 L15 10 Q0 16 -14 10Z" fill="#f59e0b" transform="translate(${x} ${y}) rotate(${r})"/>
      <path d="M-7 4 q7 -6 14 0" stroke="#16a34a" stroke-width="3.4" fill="none" transform="translate(${x} ${y}) rotate(${r})"/>`).join('')}`, '#713f12'),
  'gorengan-campur': () => tray('gorengan', `
    ${bulat(32, 42, 12, '#d97706')}${bulat(52, 35, 11, '#f59e0b')}${bulat(64, 49, 10, '#b45309')}
    ${kilau(28, 37, 5, 2.4)}${kilau(49, 31, 5, 2.4)}${daun(40, 50, -24)}`, '#713f12'),
  capcay: () => tray('capcay', `
    ${bulat(32, 40, 8, '#22c55e')}${bulat(48, 34, 9, '#16a34a')}${bulat(63, 43, 8, '#4ade80')}
    ${kubus(38, 44, 11, '#f97316', 18)}${kubus(55, 47, 11, '#fef3c7', -12)}
    <path d="M26 50 q22 -10 44 0" stroke="#fbbf24" stroke-width="4" fill="none" stroke-linecap="round"/>`, '#14532d'),
  'terong-balado': () => tray('terong', `
    <ellipse cx="48" cy="45" rx="33" ry="14" fill="#b91c1c"/>
    ${[[30, 42, -24], [48, 38, 4], [65, 45, 26]].map(([x, y, r]) => `
      <path d="M-16 4 Q-8 -8 12 -6 Q19 3 8 9 Q-9 12 -16 4Z" fill="#7e22ce" transform="translate(${x} ${y}) rotate(${r})"/>
      <path d="M-10 1 Q2 -4 11 -2" stroke="#c084fc" stroke-width="3" fill="none" transform="translate(${x} ${y}) rotate(${r})"/>`).join('')}
    ${cabai(40, 52, -16)}`, '#581c87'),
  'mi-goreng': () => mi('#f59e0b', `${daun(30, 34, -20)}${cabai(58, 30, 14)}${bulat(66, 46, 5, '#dc2626')}`),
  'bihun-goreng': () => mi('#fef3c7', `${daun(34, 32, -16, '#16a34a')}${kubus(56, 40, 11, '#f97316', 14)}`),
  'lele-goreng': () => tray('lele', ikan('#57534e', '#292524', 70), '#1c1917'),
  'pindang-ikan': () => tray('pindang', ikan('#b45309', '#92400e', 58), '#451a03'),
  'usus-ayam': () => tray('usus', `
    ${[[32, 40], [50, 34], [64, 46], [44, 50]].map(([x, y]) => `
      <circle cx="${x}" cy="${y}" r="10" fill="none" stroke="#d97706" stroke-width="6"/>
      <circle cx="${x}" cy="${y}" r="10" fill="none" stroke="#b91c1c" stroke-width="2" stroke-dasharray="5 7"/>`).join('')}`, '#7f1d1d'),
  'jengkol-balado': () => tray('jengkol', `
    <ellipse cx="48" cy="45" rx="33" ry="14" fill="#b91c1c"/>
    ${[[32, 41], [50, 36], [65, 46], [44, 50]].map(([x, y]) => `
      <ellipse cx="${x}" cy="${y}" rx="11" ry="8" fill="#a16207"/>
      <path d="M${x - 8} ${y} q8 -5 16 0" stroke="#713f12" stroke-width="2.6" fill="none"/>`).join('')}
    ${cabai(56, 28, 18)}`, '#451a03'),
  'kikil-sapi': () => tray('kikil', `
    ${[[30, 42, -14], [50, 36, 10], [65, 48, 24]].map(([x, y, r]) => `
      <path d="M-14 6 Q-12 -10 4 -11 Q17 -8 14 5 Q8 14 -5 12 Q-13 11 -14 6Z" fill="#fde68a" transform="translate(${x} ${y}) rotate(${r})"/>
      <path d="M-8 0 q8 -6 16 -1" stroke="#d97706" stroke-width="3" fill="none" transform="translate(${x} ${y}) rotate(${r})"/>`).join('')}`, '#713f12'),
  'ayam-bakar': () => tray('ayambakar', `
    ${pahaAyam(26, 26, '#92400e', -18)}${pahaAyam(54, 22, '#78350f', 16)}
    <path d="M30 34 l14 8 M58 30 l13 8" stroke="#292524" stroke-width="3.4" stroke-linecap="round" opacity=".65"/>`, '#292524'),
  'soto-ayam': () => mangkuk('#fbbf24', `
    <path d="M30 31 q9 -7 18 -2 M50 35 q9 -6 16 -1" stroke="#fef3c7" stroke-width="4" fill="none" stroke-linecap="round"/>
    ${bulat(58, 28, 6, '#fff7ed')}${bulat(58, 28, 3, '#f59e0b')}${daun(32, 27, -18)}${kilau(40, 28, 7, 2.4)}`),
  'nasi-kuning': () => tray('nasikuning', `
    <path d="M48 16 L68 54 Q48 60 28 54Z" fill="#facc15"/>
    <path d="M48 16 L58 52 M48 16 L38 52" stroke="#eab308" stroke-width="3" fill="none"/>
    ${cabai(30, 50, -14)}${daun(58, 48, 150)}${kilau(43, 30, 5, 2.2)}`, '#713f12'),
  'es-jeruk': () => gelas('#f97316', `${esBatu(40, 36, 10, 16)}${esBatu(51, 47, 9, -14)}
    <circle cx="63" cy="24" r="9" fill="#fb923c"/><circle cx="63" cy="24" r="6.5" fill="#fed7aa"/>
    <path d="M63 18 v12 M57 24 h12" stroke="#f97316" stroke-width="2"/>`, '#16a34a'),
  'jus-alpukat': () => gelas('#16a34a', `
    <path d="M34 44 q14 7 28 0 l-1.4 14 h-25.2Z" fill="#451a03" opacity=".82"/>
    ${kilau(43, 36, 6, 2.4)}`, '#facc15'),
  'rawon-sapi': () => mangkuk('#292524', `
    ${kubus(32, 23, 13, '#57534e', -10)}${kubus(53, 22, 13, '#44403c', 14)}
    <path d="M36 35 q12 -7 24 -1" stroke="#22c55e" stroke-width="4" fill="none" stroke-linecap="round"/>
    ${bulat(62, 31, 3.4, '#dc2626')}${kilau(40, 27, 7, 2.4)}`, '#e7e5e4'),
};

/** SVG makanan per menu (nampan etalase / ikon pesanan). */
export function svgMakanan(menuId: string): string {
  const buat = ISI_MENU[menuId];
  if (buat) {
    const isi = buat().trim();
    return isi.startsWith('<svg') ? isi
      : `<svg viewBox="0 0 96 72" role="img" aria-hidden="true" focusable="false">${isi}</svg>`;
  }
  const menu = MENU_BY_ID[menuId];
  const warna = menu?.kategori === 'minuman' ? '#0ea5e9'
    : menu?.kategori === 'sayur' ? '#22c55e' : '#d97706';
  return tray(menuId || 'menu', `${bulat(36, 42, 13, warna)}${bulat(58, 40, 12, warna)}${kilau(42, 34, 8, 3)}`).trim();
}

// --- Pelanggan: lima arketipe, ekspresi dari kesabaran ---

const KULIT = ['#f2c79b', '#e0a878', '#c68642', '#a0662c', '#8d5524'];
const RAMBUT = ['#1c1917', '#292524', '#44403c', '#0c0a09'];

export type MoodPelanggan = 0 | 1 | 2; // sabar | gelisah | kesal

function wajah(mood: MoodPelanggan, kulit: string, rambut: string): string {
  const mulut = mood === 0
    ? '<path d="M33 52 q7 6 14 0" stroke="#7c2d12" stroke-width="3" fill="none" stroke-linecap="round"/>'
    : mood === 1
      ? '<path d="M34 54 h12" stroke="#7c2d12" stroke-width="3" stroke-linecap="round"/>'
      : '<path d="M33 56 q7 -6 14 0" stroke="#7c2d12" stroke-width="3" fill="none" stroke-linecap="round"/>';
  const alis = mood === 2
    ? '<path d="M27 36 l9 4 M53 36 l-9 4" stroke="' + rambut + '" stroke-width="3.4" stroke-linecap="round"/>'
    : mood === 1
      ? '<path d="M27 35 q5 -3 9 0 M44 35 q5 -3 9 0" stroke="' + rambut + '" stroke-width="3" fill="none" stroke-linecap="round"/>'
      : '<path d="M27 36 q5 -2 9 0 M44 36 q5 -2 9 0" stroke="' + rambut + '" stroke-width="3" fill="none" stroke-linecap="round"/>';
  return `
  <path d="M34 58 h12 v10 q-6 4 -12 0Z" fill="${kulit}"/>
  <ellipse cx="40" cy="42" rx="17" ry="19" fill="${kulit}"/>
  <ellipse cx="23.5" cy="44" rx="3.4" ry="5" fill="${kulit}"/>
  <ellipse cx="56.5" cy="44" rx="3.4" ry="5" fill="${kulit}"/>
  ${alis}
  ${bulat(32, 43, 2.3, '#1c1917')}${bulat(48, 43, 2.3, '#1c1917')}
  <path d="M40 45 q2 4 -1 6" stroke="rgba(0,0,0,.28)" stroke-width="2.2" fill="none" stroke-linecap="round"/>
  ${mulut}
  <ellipse cx="28" cy="50" rx="4" ry="2.4" fill="rgba(244,114,182,.38)"/>
  <ellipse cx="52" cy="50" rx="4" ry="2.4" fill="rgba(244,114,182,.38)"/>`;
}

const ARKETIPE: Record<SegmenId, (mood: MoodPelanggan, kulit: string, rambut: string) => string> = {
  'anak-kos': (mood, kulit, rambut) => `
    <path d="M12 88 q2 -24 28 -24 q26 0 28 24Z" fill="#0f766e"/>
    <path d="M28 66 q12 8 24 0 l-3 22 h-18Z" fill="#115e59"/>
    <path d="M34 68 v12 M46 68 v12" stroke="#f0fdfa" stroke-width="3" stroke-linecap="round"/>
    ${wajah(mood, kulit, rambut)}
    <path d="M22 38 q0 -17 18 -17 q18 0 18 17 q-18 -7 -36 0Z" fill="#134e4a"/>
    <path d="M40 21 q16 -6 24 3 q-12 5 -24 1Z" fill="#0f766e"/>`,
  mahasiswa: (mood, kulit, rambut) => `
    <path d="M12 88 q2 -24 28 -24 q26 0 28 24Z" fill="#b45309"/>
    <path d="M22 66 l10 22 M58 66 l-10 22" stroke="#451a03" stroke-width="7"/>
    <path d="M32 88 l8 -20 8 20Z" fill="#fef3c7"/>
    ${wajah(mood, kulit, rambut)}
    <path d="M22 40 q-2 -19 18 -19 q20 0 18 19 q-4 -11 -12 -12 q-14 -2 -24 12Z" fill="${rambut}"/>
    <g fill="none" stroke="#1c1917" stroke-width="2.6">
      <circle cx="32" cy="43" r="7"/><circle cx="48" cy="43" r="7"/>
      <path d="M39 43 h2 M25 41 l-3 -2 M55 41 l3 -2"/></g>`,
  kantoran: (mood, kulit, rambut) => `
    <path d="M12 88 q2 -24 28 -24 q26 0 28 24Z" fill="#1e3a5f"/>
    <path d="M31 64 h18 l-9 24Z" fill="#f8fafc"/>
    <path d="M40 68 l-4 5 4 15 4 -15Z" fill="#991b1b"/>
    <path d="M31 64 l9 8 9 -8 M24 66 l10 22 M56 66 l-10 22" stroke="#172554" stroke-width="3" fill="none"/>
    ${wajah(mood, kulit, rambut)}
    <path d="M23 38 q-1 -16 17 -16 q18 0 17 16 q-6 -9 -17 -9 q-11 0 -17 9Z" fill="${rambut}"/>`,
  'ibu-bungkus': (mood, kulit, rambut) => `
    <path d="M12 88 q2 -24 28 -24 q26 0 28 24Z" fill="#9d174d"/>
    <path d="M24 66 q16 10 32 0 l-2 8 q-14 8 -28 0Z" fill="#f59e0b"/>
    <path d="M58 70 l8 18 h-13 l-2 -14Z" fill="#d6d3d1"/>
    <path d="M59 70 q5 -7 9 0" stroke="#78716c" stroke-width="3" fill="none"/>
    ${wajah(mood, kulit, rambut)}
    ${bulat(40, 18, 9, rambut)}
    <path d="M22 42 q-3 -20 18 -20 q21 0 18 20 q-5 -12 -18 -12 q-13 0 -18 12Z" fill="${rambut}"/>
    ${bulat(23, 52, 2.6, '#facc15')}${bulat(57, 52, 2.6, '#facc15')}`,
  sopir: (mood, kulit, rambut) => `
    <path d="M12 88 q2 -24 28 -24 q26 0 28 24Z" fill="#365314"/>
    <path d="M30 64 h20 l-4 24 h-12Z" fill="#1a2e05"/>
    <path d="M40 66 v22" stroke="#a3e635" stroke-width="3"/>
    ${wajah(mood, kulit, rambut)}
    <path d="M21 36 q1 -15 19 -15 q18 0 19 15Z" fill="#3f6212"/>
    <path d="M16 37 q24 -7 48 0 q-24 6 -48 0Z" fill="#365314"/>
    <rect x="34" y="24" width="12" height="6" rx="2" fill="#facc15"/>`,
};

/** Potret pelanggan arketipe; variasi kulit/rambut dari id. */
export function svgPelanggan(segmen: SegmenId, id: number, mood: MoodPelanggan): string {
  const kulit = KULIT[Math.abs(id * 7 + segmen.length) % KULIT.length];
  const rambut = RAMBUT[Math.abs(id * 3 + 1) % RAMBUT.length];
  return `<svg viewBox="0 0 80 88" role="img" aria-hidden="true" focusable="false">`
    + ARKETIPE[segmen](mood, kulit, rambut) + '</svg>';
}

/** Cincin kesabaran: fraksi sisa 0..1, warna + angka di DOM. */
export function svgCincinSabar(fraksi: number): string {
  const f = Math.min(1, Math.max(0, fraksi));
  const warna = f > 0.5 ? '#4ade80' : f > 0.25 ? '#facc15' : '#f87171';
  const keliling = 2 * Math.PI * 15;
  return `<svg viewBox="0 0 36 36" aria-hidden="true" focusable="false">
<circle cx="18" cy="18" r="15" fill="rgba(20,6,4,.62)" stroke="rgba(255,247,232,.28)" stroke-width="4"/>
<circle cx="18" cy="18" r="15" fill="none" stroke="${warna}" stroke-width="4"
 stroke-linecap="round" stroke-dasharray="${(keliling * f).toFixed(1)} ${keliling.toFixed(1)}"
 transform="rotate(-90 18 18)"/></svg>`;
}

/**
 * Langit di belakang spanduk: matahari/bulan bergerak mengikuti
 * jam game (fraksi hari 0..1), siluet atap gang + pohon. Warna
 * langit diinterpolasi controller lewat CSS variable; di sini
 * hanya bentuknya.
 */
export function svgLangit(fraksiHari: number): string {
  const f = Math.min(1, Math.max(0, fraksiHari));
  const x = 8 + f * 84;
  const y = 34 - Math.sin(f * Math.PI) * 24;
  const malam = f > 0.86;
  const benda = malam
    ? `<path d="M${x + 4} ${y - 7} a8 8 0 1 0 6 13 a6.4 6.4 0 1 1 -6 -13Z" fill="#fef9c3"/>`
    : `<circle cx="${x}" cy="${y}" r="8" fill="#fde047"/>
       <circle cx="${x}" cy="${y}" r="12.5" fill="rgba(253,224,71,.30)"/>`;
  return `<svg viewBox="0 0 100 44" preserveAspectRatio="none" aria-hidden="true" focusable="false">
${benda}
<path d="M0 44 V30 l10 -6 9 6 v14Z M24 44 V34 l12 -7 11 7 v10Z M52 44 V31 l11 -6 10 6 v13Z M78 44 V35 l11 -6 11 6 v9Z" fill="rgba(41,16,8,.55)"/>
<path d="M18 44 q-2 -12 3 -18 M21 30 q-7 -4 -11 0 M21 28 q1 -8 8 -9 M21 30 q8 -5 12 0" stroke="rgba(20,83,45,.8)" stroke-width="2.6" fill="none" stroke-linecap="round"/>
</svg>`;
}
