// Mesin battle AI vs AI Arena — wasit logis bersama.
// Dipakai Worker arena-battle (server ruang, lintas perangkat) dan
// tuan rumah BroadcastChannel (cadangan satu browser). State logis
// diskret yang sama dengan Arena single (arena-rubik.ts) adalah wasit;
// fisika/three.js hanya panggung. Scramble random-state sama untuk
// kedua pemain, komitmen hash sebelum inspeksi, seed diungkap sesudah
// attempt di replay. Pemain hanya menerima kubusnya sendiri; tuan
// rumah/penonton menerima kedua kubus.
// Skor: keberhasilan dulu, lalu jumlah langkah, lalu waktu.
import {
  LEGAL_MOVES, MOVE_LIMIT, ILLEGAL_LIMIT, parseMove, applyMove, isSolved,
  solvedPercent, inspectionPenalty, finishPenalty, averageOf5, sha256Hex,
  chainHash, randomStateFacelets, truncateCentiseconds, SOLVED_FACELETS,
  type AttemptResult, type Penalty, type ReplayMove,
} from './arena-rubik.ts';

export type Slot = 'A' | 'B';
export type BattleCategory = 'step' | 'sequence';
export type BattlePhase = 'lobby' | 'inspect' | 'solve' | 'attempt-done' | 'match-done';
export type ViewerRole = 'host' | 'spectator' | Slot;

export const BATTLE_SOLVE_LIMIT_S = 300;
export const MAX_MODEL_NAME = 60;

export class BattleError extends Error {
  code: string;
  constructor(code: string, message: string) { super(message); this.code = code; }
}

export interface BattlePlayer {
  name: string;
  claimed: boolean;
  connected: boolean;
  ready: boolean;
  facelets: string;
  moves: ReplayMove[];
  illegalMoves: number;
  inspectionS: number;
  solveStartedAt: number | null;
  lastActionAt: number | null;
  thinkS: number;
  result: AttemptResult | null;
}

export interface BattleAttemptRecord {
  index: number;
  commitment: string;
  seed: string;
  /** Hanya mode uji lokal Worker: urutan scramble yang diungkap di replay. */
  scrambleMoves: string[] | null;
  initialFacelets: string;
  startedAt: number;
  moves: Record<Slot, ReplayMove[]>;
  results: Record<Slot, AttemptResult>;
  winner: Slot | 'draw';
}

export interface BattleReplay {
  version: 1;
  challenge: 'rubik-3x3';
  rules: string;
  mode: 'battle';
  slot: Slot;
  category: BattleCategory;
  attemptIndex: number;
  commitment: string;
  seed: string;
  scrambleMoves?: string[];
  initialFacelets: string;
  moves: ReplayMove[];
  result: AttemptResult;
  finalHash: string;
  modelName: string;
}

const blankPlayer = (slot: Slot): BattlePlayer => ({
  name: `Model ${slot}`, claimed: false, connected: false, ready: false,
  facelets: SOLVED_FACELETS, moves: [], illegalMoves: 0, inspectionS: 0,
  solveStartedAt: null, lastActionAt: null, thinkS: 0, result: null,
});

export function cleanModelName(raw: unknown, slot: Slot): string {
  if (typeof raw !== 'string') return `Model ${slot}`;
  const name = raw.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, MAX_MODEL_NAME);
  return name || `Model ${slot}`;
}

function randomSeed(): string {
  return [...crypto.getRandomValues(new Uint8Array(16))]
    .map((b) => b.toString(16).padStart(2, '0')).join('');
}

export interface BattleOptions {
  bestOf?: number;
  category?: BattleCategory;
  publishRanking?: boolean;
  seedGen?: () => string;
  /** Mode uji lokal saja: state awal dari urutan langkah yang diketahui. */
  testScrambleMoves?: string[] | null;
}

export class BattleMatch {
  bestOf: number;
  category: BattleCategory;
  publishRanking: boolean;
  phase: BattlePhase = 'lobby';
  players: Record<Slot, BattlePlayer> = { A: blankPlayer('A'), B: blankPlayer('B') };
  hostStarted = false;
  attemptIndex = 0;
  commitment = '';
  seed = '';
  scrambleMoves: string[] | null = null;
  initialFacelets = SOLVED_FACELETS;
  inspectionStartedAt: number | null = null;
  attempts: BattleAttemptRecord[] = [];
  wins: Record<Slot, number> = { A: 0, B: 0 };
  winner: Slot | 'draw' | null = null;
  createdAt: number;
  finishedAt: number | null = null;
  private seedGen: () => string;
  private testScrambleMoves: string[] | null;

