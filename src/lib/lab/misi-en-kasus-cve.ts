// English Part 7 chunk D: overlay Inggris 2 misi Kasus CVE
// (CVE-2026-105519 path equivalence, CVE-2026-136858 agent takeover).
// CVE/KEV/rujukan persis; bentuk path + root cause vendor tidak
// dipublikasikan — kelasnya dimodelkan di dunia fiktif, dinyatakan
// terbuka di skenario EN sama seperti ID. Dunia TokoWirasekara dan
// identifier Indonesia (panel-laporan, status-pengiriman,
// gudang/agen/daftar, X-Agen-Id, nama, kode) dipertahankan + diglos.
import type { LangkahEn, MissionEnOverlay } from './misi-en.ts';

const L = (id: string, judul: string, tujuan: string,
  hint: [string, string, string]): LangkahEn => ({ id, judul, tujuan, hint });

const penutup = (perbaikanTujuan: string): LangkahEn[] => [
  L('perbaikan', 'Understand the fix', perbaikanTujuan,
    ['A root-cause fix, not another filter.', 'Turn on the patched target in the mission panel.', 'The button sits below the step list.']),
  L('buktikan', 'Prove the fix', 'The same attack must fail against the patched target.',
    ['Repeat exactly the attack that worked.', 'The impact must not appear again.', 'Compare a quiet path score with a noisy one.']),
];

