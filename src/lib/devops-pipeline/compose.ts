// Konverter Docker Compose → `docker run` #122 — konversi SEMANTIK,
// bukan tekstual (konsep §2 #122, §4.A). Parser: `yaml` 2.9.1 (ISC),
// pemenang bake-off fixture delta 08-08 (33/33 kriteria kesetiaan
// Compose vs js-yaml 27/33 — js-yaml tidak menyelesaikan merge key;
// artefak: scripts/bakeoff-yaml.mjs + tests/fixtures/yaml-bakeoff/).
//
// KEJUJURAN CAKUPAN ADALAH FITUR (Jebakan 4): setiap field yang tidak
// diterjemahkan DILAPORKAN dengan nama + alasan di panel cakupan —
// tidak pernah hilang diam-diam. Field yang tidak dikenal converter
// juga dilaporkan sebagai tidak dikenal. Secrets TIDAK PERNAH diubah
// menjadi -e atau bind volume tanpa peringatan keamanan besar.
//
// Modul ini SENGAJA tidak diekspor dari devops-pipeline/index.ts —
// ia mengimpor parser YAML yang gerbangnya lazy hanya di halaman
// #122 (delta 08-06). Reuse dev-schema Wasm Kategori 3 DITOLAK
// (Jebakan 5): tidak ada impor dev-pipeline di sini.
import { parseAllDocuments } from 'yaml';

export const COMPOSE_PARSER_VERSION = '2.9.1'; // pin exact package.json (delta 08-08)

export interface FieldNote { field: string; reason: string }
export interface FieldFlagGroup { field: string; tokens: string[] }

export interface ServiceConversion {
  name: string;
  /** Perintah lengkap siap salin; null bila service tidak dapat dijalankan sama sekali (mis. hanya build). */
  command: string | null;
  /** Grup token per field sumber — untuk penyorotan mapping dua arah di UI. */
  groups: FieldFlagGroup[];
  translated: FieldNote[];
  partial: FieldNote[];
  untranslated: FieldNote[];
  prerequisites: string[];
  warnings: string[];
}

export interface ComposeConversion {
  status: 'ok' | 'error';
  error?: { message: string; line: number | null; column: number | null };
  services: ServiceConversion[];
  /** Kelompok "tidak diterjemahkan" tingkat atas (version, include, deklarasi tak terpakai…). */
  topLevel: FieldNote[];
  prerequisites: string[];
  notes: string[];
  /** Banner "setara penuh" HANYA boleh tampil bila ini true (Jebakan 4). */
  fullyEquivalent: boolean;
}

/** Kutip satu token untuk shell POSIX bila mengandung karakter berisiko. */
export function shellQuote(token: string): string {
  if (token === '') return "''";
  if (/^[A-Za-z0-9_\-./:=,@%+[\]]+$/.test(token)) return token;
  return "'" + token.replace(/'/g, "'\\''") + "'";
}

/** Pecah string perintah bentuk shell menjadi token (hormati kutip tunggal/ganda + backslash). */
export function splitShellWords(input: string): string[] {
  const out: string[] = [];
  let cur = '';
  let quote: string | null = null;
  let has = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quote) {
      if (ch === quote) quote = null;
      else if (ch === '\\' && quote === '"' && i + 1 < input.length) cur += input[++i];
      else cur += ch;
      has = true;
    } else if (ch === '"' || ch === "'") { quote = ch; has = true; }
    else if (ch === '\\' && i + 1 < input.length) { cur += input[++i]; has = true; }
    else if (/\s/.test(ch)) { if (has || cur) { out.push(cur); cur = ''; has = false; } }
    else { cur += ch; has = true; }
  }
  if (has || cur) out.push(cur);
  return out;
}

/** Parse durasi Compose ("300ms", "1m30s", "2h") menjadi detik; null bila tak dikenal. */
export function parseDurationSeconds(value: string | number): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const s = String(value).trim();
  if (/^\d+(?:\.\d+)?$/.test(s)) return parseFloat(s);
  const unit: Record<string, number> = { us: 1e-6, ms: 1e-3, s: 1, m: 60, h: 3600 };
  const re = /(\d+(?:\.\d+)?)(us|ms|s|m|h)/g;
  let total = 0; let consumed = '';
  let m: RegExpExecArray | null;
  while ((m = re.exec(s)) !== null) { total += parseFloat(m[1]) * unit[m[2]]; consumed += m[0]; }
  return consumed === s.replace(/\s/g, '') && consumed.length > 0 ? total : null;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const asArray = (v: unknown): unknown[] => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]);