  constructor(now: number, opts: BattleOptions = {}) {
    this.bestOf = [1, 3, 5].includes(opts.bestOf ?? 5) ? (opts.bestOf ?? 5) : 5;
    this.category = opts.category === 'sequence' ? 'sequence' : 'step';
    this.publishRanking = opts.publishRanking !== false;
    this.createdAt = now;
    this.seedGen = opts.seedGen ?? randomSeed;
    this.testScrambleMoves = opts.testScrambleMoves ?? null;
  }

  serialize(): string {
    return JSON.stringify({
      bestOf: this.bestOf, category: this.category, publishRanking: this.publishRanking,
      phase: this.phase, players: this.players, hostStarted: this.hostStarted,
      attemptIndex: this.attemptIndex, commitment: this.commitment, seed: this.seed,
      scrambleMoves: this.scrambleMoves, initialFacelets: this.initialFacelets,
      inspectionStartedAt: this.inspectionStartedAt, attempts: this.attempts,
      wins: this.wins, winner: this.winner, createdAt: this.createdAt,
      finishedAt: this.finishedAt, testScrambleMoves: this.testScrambleMoves,
    });
  }

  static restore(json: string, opts: BattleOptions = {}): BattleMatch {
    const d = JSON.parse(json);
    const m = new BattleMatch(d.createdAt, { ...opts, bestOf: d.bestOf, category: d.category, publishRanking: d.publishRanking, testScrambleMoves: d.testScrambleMoves });
    Object.assign(m, d);
    m.seedGen = opts.seedGen ?? randomSeed;
    return m;
  }

  claim(slot: Slot, name: unknown): void {
    const p = this.players[slot];
    p.claimed = true;
    p.connected = true;
    p.name = cleanModelName(name, slot);
  }

  setConnected(slot: Slot, connected: boolean): void {
    this.players[slot].connected = connected;
    if (!connected && this.phase === 'lobby') this.players[slot].ready = false;
  }

  /** Siap + tuan rumah mulai (urutan bebas) memulai attempt serentak. */
  async setReady(slot: Slot, ready: boolean, name: unknown, now: number): Promise<boolean> {
    const p = this.players[slot];
    if (!p.claimed) throw new BattleError('not-claimed', 'Slot belum diklaim.');
    if (name !== undefined) p.name = cleanModelName(name, slot);
    if (this.phase === 'lobby' || this.phase === 'attempt-done') p.ready = ready;
    return this.maybeStart(now);
  }

  async hostStart(now: number): Promise<boolean> {
    if (this.phase === 'match-done') return false;
    this.hostStarted = true;
    return this.maybeStart(now);
  }

  private async maybeStart(now: number): Promise<boolean> {
    if (this.phase !== 'lobby' && this.phase !== 'attempt-done') return false;
    if (!this.hostStarted || !this.players.A.ready || !this.players.B.ready) return false;
    await this.startAttempt(now);
    return true;
  }

  private async startAttempt(now: number): Promise<void> {
    this.attemptIndex = this.attempts.length + 1;
    this.seed = this.seedGen();
    if (this.testScrambleMoves?.length) {
      this.scrambleMoves = [...this.testScrambleMoves];
      this.initialFacelets = this.scrambleMoves.reduce(
        (f, notation) => applyMove(f, parseMove(notation)!), SOLVED_FACELETS);
    } else {
      this.scrambleMoves = null;
      this.initialFacelets = randomStateFacelets(this.seed);
    }
    this.commitment = await sha256Hex(`arena-rubik-3x3|${this.seed}|${this.initialFacelets}`);
    this.inspectionStartedAt = now;
    this.phase = 'inspect';
    for (const slot of ['A', 'B'] as Slot[]) {
      const p = this.players[slot];
      p.facelets = this.initialFacelets;
      p.moves = []; p.illegalMoves = 0; p.inspectionS = 0;
      p.solveStartedAt = null; p.lastActionAt = now; p.thinkS = 0; p.result = null;
    }
  }

  /** Deadline berikutnya untuk alarm server; tidak ada timer berkala. */
  nextDeadline(): number | null {
    if (this.phase === 'inspect' && this.inspectionStartedAt !== null) {
      const pending = (['A', 'B'] as Slot[]).some(
        (s) => !this.players[s].result && this.players[s].solveStartedAt === null);
      if (pending) return this.inspectionStartedAt + 17_000;
    }
    if ((this.phase === 'inspect' || this.phase === 'solve') && this.inspectionStartedAt !== null) {
      return this.inspectionStartedAt + (15 + BATTLE_SOLVE_LIMIT_S) * 1000;
    }
    return null;
  }

