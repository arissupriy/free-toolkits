// LAB-1: primitif state reaktif mesin dunia (fondasi §7 kasus bercabang).
// Reusable lintas misi — bukan logika ad-hoc per misi. Deterministik:
// jam virtual hanya maju oleh aksi, reset = instans baru dengan seed sama.

export interface PathEvent { aksi: string; detail: string; bising: boolean; t: number }

export class VirtualClock {
  t = 0; // detik virtual
  tick(n = 1) { this.t += n; return this.t; }
  reset() { this.t = 0; }
}

/** Kebisingan -> kewaspadaan bertingkat -> reaksi (mis. sesi dibatalkan). */
export class Vigilance {
  noise = 0; level = 0;
  perLevel; max; constructor(perLevel = 3, max = 3) { this.perLevel=perLevel; this.max=max; }
  /** Catat probe bising; kembalikan level baru bila naik, else null. */
  probe(): number | null {
    this.noise += 1;
    const next = Math.min(this.max, Math.floor(this.noise / this.perLevel));
    if (next > this.level) { this.level = next; return next; }
    return null;
  }
  reset() { this.noise = 0; this.level = 0; }
}

/** Lockout per akun sesudah N gagal, pulih oleh jam virtual. */
export class Lockout {
  private fails = new Map<string, number>();
  private until = new Map<string, number>();
  maxFails; duration; constructor(maxFails = 5, duration = 60) { this.maxFails=maxFails; this.duration=duration; }
  locked(key: string, now: number) { return now < (this.until.get(key) ?? 0); }
  /** Catat gagal; true bila lockout baru terpicu. */
  fail(key: string, now: number): boolean {
    const n = (this.fails.get(key) ?? 0) + 1;
    this.fails.set(key, n);
    if (n >= this.maxFails && !this.locked(key, now)) {
      this.until.set(key, now + this.duration); return true;
    }
    return false;
  }
  succeed(key: string) { this.fails.set(key, 0); }
  reset() { this.fails.clear(); this.until.clear(); }
}

/** Sesi virtual: token deterministik, kedaluwarsa oleh jam, rotasi, cabut massal. */
export class SessionStore {
  private map = new Map<string, { user: string; expires: number }>();
  private seq = 0;
  ttl; constructor(ttl = 900) { this.ttl=ttl; }
  create(user: string, now: number): string {
    const token = `sesi-${++this.seq}-${((this.seq * 2654435761) % 0xffffffff).toString(16)}`;
    this.map.set(token, { user, expires: now + this.ttl });
    return token;
  }
  user(token: string, now: number): string | null {
    const s = this.map.get(token);
    if (!s) return null;
    if (now >= s.expires) { this.map.delete(token); return null; }
    return s.user;
  }
  rotate(token: string, now: number): string | null {
    const u = this.user(token, now); if (!u) return null;
    this.map.delete(token); return this.create(u, now);
  }
  revokeAll(): number { const n = this.map.size; this.map.clear(); return n; }
  get size() { return this.map.size; }
  reset() { this.map.clear(); this.seq = 0; }
}

export interface WafRule { id: string; pola: RegExp; minVigilance?: number; kelas: string }
/** WAF per kelas payload; aturan tambahan aktif saat kewaspadaan naik. */
export class Waf {
  rules; constructor(rules: WafRule[]) { this.rules=rules; }
  check(value: string, vigilance: number): WafRule | null {
    return this.rules.find((r) => vigilance >= (r.minVigilance ?? 0) && r.pola.test(value)) ?? null;
  }
}

/** Penilaian state + kualitas jalur: dampak tercapai dikurangi penalti. */
export class Assessment {
  jalur: PathEvent[] = [];
  dampak = new Map<string, number>();
  penalti = 0;
  clock; constructor(clock: VirtualClock) { this.clock=clock; }
  log(aksi: string, detail: string, bising = false) {
    this.jalur.push({ aksi, detail, bising, t: this.clock.t });
  }
  achieve(id: string, bobot: number, detail: string) {
    if (!this.dampak.has(id)) { this.dampak.set(id, bobot); this.log(id, detail); }
  }
  has(id: string) { return this.dampak.has(id); }
  get skor() {
    const total = [...this.dampak.values()].reduce((a, b) => a + b, 0);
    return Math.max(0, total - this.penalti);
  }
  ringkasan() {
    return {
      dampak: [...this.dampak.keys()], skorJalur: this.skor,
      jalur: [...this.jalur],
    };
  }
  reset() { this.jalur = []; this.dampak.clear(); this.penalti = 0; }
}
