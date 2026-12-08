// css-pipeline (#104, DSG-4): state→CSS untuk playground Grid & Flexbox.
// Panggung memakai CSS Grid/Flexbox ASLI browser (bukan simulasi) — modul
// ini hanya mengubah state kontrol menjadi deklarasi yang diterapkan ke
// panggung dan ditampilkan di panel kode. Nilai fr disimpan sebagai bobot
// angka (bukan string) agar stepper dan drag garis trek bisa mengutak-atik
// pasangan trek tetangga sambil menjaga jumlah totalnya.
import { num } from '../color-pipeline/color.ts';

export type JustifyItems = 'stretch' | 'start' | 'center' | 'end';
export type AlignItems = 'stretch' | 'start' | 'center' | 'end';
export type ContentDist = 'start' | 'center' | 'end' | 'space-between' | 'space-around' | 'space-evenly';

export interface GridItemState {
  colSpan: number;
  rowSpan: number;
  /** Posisi awal eksplisit (1-based) bila pengguna menempatkan item; kosong = auto-flow. */
  colStart?: number;
  rowStart?: number;
}

export interface GridState {
  /** Bobot fr per trek kolom. */
  cols: number[];
  /** Bobot fr per trek baris. */
  rows: number[];
  gap: number;
  justifyItems: JustifyItems;
  alignItems: AlignItems;
  justifyContent: ContentDist;
  alignContent: ContentDist;
  items: GridItemState[];
}

const frList = (tracks: number[]): string => tracks.map((v) => `${num(v, 2)}fr`).join(' ');

/** Blok CSS kontainer grid lengkap (dengan `display: grid`). */
export function gridContainerCss(s: GridState): string {
  return [
    'display: grid;',
    `grid-template-columns: ${frList(s.cols)};`,
    `grid-template-rows: ${frList(s.rows)};`,
    `gap: ${num(s.gap, 0)}px;`,
    `justify-items: ${s.justifyItems};`,
    `align-items: ${s.alignItems};`,
    `justify-content: ${s.justifyContent};`,
    `align-content: ${s.alignContent};`,
  ].join('\n');
}

/** CSS satu item grid: span dan/atau penempatan eksplisit; '' bila semua bawaan. */
export function gridItemCss(it: GridItemState): string {
  const parts: string[] = [];
  if (it.colStart !== undefined) parts.push(`grid-column: ${it.colStart} / span ${it.colSpan};`);
  else if (it.colSpan > 1) parts.push(`grid-column: span ${it.colSpan};`);
  if (it.rowStart !== undefined) parts.push(`grid-row: ${it.rowStart} / span ${it.rowSpan};`);
  else if (it.rowSpan > 1) parts.push(`grid-row: span ${it.rowSpan};`);
  return parts.join('\n');
}

/** Span selalu 1..jumlah trek (span lebih besar dari grid tidak bermakna). */
export function clampSpan(span: number, tracks: number): number {
  if (!Number.isFinite(span)) return 1;
  return Math.min(Math.max(1, Math.round(span)), Math.max(1, tracks));
}

/** Salinan items dengan span satu item diubah (dan di-clamp ke jumlah trek). */
export function withItemSpan(
  items: GridItemState[], i: number, axis: 'col' | 'row', span: number, tracks: number,
): GridItemState[] {
  if (i < 0 || i >= items.length) return items;
  const out = items.map((it) => ({ ...it }));
  if (axis === 'col') out[i].colSpan = clampSpan(span, tracks);
  else out[i].rowSpan = clampSpan(span, tracks);
  return out;
}

/** Geser garis pemisah antara trek i dan i+1 sebesar delta fr: jumlah kedua
 *  trek dijaga, masing-masing minimal 0.2fr agar tidak hilang dari panggung. */
export function adjustTrackPair(tracks: number[], i: number, delta: number): number[] {
  if (i < 0 || i + 1 >= tracks.length) return tracks;
  const out = [...tracks];
  const lo = 0.2 - out[i];
  const hi = out[i + 1] - 0.2;
  const d = Math.min(hi, Math.max(lo, delta));
  out[i] = num(out[i] + d, 2);
  out[i + 1] = num(out[i + 1] - d, 2);
  return out;
}

/** Ubah bobot satu trek lewat stepper (min 0.2fr, maks 6fr). */
export function setTrack(tracks: number[], i: number, value: number): number[] {
  if (i < 0 || i >= tracks.length || !Number.isFinite(value)) return tracks;
  const out = [...tracks];
  out[i] = num(Math.min(6, Math.max(0.2, value)), 2);
  return out;
}

/** Tambah trek (duplikat bobot trek terakhir) / hapus trek terakhir (min 1). */
export function addTrack(tracks: number[]): number[] {
  return [...tracks, tracks.length ? tracks[tracks.length - 1] : 1];
}
export function removeTrack(tracks: number[]): number[] {
  return tracks.length > 1 ? tracks.slice(0, -1) : tracks;
}

// ---------------------------------------------------------------------------
// Flexbox

export type FlexDirection = 'row' | 'row-reverse' | 'column' | 'column-reverse';
export type FlexWrap = 'nowrap' | 'wrap' | 'wrap-reverse';

export interface FlexItemState {
  grow: number;
  shrink: number;
  /** Nilai flex-basis CSS siap pakai: 'auto' atau '<angka>px'. */
  basis: string;
}

export interface FlexState {
  direction: FlexDirection;
  wrap: FlexWrap;
  justifyContent: ContentDist;
  alignItems: AlignItems;
  alignContent: ContentDist;
  gap: number;
  items: FlexItemState[];
}

/** Blok CSS kontainer flex lengkap (dengan `display: flex`). */
export function flexContainerCss(s: FlexState): string {
  return [
    'display: flex;',
    `flex-direction: ${s.direction};`,
    `flex-wrap: ${s.wrap};`,
    `justify-content: ${s.justifyContent};`,
    `align-items: ${s.alignItems};`,
    `align-content: ${s.alignContent};`,
    `gap: ${num(s.gap, 0)}px;`,
  ].join('\n');
}

/** CSS satu item flex sebagai shorthand `flex` (selalu ditulis — tool ajar). */
export function flexItemCss(it: FlexItemState): string {
  return `flex: ${num(it.grow, 2)} ${num(it.shrink, 2)} ${it.basis};`;
}

/** Pindahkan item dari indeks `from` ke `to` (urutan visual = urutan array). */
export function moveFlexItem<T>(items: T[], from: number, to: number): T[] {
  if (from < 0 || to < 0 || from >= items.length || to >= items.length || from === to) return items;
  const out = [...items];
  const [it] = out.splice(from, 1);
  out.splice(to, 0, it);
  return out;
}

/** Salinan items dengan satu field item flex diubah (grow/shrink di-clamp ≥ 0). */
export function withFlexItem(
  items: FlexItemState[], i: number, patch: Partial<FlexItemState>,
): FlexItemState[] {
  if (i < 0 || i >= items.length) return items;
  const out = items.map((it) => ({ ...it }));
  if (patch.grow !== undefined) out[i].grow = Math.max(0, patch.grow);
  if (patch.shrink !== undefined) out[i].shrink = Math.max(0, patch.shrink);
  if (patch.basis !== undefined) out[i].basis = patch.basis;
  return out;
}