const str = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' || typeof v === 'boolean' ? String(v) : '');
const hasInterp = (v: unknown): boolean => typeof v === 'string' && v.includes('${');

interface Ctx {
  t: FieldNote[]; p: FieldNote[]; u: FieldNote[]; pre: string[]; warn: string[];
  groups: FieldFlagGroup[];
  topVolumes: Set<string>; topNetworks: Set<string>;
}
function emit(ctx: Ctx, field: string, tokens: string[]) {
  if (tokens.length) ctx.groups.push({ field, tokens });
}
function translated(ctx: Ctx, field: string, reason = '') { ctx.t.push({ field, reason }); }
function partial(ctx: Ctx, field: string, reason: string) { ctx.p.push({ field, reason }); }
function untranslated(ctx: Ctx, field: string, reason: string) { ctx.u.push({ field, reason }); }

const pair = (flag: string, value: string) => [flag, shellQuote(value)];
const flagOnly = (flag: string) => [flag];

/** Konversi satu service. Mengembalikan ServiceConversion. */
function convertService(name: string, svc: Record<string, unknown>, topVolumes: Set<string>, topNetworks: Set<string>): ServiceConversion {
  const ctx: Ctx = { t: [], p: [], u: [], pre: [], warn: [], groups: [], topVolumes, topNetworks };
  const flags: string[] = [];
  const addFlags = (field: string, tokens: string[]) => { flags.push(...tokens); emit(ctx, field, tokens); };
  let image = '';
  let commandTokens: string[] = [];

  for (const [field, raw] of Object.entries(svc)) {
    if (raw === undefined || raw === null) {
      // Field bernilai null (mis. `hostname:` kosong) — tidak menghasilkan flag; catat jujur.
      if (!['image'].includes(field)) untranslated(ctx, field, 'Bernilai kosong (null) di berkas — tidak menghasilkan flag apa pun.');
      continue;
    }
    switch (field) {
      case 'image': image = str(raw); translated(ctx, field); break;
      case 'container_name': addFlags(field, pair('--name', str(raw))); translated(ctx, field); break;
      case 'hostname': addFlags(field, pair('--hostname', str(raw))); translated(ctx, field); break;
      case 'domainname': addFlags(field, pair('--domainname', str(raw))); translated(ctx, field); break;
      case 'mac_address': addFlags(field, pair('--mac-address', str(raw))); translated(ctx, field); break;
      case 'user': addFlags(field, pair('--user', str(raw))); translated(ctx, field); break;
      case 'working_dir': addFlags(field, pair('--workdir', str(raw))); translated(ctx, field); break;
      case 'platform': addFlags(field, pair('--platform', str(raw))); translated(ctx, field); break;
      case 'tty': if (raw === true) { addFlags(field, flagOnly('-t')); } translated(ctx, field); break;
      case 'stdin_open': if (raw === true) { addFlags(field, flagOnly('-i')); } translated(ctx, field); break;
      case 'privileged': if (raw === true) addFlags(field, flagOnly('--privileged')); translated(ctx, field); break;
      case 'read_only': if (raw === true) addFlags(field, flagOnly('--read-only')); translated(ctx, field); break;
      case 'init': addFlags(field, flagOnly('--init')); if (isObj(raw)) partial(ctx, field, 'Bentuk objek (path init kustom) — flag --init memakai init bawaan Docker.'); else translated(ctx, field); break;
      case 'runtime': addFlags(field, pair('--runtime', str(raw))); translated(ctx, field); break;
      case 'isolation': addFlags(field, pair('--isolation', str(raw))); translated(ctx, field); break;
      case 'ipc': addFlags(field, pair('--ipc', str(raw))); translated(ctx, field); break;
      case 'pid': addFlags(field, pair('--pid', str(raw))); translated(ctx, field); break;
      case 'uts': addFlags(field, pair('--uts', str(raw))); translated(ctx, field); break;
      case 'cgroupns': addFlags(field, pair('--cgroupns', str(raw))); translated(ctx, field); break;
      case 'cgroup_parent': addFlags(field, pair('--cgroup-parent', str(raw))); translated(ctx, field); break;
      case 'network_mode': addFlags(field, pair('--network', str(raw))); translated(ctx, field); break;
      case 'stop_signal': addFlags(field, pair('--stop-signal', str(raw))); translated(ctx, field); break;
      case 'stop_grace_period': {
        const secs = parseDurationSeconds(raw as string | number);
        if (secs !== null) { addFlags(field, pair('--stop-timeout', String(Math.round(secs)))); translated(ctx, field); }
        else partial(ctx, field, `Durasi "${str(raw)}" tidak dikenali converter — --stop-timeout (detik) tidak dihasilkan.`);
        break;
      }
      case 'restart': {
        const v = str(raw);
        if (v) { addFlags(field, pair('--restart', v)); translated(ctx, field); }
        else untranslated(ctx, field, 'Nilai restart bukan string yang dikenal.');
        break;
      }
      case 'ports': {
        const toks: string[] = [];
        let bad = '';
        for (const item of asArray(raw)) {
          if (typeof item === 'string' || typeof item === 'number') toks.push(...pair('-p', String(item)));
          else if (isObj(item)) {
            const target = item.target; const published = item.published; const hostIp = str(item.host_ip);
            const proto = str(item.protocol);
            if (item.mode === 'host') { bad = 'mode: host tidak punya padanan -p (port berada di namespace host).'; continue; }
            if (target === undefined) { bad = 'Entri ports bentuk panjang tanpa target.'; continue; }
            let spec = published !== undefined ? `${hostIp ? hostIp + ':' : ''}${published}:${target}` : String(target);
            if (proto && proto !== 'tcp') spec += `/${proto}`;
            toks.push(...pair('-p', spec));
          } else bad = 'Entri ports dengan bentuk tidak dikenal.';
        }
        if (toks.length) addFlags(field, toks);
        if (bad) partial(ctx, field, bad); else translated(ctx, field);
        break;
      }
      case 'expose': {
        const toks: string[] = [];
        for (const item of asArray(raw)) toks.push(...pair('--expose', String(item)));
        addFlags(field, toks); translated(ctx, field); break;
      }
      case 'volumes': case 'tmpfs': {
        const toks: string[] = [];
        let caveat = '';
        for (const item of asArray(raw)) {
          if (field === 'tmpfs') { toks.push(...pair('--tmpfs', str(item))); continue; }
          if (typeof item === 'string') {
            toks.push(...pair('-v', item));
            const src = item.split(':')[0];
            if (src && !src.startsWith('/') && !src.startsWith('.') && !src.startsWith('~') && !/^[A-Za-z]:/.test(src)) {
              ctx.pre.push(`docker volume create ${shellQuote(src)}`);
            }
            continue;
          }
          if (isObj(item)) {
            const type = str(item.type);
            const source = str(item.source); const target = str(item.target);
            if (type === 'tmpfs') { toks.push(...pair('--tmpfs', target)); continue; }
            if (!target) { caveat = 'Entri volumes bentuk panjang tanpa target.'; continue; }
            let mount = `type=${type || 'volume'},source=${source},target=${target}`;
            if (item.read_only === true) mount += ',readonly';
            const volOpts = isObj(item.volume) ? item.volume : null;
            const bindOpts = isObj(item.bind) ? item.bind : null;
            if (volOpts && ('nocopy' in volOpts || 'subpath' in volOpts)) caveat = 'volume.nocopy/subpath bergantung versi Docker — dihasilkan sebagai --mount dasar tanpa opsi itu.';
            if (bindOpts && 'create_host_path' in bindOpts) caveat = 'bind.create_host_path tidak punya padanan --mount di docker run.';
            toks.push(...pair('--mount', mount));
            if ((type === 'volume' || !type) && source && topVolumes.has(source)) ctx.pre.push(`docker volume create ${shellQuote(source)}`);
            continue;
          }
          caveat = 'Entri volumes dengan bentuk tidak dikenal.';
        }
        if (toks.length) addFlags(field, toks);
        if (caveat) partial(ctx, field, caveat); else translated(ctx, field);
        break;
      }
      case 'environment': {
        const toks: string[] = [];
        let interp = false;
        const pushEnv = (kv: string) => { toks.push(...pair('-e', kv)); if (hasInterp(kv)) interp = true; };
        if (isObj(raw)) {
          for (const [k, v] of Object.entries(raw)) {
            if (v === null || v === undefined) toks.push(...pair('-e', k));
            else pushEnv(`${k}=${str(v)}`);
          }
        } else {
          for (const item of asArray(raw)) pushEnv(str(item));
        }
        addFlags(field, toks);
        if (interp) partial(ctx, field, 'Nilai mengandung ${...} — interpolasi variabel Compose TIDAK diselesaikan converter; nilai diteruskan apa adanya untuk diekspansi shell/host.');
        else translated(ctx, field, 'Nilai kosong (KEY tanpa =) diteruskan sebagai -e KEY: diambil dari environment host saat perintah dijalankan.');
        break;
      }
      case 'env_file': {
        const toks: string[] = [];
        let objForm = false;
        for (const item of asArray(raw)) {
          if (typeof item === 'string') toks.push(...pair('--env-file', item));
          else if (isObj(item) && item.path) { toks.push(...pair('--env-file', str(item.path))); if (item.required === false) objForm = true; }
        }
        addFlags(field, toks);
        if (objForm) partial(ctx, field, 'Bentuk objek dengan required: false — docker run tidak punya padanan: perintah gagal bila berkas tidak ada.');
        else translated(ctx, field);
        break;
      }
      case 'dns': case 'dns_search': case 'dns_opt': {
        const flag = field === 'dns' ? '--dns' : field === 'dns_search' ? '--dns-search' : '--dns-opt';
        const toks: string[] = [];
        for (const item of asArray(raw)) toks.push(...pair(flag, str(item)));
        addFlags(field, toks); translated(ctx, field); break;
      }
      case 'extra_hosts': {
        const toks: string[] = [];
        if (isObj(raw)) for (const [h, ip] of Object.entries(raw)) toks.push(...pair('--add-host', `${h}:${str(ip)}`));
        else for (const item of asArray(raw)) toks.push(...pair('--add-host', str(item)));
        addFlags(field, toks); translated(ctx, field); break;
      }
      case 'cap_add': case 'cap_drop': {
        const flag = field === 'cap_add' ? '--cap-add' : '--cap-drop';
        const toks: string[] = [];
        for (const item of asArray(raw)) toks.push(...pair(flag, str(item)));
        addFlags(field, toks); translated(ctx, field); break;
      }
      case 'devices': {
        const toks: string[] = [];
        for (const item of asArray(raw)) {
          if (typeof item === 'string') toks.push(...pair('--device', item));
          else if (isObj(item)) {
            let spec = `${str(item.source)}:${str(item.target)}`;
            if (item.permissions) spec += `:${str(item.permissions)}`;
            toks.push(...pair('--device', spec));
          }
        }
        addFlags(field, toks); translated(ctx, field); break;
      }
      case 'device_cgroup_rules': {
        const toks: string[] = [];
        for (const item of asArray(raw)) toks.push(...pair('--device-cgroup-rule', str(item)));
        addFlags(field, toks); translated(ctx, field); break;
      }
      case 'cpu_count': addFlags(field, pair('--cpu-count', str(raw))); translated(ctx, field); break;
      case 'cpu_percent': addFlags(field, pair('--cpu-percent', str(raw))); translated(ctx, field); break;
      case 'cpu_shares': addFlags(field, pair('--cpu-shares', str(raw))); translated(ctx, field); break;
      case 'cpu_period': addFlags(field, pair('--cpu-period', str(raw))); translated(ctx, field); break;
      case 'cpu_quota': addFlags(field, pair('--cpu-quota', str(raw))); translated(ctx, field); break;
      case 'cpus': addFlags(field, pair('--cpus', str(raw))); translated(ctx, field); break;
      case 'cpuset': addFlags(field, pair('--cpuset-cpus', Array.isArray(raw) ? raw.map(str).join(',') : str(raw))); translated(ctx, field); break;
      case 'mem_limit': addFlags(field, pair('--memory', str(raw))); translated(ctx, field); break;
      case 'memswap_limit': addFlags(field, pair('--memory-swap', str(raw))); translated(ctx, field); break;
      case 'mem_swappiness': addFlags(field, pair('--memory-swappiness', str(raw))); translated(ctx, field); break;
      case 'mem_reservation': addFlags(field, pair('--memory-reservation', str(raw))); translated(ctx, field); break;
      case 'pids_limit': addFlags(field, pair('--pids-limit', str(raw))); translated(ctx, field); break;
      case 'blkio_config': {
        const toks: string[] = [];
        let extra = '';
        if (isObj(raw)) {
          if (raw.weight !== undefined) toks.push(...pair('--blkio-weight', str(raw.weight)));
          for (const d of asArray(raw.weight_device)) if (isObj(d)) toks.push(...pair('--blkio-weight-device', `${str(d.path)}:${str(d.weight)}`));
          const map: Record<string, string> = { device_read_bps: '--device-read-bps', device_write_bps: '--device-write-bps', device_read_iops: '--device-read-iops', device_write_iops: '--device-write-iops' };
          for (const [k, flag] of Object.entries(map)) for (const d of asArray(raw[k])) if (isObj(d)) toks.push(...pair(flag, `${str(d.path)}:${str(d.rate)}`));
          const known = new Set(['weight', 'weight_device', ...Object.keys(map)]);
          const unknown = Object.keys(raw).filter((k) => !known.has(k));
          if (unknown.length) extra = `Sub-field tidak diterjemahkan: ${unknown.join(', ')}.`;
        }
        if (toks.length) addFlags(field, toks);
        if (extra) partial(ctx, field, extra); else translated(ctx, field);
        break;
      }
      case 'ulimits': {
        const toks: string[] = [];
        if (isObj(raw)) for (const [k, v] of Object.entries(raw)) {
          if (isObj(v)) toks.push(...pair('--ulimit', `${k}=${str(v.soft)}:${str(v.hard)}`));
          else toks.push(...pair('--ulimit', `${k}=${str(v)}`));
        }
        addFlags(field, toks); translated(ctx, field); break;
      }
      case 'sysctls': {
        const toks: string[] = [];
        if (isObj(raw)) for (const [k, v] of Object.entries(raw)) toks.push(...pair('--sysctl', `${k}=${str(v)}`));
        else for (const item of asArray(raw)) toks.push(...pair('--sysctl', str(item)));
        addFlags(field, toks); translated(ctx, field); break;
      }
      case 'labels': {
        const toks: string[] = [];
        if (isObj(raw)) for (const [k, v] of Object.entries(raw)) toks.push(...pair('--label', v === null || v === undefined ? k : `${k}=${str(v)}`));
        else for (const item of asArray(raw)) toks.push(...pair('--label', str(item)));
        addFlags(field, toks); translated(ctx, field); break;
      }
      case 'log_driver': addFlags(field, pair('--log-driver', str(raw))); translated(ctx, field); break;
      case 'logging': {
        const toks: string[] = [];
        if (isObj(raw)) {
          if (raw.driver) toks.push(...pair('--log-driver', str(raw.driver)));
          if (isObj(raw.options)) for (const [k, v] of Object.entries(raw.options)) toks.push(...pair('--log-opt', `${k}=${str(v)}`));
        }
        addFlags(field, toks); translated(ctx, field); break;
      }
      case 'healthcheck': {
        const toks: string[] = [];
        let caveat = '';
        if (isObj(raw)) {
          if (raw.disable === true) toks.push(...flagOnly('--no-healthcheck'));
          const test = raw.test;
          if (Array.isArray(test) && test.length) {
            const [kind, ...rest] = test.map(str);
            if (kind === 'NONE') toks.push(...flagOnly('--no-healthcheck'));
            else if (kind === 'CMD') toks.push(...pair('--health-cmd', rest.join(' ')));
            else if (kind === 'CMD-SHELL') toks.push(...pair('--health-cmd', rest.join(' ')));
            else caveat = 'Bentuk test healthcheck tidak dikenal.';
          } else if (typeof test === 'string') {
            toks.push(...pair('--health-cmd', test));
            caveat = 'test bentuk string diperlakukan sebagai perintah shell (CMD-SHELL).';
          }
          if (raw.interval !== undefined) toks.push(...pair('--health-interval', str(raw.interval)));
          if (raw.timeout !== undefined) toks.push(...pair('--health-timeout', str(raw.timeout)));
          if (raw.retries !== undefined) toks.push(...pair('--health-retries', str(raw.retries)));
          if (raw.start_period !== undefined) toks.push(...pair('--health-start-period', str(raw.start_period)));
          if (raw.start_interval !== undefined) toks.push(...pair('--health-start-interval', str(raw.start_interval)));
        }
        if (toks.length) addFlags(field, toks);
        if (caveat) partial(ctx, field, caveat); else translated(ctx, field);
        break;
      }
      case 'gpus': {
        const v = raw;
        if (v === 'all' || typeof v === 'number') { addFlags(field, pair('--gpus', String(v))); translated(ctx, field); }
        else partial(ctx, field, 'Bentuk gpus kompleks — gunakan device_requests; lihat catatan device_requests.');
        break;
      }
      case 'device_requests': {
        const toks: string[] = [];
        let complex = false;
        for (const item of asArray(raw)) {
          if (!isObj(item)) { complex = true; continue; }
          const parts: string[] = [];
          if (item.driver) parts.push(`driver=${str(item.driver)}`);
          if (item.count !== undefined) parts.push(`count=${str(item.count)}`);
          if (item.device_ids) parts.push(`device_ids=[${asArray(item.device_ids).map(str).join(',')}]`);
          if (item.capabilities) parts.push(`capabilities=[${asArray(item.capabilities).map((c) => Array.isArray(c) ? `[${c.map(str).join(',')}]` : str(c)).join(',')}]`);
          if (isObj(item.options) && Object.keys(item.options).length) complex = true;
          if (parts.length) toks.push(...pair('--device-request', parts.join(',')));
        }
        if (toks.length) addFlags(field, toks);
        partial(ctx, field, complex
          ? 'Sebagian device_requests diterjemahkan ke --device-request; options per perangkat tidak punya padanan flag tunggal.'
          : 'Diterjemahkan ke --device-request; semantik Compose untuk device_requests lebih kaya daripada satu flag — periksa kebutuhan driver/capabilities-mu.');
        break;
      }
      case 'security_opt': {
        const toks: string[] = [];
        for (const item of asArray(raw)) toks.push(...pair('--security-opt', str(item)));
        addFlags(field, toks); translated(ctx, field); break;
      }
      case 'storage_opt': {
        const toks: string[] = [];
        if (isObj(raw)) for (const [k, v] of Object.entries(raw)) toks.push(...pair('--storage-opt', `${k}=${str(v)}`));
        else for (const item of asArray(raw)) toks.push(...pair('--storage-opt', str(item)));
        addFlags(field, toks); translated(ctx, field); break;
      }
      case 'volumes_from': {
        const toks: string[] = [];
        for (const item of asArray(raw)) {
          if (typeof item === 'string') toks.push(...pair('--volumes-from', item));
          else if (isObj(item)) toks.push(...pair('--volumes-from', item.mode ? `${str(item.service)}:${str(item.mode)}` : str(item.service)));
        }
        addFlags(field, toks); translated(ctx, field); break;
      }
      case 'links': case 'external_links': {
        const toks: string[] = [];
        for (const item of asArray(raw)) toks.push(...pair('--link', str(item)));
        addFlags(field, toks);
        partial(ctx, field, 'Diterjemahkan ke --link, tetapi links adalah fitur legacy yang diabaikan Compose modern — pertimbangkan jaringan bersama sebagai gantinya.');
        break;
      }
      case 'shm_size': addFlags(field, pair('--shm-size', str(raw))); translated(ctx, field); break;
      case 'oom_kill_disable': if (raw === true) addFlags(field, flagOnly('--oom-kill-disable')); translated(ctx, field); break;
      case 'oom_score_adj': addFlags(field, pair('--oom-score-adj', str(raw))); translated(ctx, field); break;
      case 'group_add': {
        const toks: string[] = [];
        for (const item of asArray(raw)) toks.push(...pair('--group-add', str(item)));
        addFlags(field, toks); translated(ctx, field); break;
      }
      case 'networks': {
        // Jaringan bernama: prasyarat create + lampirkan SATU jaringan saat start.
        const names: string[] = [];
        const aliases = new Map<string, string[]>();
        if (Array.isArray(raw)) for (const n of raw) names.push(str(n));
        else if (isObj(raw)) for (const [n, cfg] of Object.entries(raw)) { names.push(n); if (isObj(cfg) && Array.isArray(cfg.aliases)) aliases.set(n, cfg.aliases.map(str)); }
        const real = names.filter((n) => n && n !== 'default');
        if (svc.network_mode) { partial(ctx, field, 'Diabaikan: network_mode sudah menetapkan mode jaringan service ini.'); break; }
        if (!real.length) { translated(ctx, field, 'Hanya jaringan default — docker run memakai jaringan bawaannya.'); break; }
        const toks: string[] = [...pair('--network', real[0])];
        for (const a of aliases.get(real[0]) || []) toks.push(...pair('--network-alias', a));
        addFlags(field, toks);
        for (const n of real) ctx.pre.push(`docker network create ${shellQuote(n)}`);
        for (const n of real.slice(1)) ctx.pre.push(`docker network connect ${shellQuote(n)} ${name}`);
        partial(ctx, field, real.length > 1
          ? `docker run hanya melampirkan satu jaringan saat start (${real[0]}); ${real.slice(1).length} jaringan lain disambungkan lewat prasyarat docker network connect sesudahnya.`
          : 'Jaringan bernama memerlukan docker network create terlebih dahulu (lihat prasyarat).');
        break;
      }
      case 'command': {
        if (Array.isArray(raw)) commandTokens = raw.map((t) => shellQuote(str(t)));
        else commandTokens = splitShellWords(str(raw)).map(shellQuote);
        translated(ctx, field);
        break;
      }
      case 'entrypoint': {
        if (Array.isArray(raw)) {
          addFlags(field, pair('--entrypoint', raw.map(str).join(' ')));
          partial(ctx, field, 'entrypoint bentuk array digabung menjadi satu string --entrypoint; bentuk exec persisnya dapat berbeda.');
        } else { addFlags(field, pair('--entrypoint', str(raw))); translated(ctx, field); }
        break;
      }
      // ——— Tidak punya padanan docker run: LAPORKAN, jangan hilangkan ———
      case 'depends_on':
        untranslated(ctx, field, 'docker run tidak menunggu dependensi (service_started/service_healthy/service_completed_successfully). Jalankan service dalam urutan dependensi secara manual.');
        break;
      case 'build':
        untranslated(ctx, field, 'Memerlukan docker build terpisah + tag image. Converter TIDAK menebak nama image dari nama service.');
        break;
      case 'secrets':
        untranslated(ctx, field, 'Secrets memerlukan mekanisme berkas/Swarm. TIDAK diubah menjadi -e atau bind volume — itu akan membocorkan isi secret ke environment/inspect container.');
        ctx.warn.push('Field secrets TIDAK diterjemahkan dengan sengaja: mengubah secret menjadi variabel environment atau bind volume tanpa desain ulang adalah risiko keamanan besar.');
        break;
      case 'configs':
        untranslated(ctx, field, 'Configs memerlukan mekanisme berkas/Swarm; tidak ada flag docker run yang setara.');
        break;
      case 'deploy':
        untranslated(ctx, field, 'Semantik orchestrator/Swarm (replicas, update, resources tingkat swarm) — bukan konsep satu docker run.');
        break;
      case 'profiles':
        untranslated(ctx, field, 'Aktivasi selektif milik Compose; docker run selalu menjalankan perintah yang kamu berikan.');
        break;
      case 'pull_policy':
        untranslated(ctx, field, 'Kebijakan pull per service tidak diterjemahkan converter — docker run menarik image sesuai kebijakannya sendiri.');
        break;
      case 'credential_spec':
        untranslated(ctx, field, 'gMSA/credential spec Windows tidak punya padanan flag docker run umum.');
        break;
      case 'develop':
        untranslated(ctx, field, 'Watch/sync mode pengembangan Compose — tidak relevan untuk satu perintah run.');
        break;
      case 'extends':
        untranslated(ctx, field, 'extends/fragments adalah pewarisan berkas Compose; converter bekerja pada service apa adanya tanpa menyelesaikan extends.');
        break;
      case 'annotations':
        untranslated(ctx, field, 'Anotasi OCI tidak punya flag docker run (bukan label).');
        break;
      case 'post_start': case 'pre_stop':
        untranslated(ctx, field, 'Hook siklus hidup Compose tidak punya padanan docker run.');
        break;
      case 'provider':
        untranslated(ctx, field, 'Service berbasis provider eksternal — bukan container docker run biasa.');
        break;
      case 'scale':
        untranslated(ctx, field, 'scale adalah field usang; jumlah replika tidak dapat dinyatakan satu perintah docker run.');
        break;
      default: {
        if (field.startsWith('x-')) break; // ekstensi: diabaikan sesuai Compose Specification (dicatat di notes pemanggil)
        untranslated(ctx, field, 'Field tidak dikenal converter — bukan field Compose yang dikenali, atau belum didukung. Periksa ejaan; field ini TIDAK diterjemahkan dan tidak diabaikan diam-diam.');
      }
    }
  }

  if (!image) {
    if (svc.build !== undefined) {
      return { name, command: null, groups: ctx.groups, translated: ctx.t, partial: ctx.p, untranslated: ctx.u, prerequisites: ctx.pre, warnings: [...ctx.warn, 'Service ini hanya punya build: tanpa image — bangun dulu (docker build) lalu jalankan hasilnya; converter tidak menghasilkan perintah run.'] };
    }
    ctx.warn.push('Service tanpa image: perintah run tidak lengkap — tambahkan image pada service atau jalankan dengan image pilihanmu.');
  }

  const base: FieldFlagGroup = { field: '(dasar)', tokens: ['docker', 'run', '-d'] };
  const allGroups = [base, ...ctx.groups];
  if (!ctx.groups.some((g) => g.field === 'container_name')) {
    // Tanpa container_name, pakai nama service sebagai --name agar
    // perintah deterministik (pilihan converter, dinyatakan di panel
    // cakupan — Compose sendiri menamai <proyek>-<service>-1).
    allGroups.splice(1, 0, { field: 'container_name', tokens: ['--name', shellQuote(name)] });
    translated(ctx, 'container_name', 'Tidak diisi di berkas — nama service dipakai sebagai --name (pilihan converter; Compose menamai container <proyek>-<service>-1).');
  }
  if (image) allGroups.push({ field: 'image', tokens: [shellQuote(image)] });
  if (commandTokens.length) allGroups.push({ field: 'command', tokens: commandTokens });
  const command = image || flags.length || commandTokens.length
    ? allGroups.map((g) => g.tokens.join(' ')).join(' ')
    : null;
  return { name, command, groups: allGroups, translated: ctx.t, partial: ctx.p, untranslated: ctx.u, prerequisites: [...new Set(ctx.pre)], warnings: ctx.warn };
}

