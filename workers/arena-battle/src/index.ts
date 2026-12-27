// Worker khusus battle Arena AI — TERPISAH dari Worker situs
// `free-toolkits` (jangan pernah deploy ke nama itu / `fee-toolkits`).
// Route produksi: arc.ai.id/api/arena/* (lebih spesifik dari route
// situs). Satu Durable Object SQLite per ruang pertandingan adalah
// wasit; WebSocket Hibernation API (ctx.acceptWebSocket) wajib agar
// ruang idle tidak menagih duration. Tidak ada timer berkala server:
// deadline disimpan sebagai timestamp, alarm DO untuk deadline penting
// dan penghapusan ruang. Storage hanya checkpoint (buat/klaim/mulai/
// selesai/putus), bukan per langkah — langkah hidup di memori +
// attachment WebSocket pemain dan dipulihkan sesudah hibernasi.
// Mode battle online BUKAN zero-upload (pengecualian disetujui Aris
// 2026-12-27): server melihat IP, nama model isian pengguna, langkah,
// state, dan waktu. Tanpa akun/cookie/chat/analytics; replay tidak
// disimpan server; ruang dihapus alarm.
import { DurableObject } from 'cloudflare:workers';
import {
  BattleMatch, BattleError, type Slot, type ViewerRole,
} from '../../../src/lib/arena-battle-core.ts';
import { sha256Hex, chainHash, applyMove, parseMove, solvedPercent } from '../../../src/lib/arena-rubik.ts';

// --- Tipe minimal runtime Cloudflare (tanpa dependensi baru) ---
interface SqlStorage { exec(query: string, ...bindings: unknown[]): { toArray(): Record<string, unknown>[] } }
interface DOStorage {
  sql: SqlStorage;
  setAlarm(scheduledTime: number): Promise<void>;
  deleteAll(): Promise<void>;
}
interface DOState {
  storage: DOStorage;
  acceptWebSocket(ws: WebSocket): void;
  getWebSockets(): WebSocket[];
  setWebSocketAutoResponse(pair: unknown): void;
  blockConcurrencyWhile<T>(fn: () => Promise<T>): Promise<T>;
}
interface DONamespace {
  idFromName(name: string): unknown;
  get(id: unknown): { fetch(input: string, init?: RequestInit): Promise<Response> };
}
interface RateLimiter { limit(opts: { key: string }): Promise<{ success: boolean }> }
export interface Env {
  BATTLE_ROOM: DONamespace;
  RANKING: DONamespace;
  CREATE_LIMIT?: RateLimiter;
  JOIN_LIMIT?: RateLimiter;
  ARENA_BATTLE_ENABLED?: string;
  ARENA_TOKEN_PEPPER?: string;
  ARENA_BATTLE_TEST_MODE?: string;
}
declare module 'cloudflare:workers' {
  export class DurableObject<E = unknown> {
    constructor(ctx: unknown, env: E);
  }
}
declare const WebSocketPair: new () => Record<string, WebSocket>;
declare const WebSocketRequestResponsePair: new (req: string, res: string) => unknown;

const MAX_SPECTATORS = 200;
const MAX_MESSAGE_BYTES = 2048;
const LOBBY_TTL_MS = 30 * 60_000;
const MATCH_TTL_MS = 2 * 60 * 60_000;
const DELETE_AFTER_FINISH_MS = 60 * 60_000;
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

const json = (data: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'no-referrer',
      ...extra,
    },
  });