  /** Terapkan deadline yang lewat (inspeksi DNF / batas solve). */
  async tick(now: number): Promise<boolean> {
    if (this.phase !== 'inspect' && this.phase !== 'solve') return false;
    let changed = false;
    for (const slot of ['A', 'B'] as Slot[]) {
      const p = this.players[slot];
      if (p.result) continue;
      if (p.solveStartedAt === null && this.inspectionStartedAt !== null
        && now - this.inspectionStartedAt >= 17_000) {
        p.inspectionS = (now - this.inspectionStartedAt) / 1000;
        this.finishPlayer(slot, now, true);
        changed = true;
      } else if (p.solveStartedAt !== null
        && now - p.solveStartedAt >= BATTLE_SOLVE_LIMIT_S * 1000) {
        this.finishPlayer(slot, now, true);
        changed = true;
      }
    }
    if (changed) this.maybeFinishAttempt(now);
    return changed;
  }

  async applyMoves(slot: Slot, rawMoves: unknown, now: number): Promise<{ applied: string[] }> {
    if (this.phase !== 'inspect' && this.phase !== 'solve') {
      throw new BattleError('not-active', 'Attempt battle tidak aktif.');
    }
    const p = this.players[slot];
    if (p.result) throw new BattleError('already-finished', 'Attempt pemain ini sudah selesai.');
    const list = Array.isArray(rawMoves) ? rawMoves : [rawMoves];
    if (!list.length || list.length > MOVE_LIMIT) {
      throw new BattleError('bad-moves', 'Daftar langkah tidak sah.');
    }
    if (this.category === 'step' && list.length !== 1) {
      throw new BattleError('step-category', 'Kategori Step: satu langkah per panggilan.');
    }
    const applied: string[] = [];
    for (const raw of list) {
      if (p.result) break;
      const mv = parseMove(raw);
      if (!mv) {
        p.illegalMoves++;
        if (p.illegalMoves > ILLEGAL_LIMIT) {
          this.finishPlayer(slot, now, true);
          this.maybeFinishAttempt(now);
        }
        throw new BattleError('illegal-move', `Illegal move: ${String(raw)}. Legal: ${LEGAL_MOVES.join(' ')}`);
      }
      if (p.solveStartedAt === null) {
        const inspectionS = (now - (this.inspectionStartedAt ?? now)) / 1000;
        p.inspectionS = inspectionS;
        if (inspectionS >= 17) {
          this.finishPlayer(slot, now, true);
          this.maybeFinishAttempt(now);
          throw new BattleError('inspection-dnf', 'Inspeksi melewati 17 detik: DNF.');
        }
        p.solveStartedAt = now;
        this.phase = 'solve';
      }
      if (p.moves.length >= MOVE_LIMIT) {
        this.finishPlayer(slot, now, true);
        this.maybeFinishAttempt(now);
        throw new BattleError('move-limit', 'Batas langkah tercapai: DNF.');
      }
      if (p.lastActionAt !== null) p.thinkS += Math.max(0, (now - p.lastActionAt) / 1000);
      p.lastActionAt = now;
      p.facelets = applyMove(p.facelets, mv);
      const prev = p.moves.length ? p.moves[p.moves.length - 1].hash : this.commitment;
      const hash = await chainHash(prev, mv.notation, p.facelets);
      p.moves.push({ move: mv.notation, atMs: Math.round(now - (p.solveStartedAt ?? now)), hash });
      applied.push(mv.notation);
      if (isSolved(p.facelets)) this.finishPlayer(slot, now, false);
    }
    this.maybeFinishAttempt(now);
    return { applied };
  }

  finish(slot: Slot, now: number): void {
    if (this.phase !== 'inspect' && this.phase !== 'solve') return;
    const p = this.players[slot];
    if (p.result) return;
    if (p.solveStartedAt === null && this.inspectionStartedAt !== null) {
      p.inspectionS = (now - this.inspectionStartedAt) / 1000;
    }
    this.finishPlayer(slot, now, false);
    this.maybeFinishAttempt(now);
  }

