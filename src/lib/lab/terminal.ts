// LAB-1: terminal virtual line-oriented buatan sendiri (D-6).
// Parser perintah murni (tanpa DOM) agar bisa dites Node; UI hanya
// merender baris, riwayat ketuk, dan tombol perintah cepat.
// Perintah berbicara ke VirtualWorld, tidak pernah ke jaringan asli.
import type { VirtualWorld, VRequest } from './world.ts';

export const COMMANDS = ['help', 'curl', 'ffuf-lite', 'base64', 'jwt', 'dig', 'grep', 'history', 'clear'] as const;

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
        'Perintah virtual: curl, ffuf-lite, base64, jwt, dig, grep, history, clear',
        'Contoh: curl "http://wirasekara.local/cari?q=kopi"',
        '        curl -H "Cookie: kategori=sembako" http://wirasekara.local/cari?q=',
        '        ffuf-lite http://wirasekara.local/FUZZ',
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
        return { lines: ['base64: masukan tidak sah'] };
      }
    }
    case 'jwt': {
      const token = rest[0] ?? '';
      const parts = token.split('.');
      if (parts.length !== 3) return { lines: ['jwt: token harus tiga bagian header.payload.signature'] };
      try {
        const dec = (s: string) => JSON.stringify(JSON.parse(atob(s.replace(/-/g, '+').replace(/_/g, '/'))), null, 2);
        return { lines: ['header:', dec(parts[0]), 'payload:', dec(parts[1])] };
      } catch {
        return { lines: ['jwt: gagal decode'] };
      }
    }
    case 'dig': {
      const host = rest[0] ?? '';
      const known: Record<string, string> = {
        'wirasekara.local': 'wirasekara.local. 300 IN A 10.10.0.5',
        'db.internal.local': 'db.internal.local. 300 IN A 10.10.0.20',
        'metadata.local': 'metadata.local. 300 IN A 169.254.169.254',
      };
      return { lines: [known[host] ?? `;; ${host} tidak ditemukan di DNS virtual`] };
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
        } else if (a === '-X') {
          method = (rest[++i] ?? 'GET').toUpperCase();
        } else if (!a.startsWith('-')) url = a;
      }
      if (!url) return { lines: ['curl: URL wajib, mis. curl http://wirasekara.local/'] };
      if (!/^https?:\/\//.test(url)) url = 'http://' + url;
      const request: VRequest = { method, url, headers, body, cookies };
      const res = world.handle(request);
      const text = res.body.replace(/<(script|style)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      return {
        request,
        lines: [`HTTP/1.1 ${res.status} (${res.ms} ms virtual)`, ...Object.entries(res.headers).map(([k, v]) => `${k}: ${v}`), '', text.slice(0, 1200)],
      };
    }
    case 'ffuf-lite': {
      const template = rest[0] ?? '';
      if (!template.includes('FUZZ')) return { lines: ['ffuf-lite: URL harus memuat FUZZ, mis. ffuf-lite http://wirasekara.local/FUZZ'] };
      const wordlist = ['admin/ulasan', 'login', 'ulasan', 'berkas', 'ambil', 'profil', 'cari', '.env', 'robots.txt', 'backup'];
      const lines = ['ffuf-lite: 10 kata, jeda virtual — fuzzing bising menaikkan kewaspadaan target'];
      for (const w of wordlist) {
        const res = world.handle({ method: 'GET', url: template.replace('FUZZ', w) });
        if (res.status !== 404) lines.push(`${w.padEnd(12)} [${res.status}] ${res.body.length} B`);
      }
      return { lines };
    }
    default:
      return { lines: [`${cmd}: perintah tidak dikenal di shell virtual — ketik help`] };
  }
}