function randomToken(): string {
  return [...crypto.getRandomValues(new Uint8Array(32))]
    .map((b) => b.toString(16).padStart(2, '0')).join('');
}
function randomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return [...bytes].map((b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}
async function tokenHash(env: Env, token: string): Promise<string> {
  return sha256Hex(`${env.ARENA_TOKEN_PEPPER ?? ''}|arena-token|${token}`);
}
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// Rate limit: binding Rate Limiting API bila ada (produksi), cadangan
// token bucket per-isolate untuk lokal. Kunci = hash IP, IP mentah
// tidak disimpan/dilog.
const localBuckets = new Map<string, { count: number; resetAt: number }>();
async function rateLimit(
  limiter: RateLimiter | undefined, key: string, max: number, windowMs: number,
): Promise<boolean> {
  if (limiter) {
    try { return (await limiter.limit({ key })).success; } catch { return true; }
  }
  const now = Date.now();
  const bucket = localBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    localBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  bucket.count++;
  return bucket.count <= max;
}
async function ipKey(request: Request, scope: string): Promise<string> {
  const ip = request.headers.get('cf-connecting-ip')
    ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    ?? 'local';
  return `${scope}:${(await sha256Hex(ip)).slice(0, 24)}`;
}

function corsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get('origin') ?? '';
  try {
    const host = new URL(origin).hostname;
    if (host === 'localhost' || host === '127.0.0.1') {
      return { 'access-control-allow-origin': origin, vary: 'origin' };
    }
  } catch { /* same-origin produksi: tanpa CORS */ }
  return {};
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;
    const cors = corsHeaders(request);
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: { ...cors, 'access-control-allow-methods': 'GET,POST', 'access-control-allow-headers': 'content-type' },
      });
    }
    if (path === '/api/arena/health') return json({ ok: true, service: 'arena-battle' }, 200, cors);
    if (path === '/api/arena/ranking' && request.method === 'GET') {
      const stub = env.RANKING.get(env.RANKING.idFromName('global'));
      const res = await stub.fetch('https://ranking/ranking');
      return json(await res.json(), 200, { ...cors, 'cache-control': 'public, max-age=15' });
    }
    if (path === '/api/arena/rooms' && request.method === 'POST') {
      if (env.ARENA_BATTLE_ENABLED === '0') {
        return json({ error: 'battle-disabled' }, 503, cors);
      }
      if (!(await rateLimit(env.CREATE_LIMIT, await ipKey(request, 'create'), 5, 60_000))) {
        return json({ error: 'rate-limited' }, 429, cors);
      }
      const bodyText = await request.text();
      if (bodyText.length > MAX_MESSAGE_BYTES) return json({ error: 'too-large' }, 413, cors);
      let body: Record<string, unknown> = {};
      try { body = bodyText ? JSON.parse(bodyText) : {}; } catch { return json({ error: 'bad-json' }, 400, cors); }
      const testScrambleMoves = env.ARENA_BATTLE_TEST_MODE === '1'
        && Array.isArray(body.testScrambleMoves)
        ? (body.testScrambleMoves as unknown[]).filter((m) => typeof m === 'string').slice(0, 30) as string[]
        : null;
      const testMode = !!testScrambleMoves?.length;
      for (let attempt = 0; attempt < 5; attempt++) {
        const code = randomCode();
        const tokens = { host: randomToken(), A: randomToken(), B: randomToken(), spectator: randomToken() };
        const tokenHashes: Record<string, string> = {};
        for (const [role, token] of Object.entries(tokens)) tokenHashes[role] = await tokenHash(env, token);
        const stub = env.BATTLE_ROOM.get(env.BATTLE_ROOM.idFromName(code));
        const res = await stub.fetch('https://room/init', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            code, tokenHashes,
            bestOf: body.bestOf, category: body.category,
            publishRanking: body.publishRanking !== false,
            testMode, testScrambleMoves,
          }),
        });
        if (res.status === 409) continue;
        if (!res.ok) return json({ error: 'room-create-failed' }, 500, cors);
        const info = await res.json() as { expiresAt: number };
        return json({ code, tokens, expiresAt: info.expiresAt, testMode }, 201, cors);
      }
      return json({ error: 'code-collision' }, 500, cors);
    }
    const wsMatch = path.match(/^\/api\/arena\/rooms\/([A-Z2-9]{6})\/ws$/);
    if (wsMatch && request.headers.get('upgrade')?.toLowerCase() === 'websocket') {
      if (!(await rateLimit(env.JOIN_LIMIT, await ipKey(request, 'join'), 30, 60_000))) {
        return json({ error: 'rate-limited' }, 429, cors);
      }
      const stub = env.BATTLE_ROOM.get(env.BATTLE_ROOM.idFromName(wsMatch[1]));
      return stub.fetch(request);
    }
    return json({ error: 'not-found' }, 404, cors);
  },
};