  private finishPlayer(slot: Slot, now: number, forceDnf: boolean): void {
    const p = this.players[slot];
    if (p.result) return;
    const solved = isSolved(p.facelets) && !forceDnf && p.moves.length > 0;
    let penalty: Penalty = inspectionPenalty(p.inspectionS);
    if (!solved) penalty = !forceDnf && finishPenalty(p.facelets) === '+2' && p.moves.length > 0 ? '+2' : 'DNF';
    if (forceDnf) penalty = 'DNF';
    const rawTime = p.solveStartedAt !== null ? (now - p.solveStartedAt) / 1000 : 0;
    const timeS = penalty === 'DNF' ? null
      : truncateCentiseconds(rawTime + (penalty === '+2' ? 2 : 0));
    p.result = {
      solved, penalty, timeS,
      movesHtm: p.moves.length,
      movesQtm: p.moves.reduce((a, m) => a + (m.move.endsWith('2') ? 2 : 1), 0),
      illegalMoves: p.illegalMoves,
      inspectionS: Math.round(p.inspectionS * 100) / 100,
      thinkS: Math.round(p.thinkS * 100) / 100,
      executeS: Math.round(p.moves.length * 0.21 * 100) / 100,
    };
  }

  private maybeFinishAttempt(now: number): void {
    if (this.phase !== 'inspect' && this.phase !== 'solve') return;
    const a = this.players.A.result, b = this.players.B.result;
    if (!a || !b) return;
    const winner = compareResults(a, b);
    if (winner !== 'draw') this.wins[winner]++;
    this.attempts.push({
      index: this.attemptIndex, commitment: this.commitment, seed: this.seed,
      scrambleMoves: this.scrambleMoves, initialFacelets: this.initialFacelets,
      startedAt: this.inspectionStartedAt ?? now,
      moves: { A: [...this.players.A.moves], B: [...this.players.B.moves] },
      results: { A: a, B: b }, winner,
    });
    const needed = Math.floor(this.bestOf / 2) + 1;
    const clinched = this.wins.A >= needed || this.wins.B >= needed;
    if (clinched || this.attempts.length >= this.bestOf) {
      this.phase = 'match-done';
      this.finishedAt = now;
      this.winner = this.wins.A === this.wins.B ? 'draw' : this.wins.A > this.wins.B ? 'A' : 'B';
    } else {
      this.phase = 'attempt-done';
      this.hostStarted = false;
      this.players.A.ready = false;
      this.players.B.ready = false;
    }
  }

  replayFor(slot: Slot, attemptIndex = this.attempts.length): BattleReplay | null {
    const rec = this.attempts.find((x) => x.index === attemptIndex);
    if (!rec) return null;
    const moves = rec.moves[slot];
    return {
      version: 1, challenge: 'rubik-3x3', rules: 'arena-battle-1', mode: 'battle',
      slot, category: this.category, attemptIndex: rec.index,
      commitment: rec.commitment, seed: rec.seed,
      ...(rec.scrambleMoves ? { scrambleMoves: rec.scrambleMoves } : {}),
      initialFacelets: rec.initialFacelets, moves,
      result: rec.results[slot],
      finalHash: moves.length ? moves[moves.length - 1].hash : rec.commitment,
      modelName: this.players[slot].name,
    };
  }

  /** Verifikasi semua replay attempt terakhir; gerbang masuk ranking. */
  async verifyAttemptReplays(attemptIndex = this.attempts.length): Promise<boolean> {
    for (const slot of ['A', 'B'] as Slot[]) {
      const replay = this.replayFor(slot, attemptIndex);
      if (!replay || !(await verifyBattleReplay(replay)).ok) return false;
    }
    return true;
  }

  ao5(slot: Slot): number | 'DNF' | null {
    return averageOf5(this.attempts.map((x) => x.results[slot]));
  }