/** Titik masuk: parse + konversi seluruh berkas Compose. */
export function convertCompose(text: string): ComposeConversion {
  const trimmed = text.trim();
  if (!trimmed) {
    return { status: 'error', error: { message: 'Berkas kosong — tempel isi docker-compose.yml terlebih dahulu.', line: null, column: null }, services: [], topLevel: [], prerequisites: [], notes: [], fullyEquivalent: false };
  }
  const docs = parseAllDocuments(text, { merge: true });
  if (docs.length > 1) {
    return { status: 'error', error: { message: 'Berkas mengandung lebih dari satu dokumen YAML — Compose adalah satu dokumen. Gabung atau pilih satu dokumen.', line: null, column: null }, services: [], topLevel: [], prerequisites: [], notes: [], fullyEquivalent: false };
  }
  const doc = docs[0];
  const firstError = doc.errors[0];
  if (firstError) {
    const pos = firstError.linePos?.[0];
    return { status: 'error', error: { message: String(firstError.message).split('\n')[0], line: pos?.line ?? null, column: pos?.col ?? null }, services: [], topLevel: [], prerequisites: [], notes: [], fullyEquivalent: false };
  }
  const root = doc.toJS() as unknown;
  if (!isObj(root)) {
    return { status: 'error', error: { message: 'Dokumen YAML teratas harus berupa mapping (services:, volumes:, …).', line: null, column: null }, services: [], topLevel: [], prerequisites: [], notes: [], fullyEquivalent: false };
  }

  const notes: string[] = [];
  const topLevel: FieldNote[] = [];
  const prerequisites: string[] = [];

  if ('version' in root) topLevel.push({ field: 'version', reason: 'Obsolete pada Compose modern — diabaikan oleh spesifikasi saat ini, bukan diterjemahkan.' });
  if ('include' in root) topLevel.push({ field: 'include', reason: 'include menggabungkan berkas Compose lain — di luar cakupan satu berkas converter ini.' });
  if ('name' in root) topLevel.push({ field: 'name', reason: 'Nama project memengaruhi penamaan bawaan Compose; tidak diterjemahkan ke perintah run.' });
  const extTop = Object.keys(root).filter((k) => k.startsWith('x-'));
  if (extTop.length) notes.push(`Field ekstensi ${extTop.join(', ')} diabaikan sesuai Compose Specification (memang dirancang untuk diabaikan tool).`);

  const topVolumes = new Set(isObj(root.volumes) ? Object.keys(root.volumes) : []);
  const topNetworks = new Set(isObj(root.networks) ? Object.keys(root.networks) : []);
  for (const k of ['volumes', 'networks', 'configs', 'secrets']) {
    if (k in root && (k === 'configs' || k === 'secrets')) {
      topLevel.push({ field: k, reason: `Deklarasi ${k} tingkat atas memerlukan mekanisme berkas/Swarm — tidak diterjemahkan; service yang memakainya tercantum di panelnya masing-masing.` });
    }
  }

  const servicesObj = root.services;
  if (!isObj(servicesObj) || Object.keys(servicesObj).length === 0) {
    return { status: 'error', error: { message: 'Tidak ada mapping services: di dokumen — ini bukan berkas Compose yang dapat dikonversi.', line: null, column: null }, services: [], topLevel, prerequisites, notes, fullyEquivalent: false };
  }

  const services: ServiceConversion[] = [];
  for (const [svcName, svcRaw] of Object.entries(servicesObj)) {
    if (!isObj(svcRaw)) {
      services.push({ name: svcName, command: null, groups: [], translated: [], partial: [], untranslated: [{ field: '(service)', reason: 'Isi service bukan mapping — tidak dapat dikonversi.' }], prerequisites: [], warnings: [] });
      continue;
    }
    const extSvc = Object.keys(svcRaw).filter((k) => k.startsWith('x-'));
    if (extSvc.length) notes.push(`Service ${svcName}: field ekstensi ${extSvc.join(', ')} diabaikan sesuai Compose Specification.`);
    services.push(convertService(svcName, svcRaw, topVolumes, topNetworks));
  }
  for (const s of services) prerequisites.push(...s.prerequisites);
  const uniquePre = [...new Set(prerequisites)];

  const anyUntranslated = topLevel.length > 0 || services.some((s) => s.untranslated.length > 0);
  return { status: 'ok', services, topLevel, prerequisites: uniquePre, notes, fullyEquivalent: !anyUntranslated };
}