interface RoomMeta {
  code: string;
  tokenHashes: Record<string, string>;
  prevTokenHashes: Record<string, { hash: string; expiresAt: number }>;
  createdAt: number;
  expiresAt: number;
  deleteAt: number | null;
  testMode: boolean;
  rankingSubmitted: string[];
  storageWrites: number;
}
interface Attachment {
  role: ViewerRole | null;
  name?: string;
  moves?: string;
  solveStartedAt?: number | null;
  inspectionS?: number;
  illegalMoves?: number;
  thinkS?: number;
}

export class BattleRoom extends DurableObject<Env> {
  private ctx: DOState;
  private env: Env;
  private match: BattleMatch | null = null;
  private meta: RoomMeta | null = null;
  private buckets = new Map<WebSocket, { count: number; resetAt: number }>();

  constructor(ctx: DOState, env: Env) {
    super(ctx as never, env);
    this.ctx = ctx;
    this.env = env;
    try {
      this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    } catch { /* runtime lokal lama: ping ditangani manual */ }
    void this.ctx.blockConcurrencyWhile(async () => { await this.load(); });
  }

  private async load(): Promise<void> {
    this.ctx.storage.sql.exec(
      'CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)');
    const rows = this.ctx.storage.sql.exec("SELECT v FROM kv WHERE k = 'room'").toArray();
    if (!rows.length) return;
    const data = JSON.parse(String(rows[0].v)) as { meta: RoomMeta; match: string };
    this.meta = data.meta;
    this.match = BattleMatch.restore(data.match);
    // Pulihkan langkah sesudah hibernasi dari attachment pemain.
    for (const ws of this.ctx.getWebSockets()) {
      const att = (ws as unknown as { deserializeAttachment(): Attachment | null })
        .deserializeAttachment?.();
      if (!att || (att.role !== 'A' && att.role !== 'B') || !att.moves) continue;
      const slot = att.role;
      const notations = att.moves.split(' ').filter(Boolean);
      const p = this.match.players[slot];
      if (notations.length <= p.moves.length) continue;
      let facelets = this.match.initialFacelets;
      let prev = this.match.commitment;
      p.moves = [];
      for (const notation of notations) {
        const mv = parseMove(notation);
        if (!mv) break;
        facelets = applyMove(facelets, mv);
        prev = await chainHash(prev, mv.notation, facelets);
        p.moves.push({ move: mv.notation, atMs: 0, hash: prev });
      }
      p.facelets = facelets;
      p.solveStartedAt = att.solveStartedAt ?? p.solveStartedAt;
      p.inspectionS = att.inspectionS ?? p.inspectionS;
      p.illegalMoves = att.illegalMoves ?? p.illegalMoves;
      p.thinkS = att.thinkS ?? p.thinkS;
      p.connected = true;
      if (this.match.phase === 'inspect') this.match.phase = 'solve';
    }
  }

  private persist(): void {
    if (!this.match || !this.meta) return;
    this.meta.storageWrites++;
    this.ctx.storage.sql.exec(
      "INSERT INTO kv (k, v) VALUES ('room', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v",
      JSON.stringify({ meta: this.meta, match: this.match.serialize() }));
    void this.scheduleAlarm();
  }

  private async scheduleAlarm(): Promise<void> {
    if (!this.meta || !this.match) return;
    const candidates = [this.meta.expiresAt];
    const deadline = this.match.nextDeadline();
    if (deadline) candidates.push(deadline);
    if (this.meta.deleteAt) candidates.push(this.meta.deleteAt);
    await this.ctx.storage.setAlarm(Math.min(...candidates));
  }