  /** Pandangan per peran: pemain tidak pernah menerima kubus lawan. */
  view(role: ViewerRole, now: number) {
    const playerView = (slot: Slot) => {
      const p = this.players[slot];
      const elapsed = p.result?.timeS ?? (p.solveStartedAt !== null
        ? Math.round(((now - p.solveStartedAt) / 1000) * 100) / 100 : 0);
      return {
        slot, name: p.name, claimed: p.claimed, connected: p.connected, ready: p.ready,
        facelets: p.facelets, moves_used: p.moves.length, move_limit: MOVE_LIMIT,
        illegal_moves: p.illegalMoves, solved_percent: solvedPercent(p.facelets),
        elapsed_s: elapsed, result: p.result, wins: this.wins[slot],
        last_move: p.moves.length ? p.moves[p.moves.length - 1].move : null,
      };
    };
    const summary = (slot: Slot) => {
      const v = playerView(slot);
      const { facelets: _f, last_move: _l, ...rest } = v;
      return rest;
    };
    const base = {
      phase: this.phase, category: this.category, best_of: this.bestOf,
      attempt_index: this.attemptIndex, attempts_played: this.attempts.length,
      commitment: this.commitment || null,
      inspection_started_at: this.inspectionStartedAt,
      inspection_ends_at: this.inspectionStartedAt !== null ? this.inspectionStartedAt + 15_000 : null,
      server_now: now, host_started: this.hostStarted,
      wins: { ...this.wins }, winner: this.winner,
      publish_ranking: this.publishRanking,
      history: this.attempts.map((x) => ({
        index: x.index, winner: x.winner, commitment: x.commitment,
        results: x.results,
        names: { A: this.players.A.name, B: this.players.B.name },
      })),
      ao5: { A: this.ao5('A'), B: this.ao5('B') },
    };
    if (role === 'A' || role === 'B') {
      const other: Slot = role === 'A' ? 'B' : 'A';
      return { ...base, role, you: playerView(role), opponent: summary(other) };
    }
    return { ...base, role, players: { A: playerView('A'), B: playerView('B') } };
  }

  /** State WebMCP pemain: hanya kubusnya sendiri, ringkas. */
  webMcpState(slot: Slot, now: number) {
    const p = this.players[slot];
    const inspectionLeft = (this.phase === 'inspect' || this.phase === 'solve')
      && p.solveStartedAt === null && this.inspectionStartedAt !== null
      ? Math.max(0, 15 - (now - this.inspectionStartedAt) / 1000) : 0;
    return {
      challenge: 'rubik-3x3', mode: 'battle', slot, category: this.category,
      phase: this.phase === 'lobby' ? 'idle'
        : this.phase === 'attempt-done' || this.phase === 'match-done' ? 'done'
        : p.solveStartedAt !== null ? 'solve' : 'inspect',
      facelets: p.facelets,
      orientation: { up: 'white', front: 'green' },
      moves_used: p.moves.length, move_limit: MOVE_LIMIT,
      illegal_moves: p.illegalMoves,
      inspection_left_s: Math.round(inspectionLeft * 10) / 10,
      elapsed_s: p.result?.timeS ?? (p.solveStartedAt !== null
        ? Math.round(((now - p.solveStartedAt) / 1000) * 100) / 100 : 0),
      solved_percent: solvedPercent(p.facelets),
      attempt_index: this.attemptIndex, best_of: this.bestOf,
      wins: { ...this.wins },
      legal_moves: [...LEGAL_MOVES],
    };
  }
}

/** Keberhasilan > penalti > langkah > waktu. */
export function compareResults(a: AttemptResult, b: AttemptResult): Slot | 'draw' {
  if (a.solved !== b.solved) return a.solved ? 'A' : 'B';
  const rank = (r: AttemptResult) => (r.penalty === 'none' ? 0 : r.penalty === '+2' ? 1 : 2);
  if (rank(a) !== rank(b)) return rank(a) < rank(b) ? 'A' : 'B';
  if (a.solved && a.movesHtm !== b.movesHtm) return a.movesHtm < b.movesHtm ? 'A' : 'B';
  const ta = a.timeS ?? Infinity, tb = b.timeS ?? Infinity;
  if (ta !== tb) return ta < tb ? 'A' : 'B';
  if (a.movesHtm !== b.movesHtm) return a.movesHtm < b.movesHtm ? 'A' : 'B';
  return 'draw';
}

export async function verifyBattleReplay(
  replay: BattleReplay,
): Promise<{ ok: boolean; reason: string }> {
  const commitment = await sha256Hex(`arena-rubik-3x3|${replay.seed}|${replay.initialFacelets}`);
  if (commitment !== replay.commitment) return { ok: false, reason: 'commitment-mismatch' };
  let facelets: string;
  if (replay.scrambleMoves?.length) {
    facelets = SOLVED_FACELETS;
    for (const notation of replay.scrambleMoves) {
      const mv = parseMove(notation);
      if (!mv) return { ok: false, reason: 'scramble-parse' };
      facelets = applyMove(facelets, mv);
    }
  } else {
    facelets = randomStateFacelets(replay.seed);
  }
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
  if (replay.moves.length !== replay.result.movesHtm) return { ok: false, reason: 'moves-mismatch' };
  return { ok: true, reason: 'ok' };
}