export const MISI_EN_KASUS_CVE: Record<string, MissionEnOverlay> = {
  'lab-kasus-cve-dua-ejaan': {
    topik: 'CVE Case', model: 'Path equivalence — CVE-2026-105519 class',
    judul: 'CVE Case: Two Spellings, One Door (CVE-2026-105519)',
    skenario: "A recent CVE case (added to KEV on 10 December 2026, patched by the vendor the same day): the IIS server resolves path equivalence wrongly, so path-based access rules can be bypassed. Microsoft has not published the exact path shape — this mission models its class (CWE-41) in the fictional TokoWirasekara, not the original payload. The shop report panel is guarded by a path rule; its handler may read another spelling as the same door.",
    tujuanAkhir: 'Read the report panel without signing in through an alternative path spelling, then prove the fix.',
    aksiPertamaLabel: 'Start: open the report panel (redirected to sign-in)',
    cabang: {
      filter: 'The proxy normalizes double slashes + dot segments before the check; the WAF closes encoded spellings after noise',
      reaksiTarget: 'Traversal/double-encoding probes raise vigilance; the encoding class is blocked first',
      jalurAlternatif: ['an encoded first letter of the panel passes the check and is resolved by the handler', 'uppercase / semicolon parameter / trailing dot are the same spelling to the handler', 'deep chain: a backslash spelling to the config export, service credentials to the customer API'],
      jalanBuntu: ['double slashes and /./ are normalized before the check — still redirected to sign-in', 'traversal ../ to .env is already patched with 403 — that is another class, not equivalence', 'tampering with a report ID parameter still hits the path rule'],
      rantai: 'The config export leaks internal service credentials that open the customer API.',
    },
    dampakLabel: { pathEquiv: 'The report panel is read through an alternative path spelling', pathEquivDalam: 'Deep chain: export + service credentials open customer data' },
    perbaikan: 'Canonicalize the path (decode, normalize separators/case/segments) before the access check, and re-authorize in the handler (defense in depth) — never trust the raw spelling. Detection: log raw vs resolved paths that differ on the same request. Advisory: CVE-2026-105519, KEV 10 December 2026, vendor out-of-band patch.',
    langkah: [
      L('recon', 'Know the rule', 'The report panel redirects to sign-in; robots.txt names the guarded path.',
        ['GET /panel-laporan (report panel): a path-based rule.', 'robots.txt leaks the protected path.', 'The response log compares raw vs resolved path.']),
      L('hipotesis', 'Two-parser hypothesis', 'The access rule and the handler are suspected to read path spellings differently.',
        ['The authorization check must live at the same resolution layer.', 'Equivalence: many spellings, one resource.', 'Test which spellings are normalized before the check.']),
      L('uji', 'Test the dead ends', 'Double slashes, /./, and traversal must fail — note the difference.',
        ['What the proxy normalizes still hits the rule.', 'A traversal 403 is the already-patched class.', 'Mind the noise: the WAF closes encoding first.']),
      L('eksploitasi', 'The spelling that passes', 'Prove one alternative spelling reaches the same report handler.',
        ['Encode one letter, change case, or add a semicolon.', 'One exact spelling is quieter than fuzzing.', 'If the WAF closes encoding, switch spelling class.']),
      L('dampak', 'Assess impact + chain', 'Sales reports leak without sign-in; the export opens service credentials. Take the flag.',
        ['Full authorization bypass from spelling alone.', 'The backslash export is the deep path.', 'The flag unlocks in the assessment panel.']),
      ...penutup('Canonicalization before the check makes every spelling redirect to sign-in alike.'),
    ],
  },
  'lab-kasus-cve-agen-kurir': {
    topik: 'CVE Case', model: 'Agent takeover — CVE-2026-136858 class',
    judul: 'CVE Case: The Courier Agent Is Taken Over (CVE-2026-136858)',
    skenario: "A recent CVE case (added to KEV on 10 December 2026, patched by JetBrains on 2 December 2026): TeamCity build-agent registration can be bypassed with no account — an attacker registers as an existing authorized agent and receives its builds + secrets. The vendor has not published the exact root cause — this mission models its class (CWE-639, client identity trusted from a user-controlled ID) as a fictional TokoWirasekara warehouse courier agent.",
    tujuanAkhir: 'Take over the authorized courier agent and receive its task, then prove the fix.',
    aksiPertamaLabel: 'Start: view the delivery status',
    cabang: {
      filter: 'New agents wait for admin approval; tasks with no agent identity are refused with 401',
      reaksiTarget: 'Sequential ID guesses trigger an alarm that locks registration; the real agent heartbeat cancels the fake token',
      jalurAlternatif: ['recon the agent ID from the status page, re-register as the legitimate agent (quiet, one try)', 'the X-Agen-Id header is trusted directly to fetch the task', 'chain: the vault code from the task opens the warehouse manifest'],
      jalanBuntu: ['registering a new agent only waits for approval — it receives no task', 'guessing random IDs triggers the alarm and locks registration', 'fetching the task with no agent identity is refused'],
      rantai: 'The agent task contains the warehouse vault code that opens the delivery manifest.',
    },
    dampakLabel: { agenKurirDiambilAlih: "The legitimate courier agent's task is received by the takeover", manifestGudangTerbaca: 'Chain: the vault code from the task opens the warehouse manifest' },
    perbaikan: 'A per-agent registration token bound cryptographically (a secret only the legitimate agent knows), refuse re-registration of an authorized ID without admin approval, and never trust an identity header/ID from the client. Detection: heartbeat conflicts + re-registration of an active agent. Advisory: CVE-2026-136858, KEV 10 December 2026, vendor patch 2 December 2026.',
    langkah: [
      L('recon', 'Know the agent', 'The status page names the agent on duty and how agents register.',
        ['The agent ID shows on the delivery status.', 'Agents register, then fetch tasks.', 'The question: what proves an agent identity?']),
      L('hipotesis', 'ID = identity hypothesis', 'The server is suspected to trust the agent ID sent by the client, with no token.',
        ['An ID is not a secret: it shows on a public page.', 'Re-registering a legitimate ID may replace its agent.', 'The identity header is worth testing too.']),
      L('uji', 'Test the dead ends', 'A new agent waits for approval; ID guesses trigger the alarm.',
        ['202 waiting = a new agent is not authorized.', 'Sequential guesses lock registration.', 'One exact attempt from recon is quieter.']),
      L('eksploitasi', 'Replace the legitimate agent', 'Re-register as the authorized agent, then fetch its task immediately.',
        ['POST /gudang/agen/daftar (warehouse/agent/register) with the legitimate agent ID.', 'Fetch /gudang/agen/tugas (task) before the heartbeat cancels you.', 'Or test the X-Agen-Id header directly.']),
      L('dampak', 'Assess impact + chain', 'The task holds operational secrets; the vault code opens the manifest. Take the flag.',
        ['Agent takeover = receiving its work + secrets.', 'The manifest is the chain impact.', 'The flag unlocks in the assessment panel.']),
      ...penutup('A bound agent token makes re-registration + identity headers be refused, while the legitimate agent keeps working.'),
    ],
  },
};
