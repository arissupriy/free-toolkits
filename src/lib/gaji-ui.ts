// gaji-ui — mekanisme presentasi bersama Kategori 14 (Sprint GAJ-2,
// spec §3): batang rincian bertumpuk, count-up kartu stat, dan
// format persen. Mekanisme bersama, presentasi per tool tetap
// dirancang sendiri. Gaya .gj-* ada di global.css (elemen segmen
// dibuat JS — gaya scoped Astro tidak menjangkaunya). Animasi mati
// pada prefers-reduced-motion; angka akhir selalu persis.
import { formatIDR } from './finance-pipeline/money.ts';

export interface SegmenBatang {
  label: string;
  nilai: number;
  warna: string;
}

const persenFmt = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });

export function formatPersen(nilai: number, total: number): string {
  if (!total) return '0%';
  return `${persenFmt.format((nilai / total) * 100)}%`;
}

export function kurangiGerak(): boolean {
  return typeof matchMedia !== 'undefined'
    && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Gambar ulang batang bertumpuk + legenda baris rincian. Jumlah
 * segmen yang ditampilkan harus menutup `total` persis (integer
 * rupiah); lebar segmen = nilai/total. Segmen nol tetap tampil di
 * legenda (kejujuran rincian) dengan lebar 0.
 */
export function renderBatang(
  bar: HTMLElement,
  legenda: HTMLElement | null,
  segmen: SegmenBatang[],
  total: number,
): void {
  bar.replaceChildren();
  bar.dataset.total = String(total);
  bar.dataset.jumlahSegmen = String(segmen.reduce((s, x) => s + x.nilai, 0));
  for (const s of segmen) {
    const d = document.createElement('div');
    d.className = 'gj-seg';
    d.style.width = total > 0 ? `${Math.max(0, (s.nilai / total) * 100)}%` : '0%';
    d.style.background = s.warna;
    d.title = `${s.label}: ${formatIDR(s.nilai)}`;
    bar.appendChild(d);
  }
  if (!legenda) return;
  legenda.replaceChildren();
  for (const s of segmen) {
    const row = document.createElement('div');
    row.className = 'fin-row gj-leg-row';
    const dt = document.createElement('dt');
    const dot = document.createElement('span');
    dot.className = 'gj-dot';
    dot.style.background = s.warna;
    dt.append(dot, document.createTextNode(s.label));
    const dd = document.createElement('dd');
    dd.textContent = `${formatIDR(s.nilai)} · ${formatPersen(s.nilai, total)}`;
    row.append(dt, dd);
    legenda.appendChild(row);
  }
}

const animasi = new WeakMap<HTMLElement, number>();

/** Count-up singkat ke nilai rupiah; langsung final bila reduced-motion. */
export function countUpRupiah(el: HTMLElement, nilai: number): void {
  const dari = Number(el.dataset.nilai ?? '0');
  el.dataset.nilai = String(nilai);
  cancelAnimationFrame(animasi.get(el) ?? 0);
  if (kurangiGerak() || dari === nilai || !Number.isFinite(dari)) {
    el.textContent = formatIDR(nilai);
    return;
  }
  const mulai = performance.now();
  const durasi = 420;
  const langkah = (t: number) => {
    const p = Math.min(1, (t - mulai) / durasi);
    const eased = 1 - (1 - p) ** 3;
    el.textContent = formatIDR(Math.round(dari + (nilai - dari) * eased));
    if (p < 1) animasi.set(el, requestAnimationFrame(langkah));
    else el.textContent = formatIDR(nilai);
  };
  animasi.set(el, requestAnimationFrame(langkah));
}