  async alarm(): Promise<void> {
    if (!this.meta || !this.match) return;
    const now = Date.now();
    const deleteAt = this.meta.deleteAt ?? this.meta.expiresAt;
    if (now >= deleteAt) {
      for (const ws of this.ctx.getWebSockets()) {
        try { ws.close(1001, 'room-expired'); } catch { /* sudah tutup */ }
      }
      await this.ctx.storage.deleteAll();
      this.match = null;
      this.meta = null;
      return;
    }
    const before = this.match.attempts.length;
    if (await this.match.tick(now)) {
      await this.afterAttemptChange(before);
      this.persist();
      this.broadcastViews();
    }
    await this.scheduleAlarm();
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/init' && request.method === 'POST') {
      if (this.meta) return json({ error: 'exists' }, 409);
      const body = await request.json() as {
        code: string; tokenHashes: Record<string, string>; bestOf?: number;
        category?: string; publishRanking?: boolean; testMode?: boolean;
        testScrambleMoves?: string[] | null;
      };
      const now = Date.now();
      this.match = new BattleMatch(now, {
        bestOf: body.bestOf,
        category: body.category === 'sequence' ? 'sequence' : 'step',
        publishRanking: body.publishRanking !== false,
        testScrambleMoves: body.testMode ? body.testScrambleMoves ?? null : null,
      });
      this.meta = {
        code: body.code, tokenHashes: body.tokenHashes, prevTokenHashes: {},
        createdAt: now, expiresAt: now + MATCH_TTL_MS, deleteAt: null,
        testMode: !!body.testMode, rankingSubmitted: [], storageWrites: 0,
      };
      // Umur lobby lebih pendek: alarm pertama di batas lobby bila
      // pertandingan belum mulai (diperpanjang saat attempt mulai).
      this.meta.expiresAt = now + LOBBY_TTL_MS;
      this.persist();
      return json({ code: body.code, expiresAt: this.meta.expiresAt });
    }
    if (request.headers.get('upgrade')?.toLowerCase() === 'websocket') {
      if (!this.meta || !this.match) return json({ error: 'room-not-found' }, 404);
      const pair = new WebSocketPair();
      const client = pair[0] as WebSocket;
      const server = pair[1] as WebSocket;
      this.ctx.acceptWebSocket(server);
      (server as unknown as { serializeAttachment(a: Attachment): void })
        .serializeAttachment({ role: null });
      return new Response(null, { status: 101, webSocket: client } as ResponseInit);
    }
    return json({ error: 'not-found' }, 404);
  }

  private attachment(ws: WebSocket): Attachment {
    return (ws as unknown as { deserializeAttachment(): Attachment | null })
      .deserializeAttachment?.() ?? { role: null };
  }
  private setAttachment(ws: WebSocket, att: Attachment): void {
    (ws as unknown as { serializeAttachment(a: Attachment): void }).serializeAttachment(att);
  }
  private send(ws: WebSocket, data: unknown): void {
    try { ws.send(JSON.stringify(data)); } catch { /* koneksi mati */ }
  }

  private broadcastViews(): void {
    if (!this.match) return;
    const now = Date.now();
    for (const ws of this.ctx.getWebSockets()) {
      const att = this.attachment(ws);
      if (!att.role) continue;
      this.send(ws, { type: 'view', view: this.match.view(att.role, now) });
    }
  }

  private async afterAttemptChange(attemptsBefore: number): Promise<void> {
    if (!this.match || !this.meta) return;
    if (this.match.phase === 'inspect' || this.match.phase === 'solve') {
      // Pertandingan berjalan: umur ruang maks 2 jam dari pembuatan.
      this.meta.expiresAt = this.meta.createdAt + MATCH_TTL_MS;
    }
    if (this.match.phase === 'match-done' && !this.meta.deleteAt) {
      this.meta.deleteAt = Date.now() + DELETE_AFTER_FINISH_MS;
      this.meta.expiresAt = Math.max(this.meta.expiresAt, this.meta.deleteAt);
    }
    // Ranking: hanya attempt dengan replay hash terverifikasi server
    // ruang, hanya bila tuan rumah menerbitkan, tidak pernah mode uji.
    if (this.match.attempts.length > attemptsBefore
      && this.match.publishRanking && !this.meta.testMode) {
      const rec = this.match.attempts[this.match.attempts.length - 1];
      const key = `${this.meta.code}:${rec.index}`;
      if (!this.meta.rankingSubmitted.includes(key)
        && await this.match.verifyAttemptReplays(rec.index)) {
        this.meta.rankingSubmitted.push(key);
        const stub = this.env.RANKING.get(this.env.RANKING.idFromName('global'));
        await stub.fetch('https://ranking/record', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            kind: 'attempt', id: key, at: Date.now(), category: this.match.category,
            names: { A: this.match.players.A.name, B: this.match.players.B.name },
            results: rec.results, winner: rec.winner,
            replayHashes: {
              A: this.match.replayFor('A', rec.index)?.finalHash,
              B: this.match.replayFor('B', rec.index)?.finalHash,
            },
            matchDone: this.match.phase === 'match-done',
            matchWinner: this.match.winner, wins: this.match.wins,
            bestOf: this.match.bestOf,
          }),
        }).catch(() => { /* ranking gagal tidak menggagalkan pertandingan */ });
      }
    }
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (!this.match || !this.meta) { ws.close(1001, 'room-gone'); return; }
    const text = typeof message === 'string' ? message : new TextDecoder().decode(message);
    if (text === 'ping') { this.send(ws, { type: 'pong' }); return; }
    if (text.length > MAX_MESSAGE_BYTES) {
      this.send(ws, { type: 'error', code: 'too-large', message: 'Pesan terlalu besar.' });
      return;
    }
    // Token bucket per koneksi: maks 60 pesan/detik.
    const now = Date.now();
    const bucket = this.buckets.get(ws);
    if (!bucket || bucket.resetAt <= now) this.buckets.set(ws, { count: 1, resetAt: now + 1000 });
    else if (++bucket.count > 60) {
      this.send(ws, { type: 'error', code: 'rate-limited', message: 'Terlalu banyak pesan.' });
      return;
    }
    let msg: Record<string, unknown>;
    try { msg = JSON.parse(text); } catch {
      this.send(ws, { type: 'error', code: 'bad-json', message: 'JSON tidak sah.' });
      return;
    }
    const att = this.attachment(ws);
    try {
      if (!att.role) { await this.handleAuth(ws, msg); return; }
      await this.handleMessage(ws, att, msg);
    } catch (err) {
      const code = err instanceof BattleError ? err.code : 'internal';
      const messageText = err instanceof Error ? err.message : 'Kesalahan server.';
      this.send(ws, { type: 'error', code, message: messageText, id: msg.id ?? null });
      // Langkah ilegal tetap mengubah hitungan: siarkan pandangan baru.
      if (code === 'illegal-move') { this.persist(); this.broadcastViews(); }
    }
  }

  private async handleAuth(ws: WebSocket, msg: Record<string, unknown>): Promise<void> {
    if (msg.type !== 'auth' || typeof msg.token !== 'string'
      || !['host', 'A', 'B', 'spectator'].includes(String(msg.role))) {
      this.send(ws, { type: 'error', code: 'auth-required', message: 'Autentikasi peran diperlukan.' });
      ws.close(1008, 'auth-required');
      return;
    }
    const role = msg.role as ViewerRole;
    const hash = await tokenHash(this.env, msg.token);
    const expected = this.meta!.tokenHashes[role];
    const prev = this.meta!.prevTokenHashes[role];
    const prevOk = prev && prev.expiresAt > Date.now() && safeEqual(hash, prev.hash);
    if (!safeEqual(hash, expected) && !prevOk) {
      this.send(ws, { type: 'error', code: 'bad-token', message: 'Token peran tidak sah.' });
      ws.close(1008, 'bad-token');
      return;
    }
    if (role === 'spectator') {
      const spectators = this.ctx.getWebSockets()
        .filter((s) => s !== ws && this.attachment(s).role === 'spectator').length;
      if (spectators >= MAX_SPECTATORS) {
        this.send(ws, { type: 'error', code: 'room-full', message: 'Penonton penuh (200).' });
        ws.close(1008, 'room-full');
        return;
      }
    }
    // Satu koneksi aktif per peran tuan rumah/pemain: yang lama diganti.
    if (role !== 'spectator') {
      for (const other of this.ctx.getWebSockets()) {
        if (other !== ws && this.attachment(other).role === role) {
          try { other.close(1000, 'replaced'); } catch { /* abaikan */ }
        }
      }
    }
    const name = typeof msg.name === 'string' ? msg.name : undefined;
    if (role === 'A' || role === 'B') this.match!.claim(role, name);
    this.setAttachment(ws, { role, name });
    // Rotasi token tuan rumah/pemain tiap koneksi (token lama berlaku
    // 60 detik untuk reconnect yang responsnya hilang). Penonton
    // memakai tautan bersama, tanpa rotasi.
    let rotated: string | null = null;
    if (role !== 'spectator') {
      rotated = randomToken();
      this.meta!.prevTokenHashes[role] = {
        hash: this.meta!.tokenHashes[role], expiresAt: Date.now() + 60_000,
      };
      this.meta!.tokenHashes[role] = await tokenHash(this.env, rotated);
    }
    this.persist();
    this.send(ws, {
      type: 'auth-ok', role, code: this.meta!.code, token: rotated,
      view: this.match!.view(role, Date.now()),
      state: role === 'A' || role === 'B' ? this.match!.webMcpState(role, Date.now()) : null,
    });
    this.broadcastViews();
  }

  private async handleMessage(
    ws: WebSocket, att: Attachment, msg: Record<string, unknown>,
  ): Promise<void> {
    const role = att.role!;
    const now = Date.now();
    const attemptsBefore = this.match!.attempts.length;
    switch (msg.type) {
      case 'ready': {
        if (role !== 'A' && role !== 'B') throw new BattleError('forbidden', 'Hanya pemain yang bisa siap.');
        const started = await this.match!.setReady(role, msg.ready !== false, msg.name, now);
        this.persist();
        this.broadcastViews();
        if (started) await this.afterAttemptChange(attemptsBefore);
        break;
      }
      case 'start': {
        if (role !== 'host') throw new BattleError('forbidden', 'Hanya tuan rumah yang bisa memulai.');
        const started = await this.match!.hostStart(now);
        if (started) await this.afterAttemptChange(attemptsBefore);
        this.persist();
        this.broadcastViews();
        break;
      }
      case 'move': {
        if (role !== 'A' && role !== 'B') throw new BattleError('forbidden', 'Hanya pemain yang bisa melangkah.');
        const raw = Array.isArray(msg.moves) ? msg.moves : msg.move;
        const { applied } = await this.match!.applyMoves(role, raw, now);
        const p = this.match!.players[role];
        // Attachment ringkas untuk pemulihan hibernasi (tanpa storage).
        this.setAttachment(ws, {
          role, name: att.name,
          moves: p.moves.map((m) => m.move).join(' '),
          solveStartedAt: p.solveStartedAt, inspectionS: p.inspectionS,
          illegalMoves: p.illegalMoves, thinkS: p.thinkS,
        });
        this.send(ws, {
          type: 'ack', id: msg.id ?? null, applied,
          state: this.match!.webMcpState(role, Date.now()),
          result: p.result,
        });
        // Delta ke tuan rumah/penonton; lawan hanya progres ringkas.
        for (const other of this.ctx.getWebSockets()) {
          if (other === ws) continue;
          const otherRole = this.attachment(other).role;
          if (otherRole === 'host' || otherRole === 'spectator') {
            this.send(other, {
              type: 'delta', slot: role, moves: applied, facelets: p.facelets,
              moves_used: p.moves.length, solved_percent: solvedPercent(p.facelets),
              last_move: applied[applied.length - 1] ?? null, result: p.result,
            });
          } else if (otherRole === 'A' || otherRole === 'B') {
            this.send(other, {
              type: 'opponent-progress', moves_used: p.moves.length,
              finished: !!p.result, result: p.result,
            });
          }
        }
        if (this.match!.attempts.length > attemptsBefore || p.result) {
          await this.afterAttemptChange(attemptsBefore);
          this.persist();
          this.broadcastViews();
          this.sendReplays();
        }
        break;
      }
      case 'finish': {
        if (role !== 'A' && role !== 'B') throw new BattleError('forbidden', 'Hanya pemain yang bisa selesai.');
        this.match!.finish(role, now);
        await this.afterAttemptChange(attemptsBefore);
        this.persist();
        this.send(ws, {
          type: 'ack', id: msg.id ?? null,
          state: this.match!.webMcpState(role, Date.now()),
          result: this.match!.players[role].result,
        });
        this.broadcastViews();
        if (this.match!.attempts.length > attemptsBefore) this.sendReplays();
        break;
      }
      case 'get-state': {
        if (role !== 'A' && role !== 'B') throw new BattleError('forbidden', 'State pemain saja.');
        this.send(ws, {
          type: 'state', id: msg.id ?? null,
          state: this.match!.webMcpState(role, Date.now()),
        });
        break;
      }
      case 'get-result': {
        const view = this.match!.view(role, Date.now());
        this.send(ws, { type: 'result', id: msg.id ?? null, view });
        break;
      }
      default:
        throw new BattleError('bad-message', 'Jenis pesan tidak dikenal.');
    }
  }

  private sendReplays(): void {
    if (!this.match) return;
    const index = this.match.attempts.length;
    if (!index) return;
    for (const ws of this.ctx.getWebSockets()) {
      const role = this.attachment(ws).role;
      if (!role) continue;
      if (role === 'A' || role === 'B') {
        this.send(ws, { type: 'replay', replay: this.match.replayFor(role, index) });
      } else {
        this.send(ws, {
          type: 'replays',
          replays: { A: this.match.replayFor('A', index), B: this.match.replayFor('B', index) },
        });
      }
    }
  }

  async webSocketClose(ws: WebSocket): Promise<void> { this.handleDisconnect(ws); }
  async webSocketError(ws: WebSocket): Promise<void> { this.handleDisconnect(ws); }

  private handleDisconnect(ws: WebSocket): void {
    this.buckets.delete(ws);
    if (!this.match || !this.meta) return;
    const att = this.attachment(ws);
    if (att.role === 'A' || att.role === 'B') {
      const stillConnected = this.ctx.getWebSockets()
        .some((s) => s !== ws && this.attachment(s).role === att.role);
      if (!stillConnected) {
        // Jam pertandingan tetap berjalan; checkpoint agar reconnect
        // (atau hibernasi) memulihkan langkah terakhir.
        this.match.setConnected(att.role, false);
        this.persist();
        this.broadcastViews();
      }
    }
  }
}

