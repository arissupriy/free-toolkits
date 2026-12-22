// OAuth 2.1 / PKCE Inspector (#165, Tier 3 — WebCrypto murni, tanpa worker).
// RFC 7636 (PKCE S256), OAuth 2.1 draft, OWASP ASVS V10.
// Verifier TIDAK PERNAH disimpan/dikirim: dibuat di memori halaman,
// ditampilkan sekali untuk disalin, dan tidak pernah masuk localStorage
// maupun laporan (laporan hanya berisi challenge + hasil audit URL).
import { scoreFromFindings, summarize } from './types';
import type { SecAuditReport, SecurityFinding } from './types';

const VERIFIER_CHARSET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
const VERIFIER_RE = /^[A-Za-z0-9\-._~]{43,128}$/;

// generateVerifier: code_verifier RFC 7636 (43–128 karakter dari charset
// unreserved). Default 64 karakter (≈ 384 bit entropi).
export function generateVerifier(length = 64): string {
  const n = Math.min(128, Math.max(43, Math.floor(length) || 64));
  const bytes = new Uint8Array(n);
  crypto.getRandomValues(bytes);
  let out = '';
  for (const b of bytes) out += VERIFIER_CHARSET[b % VERIFIER_CHARSET.length];
  return out;
}

export function isValidVerifier(v: string): boolean {
  return VERIFIER_RE.test(v);
}

