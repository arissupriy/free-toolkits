// Mesin logis Arena AI — kubus 3x3 (benchmark single, fase Rubik).
// State logis diskret adalah wasit: permutasi stiker murni, deterministik,
// bisa diverifikasi ulang dari rekaman langkah. Fisika/three.js di komponen
// hanya panggung presentasi dan tidak pernah mengubah skor.
// Scramble random-state dibuat cubing.js (worker) di komponen; urutan
// scramble tidak pernah diberikan ke agent selama attempt — hanya state
// hasilnya. Komitmen hash dibuat sebelum attempt, scramble diungkap
// sesudah selesai di berkas replay.

export const FACES = ['U', 'R', 'F', 'D', 'L', 'B'] as const;
export type Face = (typeof FACES)[number];
export const LEGAL_MOVES = FACES.flatMap((f) => [f, `${f}'`, `${f}2`]);
export const MOVE_LIMIT = 200;
export const TIME_LIMIT_S = 600;
export const ILLEGAL_LIMIT = 10;

type Vec = [number, number, number];
interface Sticker { pos: Vec; normal: Vec; color: Face }

const NORMALS: Record<Face, Vec> = {
  U: [0, 1, 0], D: [0, -1, 0], R: [1, 0, 0], L: [-1, 0, 0], F: [0, 0, 1], B: [0, 0, -1],
};

function solvedStickers(): Sticker[] {
  const out: Sticker[] = [];
  for (const face of FACES) {
    const n = NORMALS[face];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const pos: Vec = n[1] !== 0 ? [b, n[1], a] : n[0] !== 0 ? [n[0], a, b] : [a, b, n[2]];
      out.push({ pos, normal: [...n] as Vec, color: face });
    }
  }
  return out;
}

// Indeks facelet gaya Kociemba: urutan wajah U R F D L B, tiap wajah
// baris-mayor dilihat dari luar (U: belakang->depan, D: depan->belakang).
function faceletIndex(pos: Vec, normal: Vec): number {
  const [x, y, z] = pos;
  if (normal[1] === 1) return 0 + (z + 1) * 3 + (x + 1);
  if (normal[0] === 1) return 9 + (1 - y) * 3 + (1 - z);
  if (normal[2] === 1) return 18 + (1 - y) * 3 + (x + 1);
  if (normal[1] === -1) return 27 + (1 - z) * 3 + (x + 1);
  if (normal[0] === -1) return 36 + (1 - y) * 3 + (z + 1);
  return 45 + (1 - y) * 3 + (1 - x);
}

export function stickersToFacelets(stickers: Sticker[]): string {
  const arr = new Array<string>(54);
  for (const s of stickers) arr[faceletIndex(s.pos, s.normal)] = s.color;
  return arr.join('');
}

export function faceletAt(facelets: string, pos: Vec, normal: Vec): string {
  return facelets[faceletIndex(pos, normal)];
}

export const SOLVED_FACELETS = stickersToFacelets(solvedStickers());

function faceletsToStickers(facelets: string): Sticker[] {
  const base = solvedStickers();
  const byIndex = new Map(base.map((s) => [faceletIndex(s.pos, s.normal), s]));
  return [...facelets].map((color, i) => {
    const s = byIndex.get(i)!;
    return { pos: [...s.pos] as Vec, normal: [...s.normal] as Vec, color: color as Face };
  });
}

// Rotasi seperempat putaran searah jarum jam dilihat dari luar wajah.
function rotateVec(face: Face, [x, y, z]: Vec): Vec {
  switch (face) {
    case 'U': return [-z, y, x];
    case 'D': return [z, y, -x];
    case 'R': return [x, z, -y];
    case 'L': return [x, -z, y];
    case 'F': return [y, -x, z];
    case 'B': return [-y, x, z];
  }
}

function inLayer(face: Face, pos: Vec): boolean {
  const n = NORMALS[face];
  return pos[0] * n[0] + pos[1] * n[1] + pos[2] * n[2] === 1;
}