// --- Papan data & ranking: hanya attempt battle online dengan replay
// hash terverifikasi server ruang. Identitas model self-reported
// (nama isian pengguna), BUKAN leaderboard resmi global: siapa pun
// bisa memakai nama apa pun dan memainkan pertandingan mudah. ---
interface RankingModel {
  name: string; category: string; attempts: number; solved: number;
  wins: number; losses: number; draws: number;
  movesSolvedTotal: number; bestTimeS: number | null; lastAt: number;
}
interface RankingMatch {
  at: number; category: string; names: { A: string; B: string };
  winner: Slot | 'draw'; wins: { A: number; B: number }; bestOf: number;
  attempts: { index: number; winner: Slot | 'draw'; results: Record<Slot, unknown> }[];
}

export class RankingBoard extends DurableObject<Env> {
  private ctx: DOState;
  private models: Record<string, RankingModel> = {};
  private matches: RankingMatch[] = [];
  private seen: string[] = [];
  private pendingAttempts: Record<string, RankingMatch['attempts']> = {};

  constructor(ctx: DOState, env: Env) {
    super(ctx as never, env);
    this.ctx = ctx;
    void this.ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(
        'CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)');
      const rows = this.ctx.storage.sql.exec("SELECT v FROM kv WHERE k = 'ranking'").toArray();
      if (rows.length) {
        const d = JSON.parse(String(rows[0].v));
        this.models = d.models ?? {};
        this.matches = d.matches ?? [];
        this.seen = d.seen ?? [];
        this.pendingAttempts = d.pendingAttempts ?? {};
      }
    });
  }

  private persist(): void {
    this.ctx.storage.sql.exec(
      "INSERT INTO kv (k, v) VALUES ('ranking', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v",
      JSON.stringify({
        models: this.models, matches: this.matches,
        seen: this.seen.slice(-2000), pendingAttempts: this.pendingAttempts,
      }));
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/ranking' && request.method === 'GET') {
      const models = Object.values(this.models).map((m) => ({
        ...m,
        solveRate: m.attempts ? Math.round((m.solved / m.attempts) * 1000) / 10 : 0,
        avgMovesSolved: m.solved ? Math.round((m.movesSolvedTotal / m.solved) * 10) / 10 : null,
      })).sort((a, b) =>
        b.wins - a.wins || b.solved - a.solved
        || (a.avgMovesSolved ?? Infinity) - (b.avgMovesSolved ?? Infinity)
        || (a.bestTimeS ?? Infinity) - (b.bestTimeS ?? Infinity));
      return json({
        generatedAt: Date.now(),
        disclaimer: 'self-reported-model-names-not-official-leaderboard',
        models: models.slice(0, 100),
        matches: this.matches.slice(0, 50),
      });
    }
    if (url.pathname === '/record' && request.method === 'POST') {
      const body = await request.json() as {
        id: string; at: number; category: string;
        names: { A: string; B: string };
        results: Record<Slot, { solved: boolean; movesHtm: number; timeS: number | null }>;
        winner: Slot | 'draw'; matchDone: boolean;
        matchWinner: Slot | 'draw' | null; wins: { A: number; B: number }; bestOf: number;
      };
      if (this.seen.includes(body.id)) return json({ ok: true, duplicate: true });
      this.seen.push(body.id);
      const roomKey = body.id.split(':')[0];
      for (const slot of ['A', 'B'] as Slot[]) {
        const name = body.names[slot];
        const key = `${name.toLowerCase()}|${body.category}`;
        const model = this.models[key] ?? {
          name, category: body.category, attempts: 0, solved: 0,
          wins: 0, losses: 0, draws: 0, movesSolvedTotal: 0,
          bestTimeS: null, lastAt: body.at,
        };
        const r = body.results[slot];
        model.attempts++;
        if (r.solved) {
          model.solved++;
          model.movesSolvedTotal += r.movesHtm;
          if (r.timeS !== null) {
            model.bestTimeS = model.bestTimeS === null ? r.timeS : Math.min(model.bestTimeS, r.timeS);
          }
        }
        model.lastAt = body.at;
        this.models[key] = model;
      }
      (this.pendingAttempts[roomKey] ??= []).push({
        index: this.pendingAttempts[roomKey].length + 1,
        winner: body.winner, results: body.results,
      });
      if (body.matchDone) {
        for (const slot of ['A', 'B'] as Slot[]) {
          const key = `${body.names[slot].toLowerCase()}|${body.category}`;
          const model = this.models[key];
          if (!model) continue;
          if (body.matchWinner === 'draw') model.draws++;
          else if (body.matchWinner === slot) model.wins++;
          else model.losses++;
        }
        this.matches.unshift({
          at: body.at, category: body.category, names: body.names,
          winner: body.matchWinner ?? 'draw', wins: body.wins, bestOf: body.bestOf,
          attempts: this.pendingAttempts[roomKey] ?? [],
        });
        this.matches = this.matches.slice(0, 100);
        delete this.pendingAttempts[roomKey];
      }
      // Batas model: buang yang paling lama tidak aktif.
      const keys = Object.keys(this.models);
      if (keys.length > 1000) {
        keys.sort((a, b) => this.models[a].lastAt - this.models[b].lastAt);
        for (const key of keys.slice(0, keys.length - 1000)) delete this.models[key];
      }
      this.persist();
      return json({ ok: true });
    }
    return json({ error: 'not-found' }, 404);
  }
}