export function base64urlEncode(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// codeChallengeS256: code_challenge = BASE64URL(SHA256(verifier)).
export async function codeChallengeS256(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return base64urlEncode(new Uint8Array(digest));
}

export async function verifyChallenge(verifier: string, challenge: string): Promise<boolean> {
  if (!isValidVerifier(verifier)) return false;
  const expected = await codeChallengeS256(verifier);
  return expected === challenge.trim();
}

// randomTokenHex: token acak hex untuk state/nonce (16 byte = 128 bit).
export function randomTokenHex(bytes = 16): string {
  const b = new Uint8Array(bytes);
  crypto.getRandomValues(b);
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
}

// Kamus EN (i18n bertahap): kunci = string Indonesia sumber.
const EN: Record<string, string> = {
  'Authorization endpoint bukan URL yang valid.': 'The authorization endpoint is not a valid URL.',
  'Authorization endpoint harus memakai https:.': 'The authorization endpoint must use https:.',
  'client_id wajib diisi.': 'client_id is required.',
  'redirect_uri wajib diisi.': 'redirect_uri is required.',
  'URL authorization tidak valid': 'Invalid authorization URL',
  'URL tidak dapat diurai. Tempel URL authorization lengkap (https://…/authorize?response_type=code&…).': 'The URL cannot be parsed. Paste a complete authorization URL (https://…/authorize?response_type=code&…).',
  'Salin URL authorization dari aplikasi atau dokumentasi IdP.': 'Copy the authorization URL from your app or the IdP documentation.',
  'Authorization endpoint memakai http:': 'Authorization endpoint uses http:',
  'Authorization request lewat http: dapat disadap/diganti (authorization code dan state bocor).': 'An authorization request over http: can be intercepted/replaced (the authorization code and state leak).',
  'Pakai https: untuk authorization endpoint.': 'Use https: for the authorization endpoint.',
  'Implicit grant terdeteksi (response_type mengandung token)': 'Implicit grant detected (response_type contains token)',
  'OAuth 2.1 §1.3 (implicit dilarang)': 'OAuth 2.1 §1.3 (implicit is prohibited)',
  'Implicit flow mengembalikan token langsung di fragment URL — token bocor lewat riwayat browser, log, dan referer. OAuth 2.1 melarangnya.': 'The implicit flow returns tokens directly in the URL fragment — tokens leak via browser history, logs, and referers. OAuth 2.1 prohibits it.',
  'Pakai authorization code flow dengan PKCE (response_type=code).': 'Use the authorization code flow with PKCE (response_type=code).',
  'response_type bukan code': 'response_type is not code',
  '(tidak ada)': '(none)',
  'Authorization code flow memakai response_type=code.': 'The authorization code flow uses response_type=code.',
  'Set response_type=code dan sertakan PKCE.': 'Set response_type=code and include PKCE.',
  'Parameter state hilang (rentan CSRF)': 'state parameter missing (CSRF-prone)',
  'Tanpa state, penyerang dapat memaksa korban menyelesaikan login dengan authorization code milik penyerang (login CSRF).': "Without state, an attacker can force a victim to complete login with the attacker's authorization code (login CSRF).",
  'Buat state acak (minimal 128 bit) per permintaan dan validasi saat callback.': 'Generate a random state (at least 128 bits) per request and validate it on callback.',
  'state terlalu pendek': 'state is too short',
  'state yang pendek mudah ditebak.': 'A short state is easy to guess.',
  'Pakai state acak minimal 128 bit (32 karakter hex).': 'Use a random state of at least 128 bits (32 hex characters).',
  'nonce hilang padahal scope openid dipakai (OIDC)': 'nonce missing while the openid scope is used (OIDC)',
  'OIDC mewajibkan nonce untuk mengikat ID Token ke sesi — tanpanya, token dapat diputar ulang (replay).': 'OIDC requires a nonce to bind the ID Token to the session — without it, the token can be replayed.',
  'Sertakan nonce acak per permintaan dan validasi pada ID Token.': 'Include a random nonce per request and validate it on the ID Token.',
  'nonce tidak dipakai (bukan OIDC)': 'nonce not used (not OIDC)',
  'scope tidak meminta openid, jadi nonce tidak wajib. Bila memakai OpenID Connect, nonce wajib ada.': 'The scope does not request openid, so a nonce is not required. With OpenID Connect, a nonce is mandatory.',
  'PKCE tidak dipakai (tanpa code_challenge)': 'PKCE not used (no code_challenge)',
  'Tanpa PKCE, authorization code yang bocor dapat ditukar penyerang. PKCE wajib untuk semua client (terutama public client).': 'Without PKCE, a leaked authorization code can be exchanged by an attacker. PKCE is required for all clients (especially public clients).',
  'Buat code_verifier acak + code_challenge S256, sertakan pada authorization request.': 'Generate a random code_verifier + S256 code_challenge and include it in the authorization request.',
  'code_challenge_method bukan S256': 'code_challenge_method is not S256',
  'Metode plain mengirim verifier apa adanya lewat URL — siapa pun yang melihat URL dapat menukar code. S256 hanya mengirim hash.': 'The plain method sends the verifier as-is in the URL — anyone who sees the URL can exchange the code. S256 only sends a hash.',
  'Pakai code_challenge_method=S256.': 'Use code_challenge_method=S256.',
  'code_challenge terlalu pendek': 'code_challenge is too short',
  'code_challenge S256 yang valid adalah base64url dari SHA-256 (43 karakter).': 'A valid S256 code_challenge is the base64url of SHA-256 (43 characters).',
  'Buat ulang pasangan verifier/challenge dengan generator di tool ini.': 'Regenerate the verifier/challenge pair with the generator in this tool.',
  'PKCE S256 dipakai': 'PKCE S256 is used',
  'code_challenge dengan metode S256 terdeteksi.': 'A code_challenge with the S256 method was detected.',
  'redirect_uri tidak ada pada URL': 'redirect_uri is not in the URL',
  'Tanpa redirect_uri eksplisit, validasi callback bergantung sepenuhnya pada registrasi client di IdP.': 'Without an explicit redirect_uri, callback validation depends entirely on the client registration at the IdP.',
  'Sertakan redirect_uri yang terdaftar persis di IdP.': 'Include the redirect_uri registered exactly at the IdP.',
  'URL authorization tampak aman': 'Authorization URL looks safe',
  'response_type=code, state ada, PKCE S256 dipakai': 'response_type=code, state present, PKCE S256 used',
  ', nonce OIDC ada': ', OIDC nonce present',
  ', endpoint https.': ', https endpoint.',
};
function trEn(x: string | undefined): string | undefined {
  if (x === undefined) return x;
  if (EN[x]) return EN[x];
  const m = x.match(/^state (\d+) karakter$/);
  if (m) return `state ${m[1]} characters`;
  const m2 = x.match(/^code_challenge_method=\(tidak ada\)$/);
  if (m2) return 'code_challenge_method=(none)';
  // OAUTH-OK: deskripsi gabungan tiga fragmen.
  if (x.startsWith('response_type=code, state ada')) {
    return EN['response_type=code, state ada, PKCE S256 dipakai']
      + (x.includes('nonce OIDC ada') ? EN[', nonce OIDC ada'] : '')
      + EN[', endpoint https.'];
  }
  return x;
}

export interface AuthUrlOptions {
  endpoint: string;
  clientId: string;
  redirectUri: string;
  scope: string;
  state: string;
  nonce: string;
  challenge: string;
  method: 'S256' | 'plain';
}

// buildAuthUrl: susun authorization URL (response_type=code).
export function buildAuthUrl(o: AuthUrlOptions, locale: 'id' | 'en' = 'id'): { url: string } | { error: string } {
  const err = (m: string) => ({ error: locale === 'en' ? (trEn(m) ?? m) : m });
  let base: URL;
  try {
    base = new URL(o.endpoint.trim());
  } catch {
    return err('Authorization endpoint bukan URL yang valid.');
  }
  if (base.protocol !== 'https:') return err('Authorization endpoint harus memakai https:.');
  if (!o.clientId.trim()) return err('client_id wajib diisi.');
  if (!o.redirectUri.trim()) return err('redirect_uri wajib diisi.');
  const q = new URLSearchParams();
  q.set('response_type', 'code');
  q.set('client_id', o.clientId.trim());
  q.set('redirect_uri', o.redirectUri.trim());
  if (o.scope.trim()) q.set('scope', o.scope.trim());
  if (o.state.trim()) q.set('state', o.state.trim());
  if (o.nonce.trim()) q.set('nonce', o.nonce.trim());
  if (o.challenge.trim()) {
    q.set('code_challenge', o.challenge.trim());
    q.set('code_challenge_method', o.method);
  }
  base.search = q.toString();
  return { url: base.toString() };
}

// auditAuthUrl: audit URL authorization yang ditempel. Mengembalikan
// SecAuditReport (skor/grade mengikuti tangga penalti secmodel).
export function auditAuthUrl(urlStr: string, locale: 'id' | 'en' = 'id'): SecAuditReport {
  const localize = (r: SecAuditReport): SecAuditReport => locale !== 'en' ? r : {
    ...r,
    findings: r.findings.map((f) => ({
      ...f,
      title: trEn(f.title) ?? f.title,
      description: trEn(f.description) ?? f.description,
      remediation: trEn(f.remediation) ?? f.remediation,
      evidenceMasked: trEn(f.evidenceMasked),
      standardRef: trEn(f.standardRef),
    })),
    metadata: Object.fromEntries(Object.entries(r.metadata ?? {}).map(([k, v]) => [k, typeof v === 'string' ? (trEn(v) ?? v) : v])),
  };
  const findings: SecurityFinding[] = [];
  let url: URL;
  try {
    url = new URL(urlStr.trim());
  } catch {
    findings.push({
      id: 'OAUTH-URL-INVALID', title: 'URL authorization tidak valid', severity: 'critical',
      standardRef: 'RFC 6749 §4.1.1',
      description: 'URL tidak dapat diurai. Tempel URL authorization lengkap (https://…/authorize?response_type=code&…).',
      remediation: 'Salin URL authorization dari aplikasi atau dokumentasi IdP.',
    });
    const { score, grade } = scoreFromFindings(findings);
    return localize({ tool: 'oauth-pkce-inspector', grade, score, summary: summarize(findings), findings, metadata: {} });
  }
  const q = url.searchParams;
  const responseType = q.get('response_type') ?? '';
  const scope = q.get('scope') ?? '';
  const hasOpenId = scope.split(/\s+/).includes('openid');

  if (url.protocol !== 'https:') {
    findings.push({
      id: 'OAUTH-ENDPOINT-HTTP', title: 'Authorization endpoint memakai http:', severity: 'high',
      standardRef: 'OAuth 2.1 §2.1',
      evidenceMasked: url.origin,
      description: 'Authorization request lewat http: dapat disadap/diganti (authorization code dan state bocor).',
      remediation: 'Pakai https: untuk authorization endpoint.',
    });
  }
  if (responseType.includes('token') || responseType.includes('id_token')) {
    findings.push({
      id: 'OAUTH-IMPLICIT', title: 'Implicit grant terdeteksi (response_type mengandung token)', severity: 'critical',
      standardRef: 'OAuth 2.1 §1.3 (implicit dilarang)',
      evidenceMasked: `response_type=${responseType}`,
      description: 'Implicit flow mengembalikan token langsung di fragment URL — token bocor lewat riwayat browser, log, dan referer. OAuth 2.1 melarangnya.',
      remediation: 'Pakai authorization code flow dengan PKCE (response_type=code).',
    });
  } else if (responseType !== 'code') {
    findings.push({
      id: 'OAUTH-RESPONSE-TYPE', title: 'response_type bukan code', severity: 'high',
      standardRef: 'OAuth 2.1 §4.1',
      evidenceMasked: responseType ? `response_type=${responseType}` : '(tidak ada)',
      description: 'Authorization code flow memakai response_type=code.',
      remediation: 'Set response_type=code dan sertakan PKCE.',
    });
  }
  const state = q.get('state');
  if (!state) {
    findings.push({
      id: 'OAUTH-STATE-MISSING', title: 'Parameter state hilang (rentan CSRF)', severity: 'high',
      standardRef: 'OAuth 2.1 §4.2.1, ASVS V10.3.1',
      description: 'Tanpa state, penyerang dapat memaksa korban menyelesaikan login dengan authorization code milik penyerang (login CSRF).',
      remediation: 'Buat state acak (minimal 128 bit) per permintaan dan validasi saat callback.',
    });
  } else if (state.length < 16) {
    findings.push({
      id: 'OAUTH-STATE-SHORT', title: 'state terlalu pendek', severity: 'medium',
      standardRef: 'OAuth 2.1 §4.2.1',
      evidenceMasked: `state ${state.length} karakter`,
      description: 'state yang pendek mudah ditebak.',
      remediation: 'Pakai state acak minimal 128 bit (32 karakter hex).',
    });
  }
  const nonce = q.get('nonce');
  if (hasOpenId && !nonce) {
    findings.push({
      id: 'OAUTH-NONCE-MISSING', title: 'nonce hilang padahal scope openid dipakai (OIDC)', severity: 'high',
      standardRef: 'OpenID Connect Core §3.1.2.1, ASVS V10.4.1',
      description: 'OIDC mewajibkan nonce untuk mengikat ID Token ke sesi — tanpanya, token dapat diputar ulang (replay).',
      remediation: 'Sertakan nonce acak per permintaan dan validasi pada ID Token.',
    });
  } else if (!nonce) {
    findings.push({
      id: 'OAUTH-NONCE-INFO', title: 'nonce tidak dipakai (bukan OIDC)', severity: 'info',
      description: 'scope tidak meminta openid, jadi nonce tidak wajib. Bila memakai OpenID Connect, nonce wajib ada.',
    });
  }
  const challenge = q.get('code_challenge');
  const method = q.get('code_challenge_method');
  if (!challenge) {
    findings.push({
      id: 'OAUTH-PKCE-MISSING', title: 'PKCE tidak dipakai (tanpa code_challenge)', severity: 'high',
      standardRef: 'RFC 7636, OAuth 2.1 §4.5, ASVS V10.1.1',
      description: 'Tanpa PKCE, authorization code yang bocor dapat ditukar penyerang. PKCE wajib untuk semua client (terutama public client).',
      remediation: 'Buat code_verifier acak + code_challenge S256, sertakan pada authorization request.',
    });
  } else if (method !== 'S256') {
    findings.push({
      id: 'OAUTH-PKCE-PLAIN', title: 'code_challenge_method bukan S256', severity: 'high',
      standardRef: 'RFC 7636 §4.2, OAuth 2.1 §4.5',
      evidenceMasked: `code_challenge_method=${method ?? '(tidak ada)'}`,
      description: 'Metode plain mengirim verifier apa adanya lewat URL — siapa pun yang melihat URL dapat menukar code. S256 hanya mengirim hash.',
      remediation: 'Pakai code_challenge_method=S256.',
    });
  } else if (challenge.length < 43) {
    findings.push({
      id: 'OAUTH-CHALLENGE-SHORT', title: 'code_challenge terlalu pendek', severity: 'medium',
      standardRef: 'RFC 7636 §4.2',
      description: 'code_challenge S256 yang valid adalah base64url dari SHA-256 (43 karakter).',
      remediation: 'Buat ulang pasangan verifier/challenge dengan generator di tool ini.',
    });
  } else {
    findings.push({
      id: 'OAUTH-PKCE-OK', title: 'PKCE S256 dipakai', severity: 'pass',
      description: 'code_challenge dengan metode S256 terdeteksi.',
    });
  }
  if (!q.get('redirect_uri')) {
    findings.push({
      id: 'OAUTH-REDIRECT-MISSING', title: 'redirect_uri tidak ada pada URL', severity: 'medium',
      standardRef: 'OAuth 2.1 §4.1.2',
      description: 'Tanpa redirect_uri eksplisit, validasi callback bergantung sepenuhnya pada registrasi client di IdP.',
      remediation: 'Sertakan redirect_uri yang terdaftar persis di IdP.',
    });
  }
  if (!findings.some((f) => f.severity === 'critical' || f.severity === 'high' || f.severity === 'medium')) {
    findings.push({
      id: 'OAUTH-OK', title: 'URL authorization tampak aman', severity: 'pass',
      description: 'response_type=code, state ada, PKCE S256 dipakai' + (hasOpenId ? ', nonce OIDC ada' : '') + ', endpoint https.',
    });
  }
  const { score, grade } = scoreFromFindings(findings);
  return localize({
    tool: 'oauth-pkce-inspector', grade, score, summary: summarize(findings), findings,
    metadata: { endpoint: url.origin, responseType: responseType || '(tidak ada)', scope: scope || '(tidak ada)' },
  });
}
