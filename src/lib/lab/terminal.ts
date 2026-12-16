// LAB-1: terminal virtual line-oriented buatan sendiri (D-6).
// Parser perintah murni (tanpa DOM) agar bisa dites Node; UI hanya
// merender baris, riwayat ketuk, dan tombol perintah cepat.
// Perintah berbicara ke VirtualWorld, tidak pernah ke jaringan asli.
import type { VirtualWorld, VRequest } from './world.ts';
import { jwtBuat } from './world.ts';
import { ANSI, warnaStatus } from './ansi.ts';

export const COMMANDS = ['help', 'curl', 'ffuf-lite', 'base64', 'jwt', 'jwt-sign', 'dig', 'grep', 'history', 'clear'] as const;

export function complete(input: string): string[] {
  const first = input.split(/\s+/)[0] ?? '';
  if (input.includes(' ')) return [];
  return COMMANDS.filter((c) => c.startsWith(first) && c !== first);
}

function tokenize(line: string): string[] {
  const out: string[] = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) out.push(m[1] ?? m[2] ?? m[3]);
  return out;
}

export interface TermResult {
  lines: string[];
  request?: VRequest; // request terakhir, untuk repeater/browser virtual
  clear?: boolean;
}

export function runCommand(world: VirtualWorld, line: string, history: string[]): TermResult {
  const args = tokenize(line.trim());
  if (!args.length) return { lines: [] };
  const [cmd, ...rest] = args;
  switch (cmd) {
    case 'help':
      return { lines: [
        `${ANSI.bold}${ANSI.brightCyan}Perintah virtual${ANSI.reset}: curl, ffuf-lite, base64, jwt, jwt-sign, dig, grep, history, clear`,
        `${ANSI.dim}Contoh:${ANSI.reset} curl "http://wirasekara.local/cari?q=kopi"`,
        '        curl -H "Cookie: kategori=sembako" http://wirasekara.local/cari?q=',
        '        ffuf-lite http://wirasekara.local/FUZZ',
        '        curl --paralel 5 -d "kode=HEMAT50" -H "Cookie: sesi=…" http://wirasekara.local/voucher/tukar',
        `${ANSI.dim}Semua perintah hanya berbicara ke dunia virtual wirasekara.local.${ANSI.reset}`,
      ] };
    case 'clear':
      return { lines: [], clear: true };
    case 'history':
      return { lines: history.map((h, i) => `${i + 1}  ${h}`) };
    case 'base64': {
      const decode = rest[0] === '-d';
      const data = rest.filter((a) => a !== '-d').join(' ');
      try {
        return { lines: [decode ? atob(data) : btoa(data)] };
      } catch {
        return { lines: [`${ANSI.red}base64: masukan tidak sah${ANSI.reset}`] };
      }
    }
    case 'jwt': {
      const token = rest[0] ?? '';
      const parts = token.split('.');
      if (parts.length !== 3) return { lines: [`${ANSI.red}jwt: token harus tiga bagian header.payload.signature${ANSI.reset}`] };
      try {
        const dec = (s: string) => JSON.stringify(JSON.parse(atob(s.replace(/-/g, '+').replace(/_/g, '/'))), null, 2);
        return { lines: ['header:', dec(parts[0]), 'payload:', dec(parts[1])] };
      } catch {
        return { lines: [`${ANSI.red}jwt: gagal decode${ANSI.reset}`] };
      }
    }
    case 'jwt-sign': {
      // jwt-sign <secret|none> '{"sub":"...","peran":"admin"}'
      const secret = rest[0] ?? '';
      try {
        const payload = JSON.parse(rest.slice(1).join(' '));
        return { lines: [jwtBuat(payload, secret, secret === 'none' ? 'none' : 'HS256')] };
      } catch {
        return { lines: [`${ANSI.red}jwt-sign: pakai jwt-sign <secret|none> '{"sub":"x","peran":"admin"}'${ANSI.reset}`] };
      }
    }
    case 'dig': {
      const host = rest[0] ?? '';
      const known: Record<string, string> = {
        'wirasekara.local': 'wirasekara.local. 300 IN A 10.10.0.5',
        'db.internal.local': 'db.internal.local. 300 IN A 10.10.0.20',
        'metadata.local': 'metadata.local. 300 IN A 169.254.169.254',
      };
      return { lines: [known[host] ? `${ANSI.cyan}${known[host]}${ANSI.reset}` : `${ANSI.yellow};; ${host} tidak ditemukan di DNS virtual${ANSI.reset}`] };
    }
    case 'grep': {
      return { lines: ['grep: pakai di LAB-1 bersama VFS; spike: coba curl /berkas?nama=robots.txt'] };
    }
    case 'curl': {
      let url = '';
      const headers: Record<string, string> = {};
      const cookies: Record<string, string> = {};
      let body: string | undefined;
      let method = 'GET';
      let paralel = 1;
      for (let i = 0; i < rest.length; i++) {
        const a = rest[i];
        if (a === '-H') {
          const h = rest[++i] ?? '';
          const idx = h.indexOf(':');
          if (idx > 0) {
            const k = h.slice(0, idx).trim().toLowerCase();
            const v = h.slice(idx + 1).trim();
            if (k === 'cookie') {
              for (const pair of v.split(';')) {
                const [ck, ...cv] = pair.trim().split('=');
                if (ck) cookies[ck] = cv.join('=');
              }
            } else headers[k] = v;
          }
        } else if (a === '-d') {
          body = rest[++i] ?? '';
          method = 'POST';
        } else if (a === '--paralel') {
          paralel = Number(rest[++i] ?? 1) || 1;
        } else if (a === '-X') {
          method = (rest[++i] ?? 'GET').toUpperCase();
        } else if (!a.startsWith('-')) url = a;
      }
      if (!url) return { lines: [`${ANSI.red}curl: URL wajib, mis. curl http://wirasekara.local/${ANSI.reset}`] };
      if (!/^https?:\/\//.test(url)) url = 'http://' + url;
      const request: VRequest = { method, url, headers, body, cookies };
      if (paralel > 1) {
        // Model konkurensi virtual deterministik (misi race): semua
        // fase cek dulu, baru semua fase tindak — dinyatakan terbuka.
        const responses = world.handleParallel(request, paralel);
        return { request, lines: [
          `${ANSI.yellow}curl --paralel ${paralel}: model konkurensi virtual (cek semua, lalu tindak semua)${ANSI.reset}`,
          ...responses.map((r, i) => `#${i + 1} ${warnaStatus(r.status)}HTTP/1.1 ${r.status}${ANSI.reset} ${r.body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140)}`),
        ] };
      }
      const res = world.handle(request);
      const text = res.body.replace(/<(script|style)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      return {
        request,
        lines: [
          `${ANSI.bold}${warnaStatus(res.status)}HTTP/1.1 ${res.status}${ANSI.reset} ${ANSI.dim}(${res.ms} ms virtual)${ANSI.reset}`,
          ...Object.entries(res.headers).map(([k, v]) => `${ANSI.cyan}${k}${ANSI.reset}: ${v}`),
          ...(Object.keys(res.setCookies).length ? [`${ANSI.magenta}set-cookie${ANSI.reset}: ${Object.entries(res.setCookies).map(([k, v]) => `${k}=${v}`).join('; ')}`] : []),
          '',
          text.slice(0, 1200).replace(/FTK\{[^}]+\}/g, (f) => `${ANSI.bold}${ANSI.brightGreen}${f}${ANSI.reset}`),
        ],
      };
    }
    case 'ffuf-lite': {
      const template = rest[0] ?? '';
      if (!template.includes('FUZZ')) return { lines: [`${ANSI.red}ffuf-lite: URL harus memuat FUZZ, mis. ffuf-lite http://wirasekara.local/FUZZ${ANSI.reset}`] };
      const wordlist = ['admin/ulasan', 'login', 'ulasan', 'berkas', 'ambil', 'profil', 'cari', 'pesanan?id=1001', 'api/pesanan?id=1001', '.env', 'robots.txt', '.git/config', 'backup/toko-2026.sql', 'backup', 'lupa-sandi', 'unggah-avatar', 'token-demo', 'checkout', 'chat-bantuan', 'api/pengguna', 'halaman-penyerang', 'panel-laporan', 'status-pengiriman', 'gudang/agen', 'profil-nama', 'lapor-bug', 'komentar', 'api/produk-cari', 'masuk-otp', 'cek-url', 'token-rs256', 'pengaturan-akun', 'voucher', 'salam-template', 'preferensi', 'akun/profil'];
      const lines = [`${ANSI.yellow}ffuf-lite: ${wordlist.length} kata — fuzzing bising menaikkan kewaspadaan target${ANSI.reset}`];
      for (const w of wordlist) {
        const res = world.handle({ method: 'GET', url: template.replace('FUZZ', w) });
        if (res.status !== 404) lines.push(`${w.padEnd(24)} ${warnaStatus(res.status)}[${res.status}]${ANSI.reset} ${ANSI.dim}${res.body.length} B${ANSI.reset}`);
      }
      return { lines };
    }
    default:
      return { lines: [`${ANSI.red}${cmd}: perintah tidak dikenal${ANSI.reset} di shell virtual — ketik ${ANSI.bold}help${ANSI.reset}`] };
  }
}