export interface ParsedMove { face: Face; turns: 1 | 2 | 3; notation: string }

export function parseMove(raw: unknown): ParsedMove | null {
  if (typeof raw !== 'string') return null;
  const m = raw.trim().match(/^([UDRLFB])(2|'|’)?$/);
  if (!m) return null;
  const face = m[1] as Face;
  const turns = m[2] === '2' ? 2 : m[2] ? 3 : 1;
  return { face, turns: turns as 1 | 2 | 3, notation: face + (turns === 2 ? '2' : turns === 3 ? "'" : '') };
}

export function parseSequence(raw: unknown): ParsedMove[] | null {
  const parts = Array.isArray(raw) ? raw : typeof raw === 'string' ? raw.trim().split(/\s+/).filter(Boolean) : null;
  if (!parts || !parts.length || parts.length > MOVE_LIMIT) return null;
  const out: ParsedMove[] = [];
  for (const p of parts) {
    const mv = parseMove(p);
    if (!mv) return null;
    out.push(mv);
  }
  return out;
}

export function applyMove(facelets: string, move: ParsedMove): string {
  let stickers = faceletsToStickers(facelets);
  for (let t = 0; t < move.turns; t++) {
    stickers = stickers.map((s) => inLayer(move.face, s.pos)
      ? { pos: rotateVec(move.face, s.pos), normal: rotateVec(move.face, s.normal), color: s.color }
      : s);
  }
  return stickersToFacelets(stickers);
}

export function applySequence(facelets: string, moves: ParsedMove[]): string {
  return moves.reduce(applyMove, facelets);
}

export function isSolved(facelets: string): boolean {
  return FACES.every((_, i) => {
    const face = facelets.slice(i * 9, i * 9 + 9);
    return [...face].every((c) => c === face[4]);
  });
}

/** Persen stiker yang sudah sewarna dengan pusat wajahnya (progres siaran). */
export function solvedPercent(facelets: string): number {
  let ok = 0;
  for (let i = 0; i < 6; i++) {
    const center = facelets[i * 9 + 4];
    for (let j = 0; j < 9; j++) if (facelets[i * 9 + j] === center) ok++;
  }
  return Math.round((ok / 54) * 100);
}

// --- Skor gaya WCA (tanpa klaim kompetisi/afliasi resmi) ---

export type Phase = 'idle' | 'inspect' | 'solve' | 'done';
export type Penalty = 'none' | '+2' | 'DNF';

export function inspectionPenalty(inspectionS: number): Penalty {
  if (inspectionS >= 17) return 'DNF';
  if (inspectionS >= 15) return '+2';
  return 'none';
}

/** Selesai satu putaran dari solved = +2; dua langkah+ tersisa = DNF.
 *  Di arena agent, finish hanya sah saat solved; fungsi ini menilai
 *  kedekatan untuk laporan hasil. */
export function finishPenalty(facelets: string): Penalty {
  if (isSolved(facelets)) return 'none';
  for (const notation of LEGAL_MOVES) {
    if (isSolved(applyMove(facelets, parseMove(notation)!))) return '+2';
  }
  return 'DNF';
}

export interface AttemptResult {
  solved: boolean;
  penalty: Penalty;
  /** Waktu solve terpotong per-seratus detik gaya WCA, termasuk +2. */
  timeS: number | null;
  movesHtm: number;
  movesQtm: number;
  illegalMoves: number;
  inspectionS: number;
  thinkS: number;
  executeS: number;
}

export function truncateCentiseconds(s: number): number {
  return Math.floor(s * 100) / 100;
}

/** ao5 gaya WCA: buang terbaik & terburuk; satu DNF = terburuk; dua DNF = DNF. */
export function averageOf5(results: AttemptResult[]): number | 'DNF' | null {
  if (results.length < 5) return null;
  const last = results.slice(-5);
  const dnfs = last.filter((r) => r.penalty === 'DNF' || r.timeS === null).length;
  if (dnfs >= 2) return 'DNF';
  const times = last.map((r) => (r.penalty === 'DNF' || r.timeS === null ? Infinity : r.timeS)).sort((a, b) => a - b);
  const middle = times.slice(1, 4);
  return truncateCentiseconds(middle.reduce((a, b) => a + b, 0) / 3);
}

export function formatTime(s: number | null, locale: 'id' | 'en' = 'id'): string {
  if (s === null || !Number.isFinite(s)) return 'DNF';
  const total = truncateCentiseconds(s);
  const min = Math.floor(total / 60);
  const sec = total - min * 60;
  const secStr = sec.toFixed(2).padStart(5, '0');
  const out = min > 0 ? `${min}:${secStr}` : sec.toFixed(2);
  return locale === 'id' ? out.replace('.', ',') : out;
}

// --- Komitmen seed + replay ber-hash rantai ---

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export interface ReplayMove { move: string; atMs: number; hash: string }
export interface Replay {
  version: 1;
  challenge: 'rubik-3x3';
  rules: string;
  commitment: string;
  /** Seed scramble, diungkap sesudah attempt; selama attempt tidak keluar. */
  seed: string;
  initialFacelets: string;
  moves: ReplayMove[];
  result: AttemptResult;
  finalHash: string;
}

export async function chainHash(prev: string, move: string, faceletsAfter: string): Promise<string> {
  return sha256Hex(`${prev}|${move}|${faceletsAfter}`);
}

/** Verifikasi replay di mesin logis: komitmen, state awal dari scramble,
 *  tiap langkah + hash rantai, dan hasil akhir. Tanpa server. */
export async function verifyReplay(replay: Replay): Promise<{ ok: boolean; reason: string }> {
  const commitment = await sha256Hex(`arena-rubik-3x3|${replay.seed}|${replay.initialFacelets}`);
  if (commitment !== replay.commitment) return { ok: false, reason: 'commitment-mismatch' };
  let facelets = randomStateFacelets(replay.seed);
  if (facelets !== replay.initialFacelets) return { ok: false, reason: 'initial-state-mismatch' };
  let prev = replay.commitment;
  for (const entry of replay.moves) {
    const mv = parseMove(entry.move);
    if (!mv) return { ok: false, reason: 'move-parse' };
    facelets = applyMove(facelets, mv);
    prev = await chainHash(prev, mv.notation, facelets);
    if (prev !== entry.hash) return { ok: false, reason: 'hash-chain-mismatch' };
  }
  if (prev !== replay.finalHash) return { ok: false, reason: 'final-hash-mismatch' };
  if (isSolved(facelets) !== replay.result.solved) return { ok: false, reason: 'result-mismatch' };
  return { ok: true, reason: 'ok' };
}

// --- Sesi attempt (wasit) ---

export interface ArenaSession {
  phase: Phase;
  facelets: string;
  initialFacelets: string;
  commitment: string;
  moves: ReplayMove[];
  illegalMoves: number;
  inspectionStartedAt: number | null;
  solveStartedAt: number | null;
  inspectionS: number;
  thinkS: number;
  executeS: number;
  lastStateSentAt: number | null;
  result: AttemptResult | null;
}

export function newSession(facelets: string, commitment: string): ArenaSession {
  return {
    phase: 'inspect', facelets, initialFacelets: facelets, commitment,
    moves: [], illegalMoves: 0, inspectionStartedAt: null, solveStartedAt: null,
    inspectionS: 0, thinkS: 0, executeS: 0, lastStateSentAt: null, result: null,
  };
}

export function publicState(s: ArenaSession, nowMs: number) {
  const inspectionLeft = s.phase === 'inspect' && s.inspectionStartedAt !== null
    ? Math.max(0, 15 - (nowMs - s.inspectionStartedAt) / 1000) : 0;
  const elapsed = s.phase === 'solve' && s.solveStartedAt !== null
    ? (nowMs - s.solveStartedAt) / 1000 : s.result?.timeS ?? 0;
  return {
    challenge: 'rubik-3x3',
    phase: s.phase,
    facelets: s.facelets,
    orientation: { up: 'white', front: 'green' },
    moves_used: s.moves.length,
    move_limit: MOVE_LIMIT,
    illegal_moves: s.illegalMoves,
    inspection_left_s: Math.round(inspectionLeft * 10) / 10,
    elapsed_s: Math.round(elapsed * 100) / 100,
    solved_percent: solvedPercent(s.facelets),
    legal_moves: [...LEGAL_MOVES],
  };
}

// --- Scramble random-state ber-seed (pengganti cubing.js: instansiasi
// worker-nya terbukti gagal di bundle Vite/Chromium 2026-12-26) ---
// State legal uniform: permutasi sudut/tepi acak dengan paritas cocok,
// orientasi acak dengan jumlah invarian nol. Seed dirahasiakan selama
// attempt; komitmen hash sebelum mulai, seed diungkap di replay.

type Mat = [Vec, Vec, Vec];
const ROTATIONS: Mat[] = (() => {
  const out: Mat[] = [];
  const perms = [[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
  const permSign = (p: number[]) => {
    let inv = 0;
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) if (p[i] > p[j]) inv++;
    return inv % 2 ? -1 : 1;
  };
  for (const p of perms) for (let mask = 0; mask < 8; mask++) {
    const signs = [mask & 1 ? -1 : 1, mask & 2 ? -1 : 1, mask & 4 ? -1 : 1];
    if (permSign(p) * signs[0] * signs[1] * signs[2] !== 1) continue;
    const rows: Vec[] = [[0,0,0],[0,0,0],[0,0,0]];
    for (let i = 0; i < 3; i++) rows[i][p[i]] = signs[i];
    out.push(rows as Mat);
  }
  return out;
})();
const applyMat = (m: Mat, v: Vec): Vec => m.map((row) =>
  row[0] * v[0] + row[1] * v[1] + row[2] * v[2]) as Vec;
const vecEq = (a: Vec, b: Vec) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function seedNumber(seed: string): number {
  let h = 2166136261;
  for (const ch of seed) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

interface Cubie { pos: Vec; stickers: Sticker[] }
function cubiesOf(facelets: string): Cubie[] {
  const map = new Map<string, Cubie>();
  for (const s of faceletsToStickers(facelets)) {
    const key = s.pos.join(',');
    if (!map.has(key)) map.set(key, { pos: s.pos, stickers: [] });
    map.get(key)!.stickers.push(s);
  }
  return [...map.values()];
}
const isCorner = (p: Vec) => p.every((v) => v !== 0);
const isEdge = (p: Vec) => p.filter((v) => v === 0).length === 1;
// Urutan wajah sudut siklik dilihat dari luar kubus (arah diagonal):
// vertikal dulu, lalu berlawanan jarum jam mengelilingi diagonal.
// Konvensi ini membuat jumlah orientasi sudut invarian mod 3.
const cornerFaces = (p: Vec): Vec[] => {
  const vertical: Vec = [0, p[1], 0];
  const others: Vec[] = [[p[0], 0, 0], [0, 0, p[2]]];
  const crossDot = (a: Vec, b: Vec) =>
    (a[1] * b[2] - a[2] * b[1]) * p[0]
    + (a[2] * b[0] - a[0] * b[2]) * p[1]
    + (a[0] * b[1] - a[1] * b[0]) * p[2];
  others.sort((a, b) => crossDot(vertical, b) - crossDot(vertical, a));
  return [vertical, ...others];
};
const primaryColor = (c: Cubie): Face =>
  c.stickers.find((s) => s.color === 'U' || s.color === 'D')?.color
  ?? c.stickers.find((s) => s.color === 'F' || s.color === 'B')!.color;

export function cornerOrientationSum(facelets: string): number {
  let sum = 0;
  for (const c of cubiesOf(facelets).filter((c) => isCorner(c.pos))) {
    const ud = c.stickers.find((s) => s.color === 'U' || s.color === 'D')!;
    sum += cornerFaces(c.pos).findIndex((n) => vecEq(n, ud.normal));
  }
  return sum % 3;
}
export function edgeOrientationSum(facelets: string): number {
  let sum = 0;
  for (const c of cubiesOf(facelets).filter((c) => isEdge(c.pos))) {
    const primaryFace: Vec = c.pos[1] !== 0 ? [0, c.pos[1], 0] : [0, 0, c.pos[2]];
    const sticker = c.stickers.find((s) => s.color === primaryColor(c))!;
    if (!vecEq(sticker.normal, primaryFace)) sum++;
  }
  return sum % 2;
}

function permParity(perm: number[]): number {
  let inv = 0;
  for (let i = 0; i < perm.length; i++) for (let j = i + 1; j < perm.length; j++) if (perm[i] > perm[j]) inv++;
  return inv % 2;
}

/** State scramble random-state deterministik dari seed. */
export function randomStateFacelets(seed: string): string {
  for (let attempt = 0; ; attempt++) {
    const rand = mulberry32(seedNumber(`${seed}#${attempt}`));
    const solved = cubiesOf(SOLVED_FACELETS);
    const corners = solved.filter((c) => isCorner(c.pos));
    const edges = solved.filter((c) => isEdge(c.pos));
    const shuffle = <T,>(arr: T[]): T[] => {
      const a = [...arr];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };
    const cornerSrc = shuffle(corners.map((_, i) => i));
    const edgeSrc = shuffle(edges.map((_, i) => i));
    if (permParity(cornerSrc) !== permParity(edgeSrc)) [edgeSrc[0], edgeSrc[1]] = [edgeSrc[1], edgeSrc[0]];
    const cornerOri = corners.map((_, i) => i < 7 ? Math.floor(rand() * 3) : 0);
    cornerOri[7] = (3 - (cornerOri.reduce((a, b) => a + b, 0) % 3)) % 3;
    const edgeOri = edges.map((_, i) => i < 11 ? Math.floor(rand() * 2) : 0);
    edgeOri[11] = edgeOri.reduce((a, b) => a + b, 0) % 2;
    const out: Sticker[] = solved.filter((c) => !isCorner(c.pos) && !isEdge(c.pos))
      .flatMap((c) => c.stickers);
    const place = (src: Cubie, destPos: Vec, primaryDestNormal: Vec) => {
      const primary = src.stickers.find((s) => s.color === primaryColor(src))!;
      const rot = ROTATIONS.find((m) =>
        vecEq(applyMat(m, src.pos), destPos) && vecEq(applyMat(m, primary.normal), primaryDestNormal))!;
      for (const s of src.stickers) out.push({ pos: destPos, normal: applyMat(rot, s.normal), color: s.color });
    };
    corners.forEach((dest, i) => place(corners[cornerSrc[i]], dest.pos, cornerFaces(dest.pos)[cornerOri[i]]));
    edges.forEach((dest, i) => {
      const primaryFace: Vec = dest.pos[1] !== 0 ? [0, dest.pos[1], 0] : [0, 0, dest.pos[2]];
      const otherFace = dest.stickers.map((s) => s.normal).find((n) => !vecEq(n, primaryFace))!;
      place(edges[edgeSrc[i]], dest.pos, edgeOri[i] === 0 ? primaryFace : otherFace);
    });
    const facelets = stickersToFacelets(out);
    // Minimum jarak gaya regulasi: bukan solved dan bukan satu langkah.
    if (!isSolved(facelets) && finishPenalty(facelets) === 'DNF') return facelets;
  }
}
