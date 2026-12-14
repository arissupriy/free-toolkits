// Ekspor gambar hasil Kategori 17 (ACAK-1, delta D-5): satu
// jalur canvas offscreen -> PNG (JPG untuk editor kreator),
// nama berkas bermakna, salin gambar di belakang probe
// ClipboardItem (tombol absen/berlabel bila tak didukung —
// tidak pernah gagal diam-diam), salin teks ramah WhatsApp,
// salinan jujur unduhan iOS ke Files (pelajaran Kategori 11).

export type FormatGambar = 'png' | 'jpg';

/** Salinan UI jujur untuk unduhan di perangkat sentuh Apple. */
export const SALINAN_UNDUH_IOS =
  'Di iPhone/iPad, gambar unduhan mendarat di aplikasi Files (folder Unduhan) — buka dari sana untuk membagikannya.';

/** Nama berkas bermakna + aman: "pemenang-spin-wheel-budi.png". */
export function namaBerkasHasil(
  basis: string, format: FormatGambar = 'png', label?: string,
): string {
  const slug = (s: string): string => s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // buang tanda diakritik
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const inti = slug(basis) || 'hasil';
  const akhiran = label ? slug(label).slice(0, 40).replace(/-+$/, '') : '';
  return `${inti}${akhiran ? `-${akhiran}` : ''}.${format}`;
}

/** Teks hasil ramah WhatsApp (*tebal* judul, daftar, atribusi). */
export function teksWhatsApp(judul: string, baris: readonly string[]): string {
  const isi = baris.map((b) => b.trim()).filter(Boolean);
  return [`*${judul.trim()}*`, ...isi, '— dibuat di arc.ai.id'].join('\n');
}

/** Probe salin gambar: Clipboard API + ClipboardItem dua-duanya
 * wajib ada (iOS lama tidak punya ClipboardItem gambar). */
export function dukunganSalinGambar(
  nav: { clipboard?: { write?: unknown } } | null | undefined,
  clipboardItem: unknown = typeof ClipboardItem !== 'undefined' ? ClipboardItem : undefined,
): boolean {
  return Boolean(nav?.clipboard && typeof nav.clipboard.write === 'function'
    && typeof clipboardItem === 'function');
}

/** Probe perangkat sentuh Apple (termasuk iPad ber-UA desktop). */
export function perangkatSentuhApple(
  nav: { userAgent?: string; maxTouchPoints?: number } | null | undefined,
): boolean {
  if (!nav) return false;
  const ua = nav.userAgent ?? '';
  if (/iPhone|iPad|iPod/.test(ua)) return true;
  return /Macintosh/.test(ua) && (nav.maxTouchPoints ?? 0) > 1;
}

function blobDariCanvas(
  canvas: HTMLCanvasElement, format: FormatGambar, kualitas: number,
): Promise<Blob | null> {
  // JPG tidak punya transparansi: ratakan di atas putih agar
  // hasil tidak hitam mengejutkan di editor kreator.
  let sumber: HTMLCanvasElement = canvas;
  if (format === 'jpg') {
    sumber = document.createElement('canvas');
    sumber.width = canvas.width;
    sumber.height = canvas.height;
    const ctx = sumber.getContext('2d');
    if (!ctx) return Promise.resolve(null);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, sumber.width, sumber.height);
    ctx.drawImage(canvas, 0, 0);
  }
  return new Promise((resolve) => {
    sumber.toBlob(resolve, format === 'jpg' ? 'image/jpeg' : 'image/png', kualitas);
  });
}

/** Unduh canvas sebagai PNG/JPG. False bila blob gagal. */
export async function unduhGambar(
  canvas: HTMLCanvasElement,
  namaBerkas: string,
  format: FormatGambar = 'png',
  kualitas = 0.92,
): Promise<boolean> {
  const blob = await blobDariCanvas(canvas, format, kualitas);
  if (!blob) return false;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = namaBerkas;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return true;
}

/** Salin gambar PNG ke clipboard; false (bukan melempar) bila
 * probe gagal atau browser menolak — UI menawarkan unduh. */
export async function salinGambar(canvas: HTMLCanvasElement): Promise<boolean> {
  if (!dukunganSalinGambar(navigator)) return false;
  try {
    const blob = await blobDariCanvas(canvas, 'png', 1);
    if (!blob) return false;
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return true;
  } catch {
    return false;
  }
}
