// Primitif drag bersama Kategori 7 (delta 07-11b): Pointer Events menyatukan
// mouse + sentuh, setPointerCapture agar drag tidak putus di luar elemen,
// touch-action:none agar browser tidak mengambil alih gestur sebagai scroll.
// Fraksi (fx, fy) selalu 0..1 relatif ke kotak elemen.
//
// Kontrak aksesibilitas: permukaan yang memakai primitif ini WAJIB
// mendaftarkan alternatif non-drag-nya sendiri (fokus keyboard + tombol
// panah, dan/atau input angka) — primitif ini sengaja hanya mengurus drag.

export interface DragHandlers {
  /** Dipanggil saat pointer ditekan dan setiap bergerak; fraksi 0..1. */
  onMove: (fx: number, fy: number, ev: PointerEvent) => void;
  /** Dipanggil sekali saat drag selesai (pointerup/pointercancel). */
  onEnd?: () => void;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Pasang drag pada elemen; kembalikan fungsi lepas. */
export function attachDrag(el: HTMLElement, handlers: DragHandlers): () => void {
  let active = false;

  const fraction = (ev: PointerEvent) => {
    const r = el.getBoundingClientRect();
    return {
      fx: clamp01((ev.clientX - r.left) / Math.max(1, r.width)),
      fy: clamp01((ev.clientY - r.top) / Math.max(1, r.height)),
    };
  };

  const onDown = (ev: PointerEvent) => {
    if (ev.button !== undefined && ev.button > 0) return;
    active = true;
    try { el.setPointerCapture(ev.pointerId); } catch { /* pointer tak aktif: drag tetap jalan tanpa capture */ }
    const { fx, fy } = fraction(ev);
    handlers.onMove(fx, fy, ev);
    ev.preventDefault();
  };
  const onMove = (ev: PointerEvent) => {
    if (!active) return;
    const { fx, fy } = fraction(ev);
    handlers.onMove(fx, fy, ev);
  };
  const onUp = () => {
    if (!active) return;
    active = false;
    handlers.onEnd?.();
  };

  el.addEventListener('pointerdown', onDown);
  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerup', onUp);
  el.addEventListener('pointercancel', onUp);
  return () => {
    el.removeEventListener('pointerdown', onDown);
    el.removeEventListener('pointermove', onMove);
    el.removeEventListener('pointerup', onUp);
    el.removeEventListener('pointercancel', onUp);
  };
}
