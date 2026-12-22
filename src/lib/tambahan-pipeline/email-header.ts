// email-header-analyzer (TAM-4, spec §5.9.1): parser header
// email tulisan tangan, nol dependensi. Header diurai lokal
// saja: tidak disimpan, tidak dikirim, tidak di-console-log.
// Verdict SPF/DKIM/DMARC/ARC adalah hasil yang TERCATAT di
// header (Authentication-Results dsb. dari server penerima),
// bukan verifikasi live — tidak ada lookup DNS di tool ini
// (CSP connect-src tidak berubah). Header hop awal bisa
// dipalsukan pengirim; ini alat baca/edukasi, bukan atribusi
// pasti pengirim asli. Beda dari email-auth (audit record DNS
// SPF/DMARC/DKIM) dan headers-audit (header HTTP).
export const HEADER_MAKS_KARAKTER = 262144; // 256 KiB, berlabel

export interface HeaderMentah { nama: string; nilai: string }
export interface Hop {
  dari: string; oleh: string; dengan: string; id: string;
  untuk: string; tanggal: Date | null; tanggalTeks: string;
  jedaDetik: number | null; // dari hop sebelumnya (kronologis)
  mentah: string;
}
export interface HasilAuth {
  metode: string; hasil: string; detail: string; sumber: string;
}
export interface KartuVerdict {
  metode: 'SPF' | 'DKIM' | 'DMARC' | 'ARC';
  status: string; // pass/fail/softfail/neutral/none/tidak tercatat
  tingkat: 'baik' | 'waspada' | 'buruk' | 'netral';
  penjelasan: string; detail: string;
}
export interface AnalisisHeader {
  valid: boolean; pesanInvalid: string;
  headers: HeaderMentah[]; barisInvalid: number;
  adaBadan: boolean;
  ringkas: Record<string, string>;
  hops: Hop[]; // kronologis pengirim -> penerima
  auth: HasilAuth[];
  verdict: KartuVerdict[];
  anomali: string[];
  totalJedaDetik: number | null;
}

/** Dekode encoded-word RFC 2047 (=?utf-8?B/Q?...?=) untuk tampil. */
export function dekodeEncodedWord(s: string): string {
  return s.replace(/=\?([^?]+)\?([bBqQ])\?([^?]*)\?=/g,
    (_m, charset: string, enc: string, data: string) => {
      try {
        let bytes: Uint8Array;
        if (enc.toLowerCase() === 'b') {
          const bin = atob(data);
          bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
        } else {
          const qp = data.replace(/_/g, ' ')
            .replace(/=([0-9A-Fa-f]{2})/g,
              (_x, h: string) => String.fromCharCode(parseInt(h, 16)));
          bytes = Uint8Array.from(qp, (c) => c.charCodeAt(0) & 0xff);
        }
        return new TextDecoder(charset.toLowerCase()).decode(bytes);
      } catch { return data; }
    }).replace(/\?=\s+=\?/g, '?==?'); // spasi antar encoded-word
}

export function parseHeaderMentah(raw: string):
  { headers: HeaderMentah[]; barisInvalid: number; adaBadan: boolean } {
  const headers: HeaderMentah[] = [];
  let barisInvalid = 0, adaBadan = false;
  const baris = raw.replace(/\r\n?/g, '\n').split('\n');
  for (const b of baris) {
    if (b === '') { adaBadan = true; break; } // badan email diabaikan
    if (/^[ \t]/.test(b)) { // folded line: lanjutan header sebelumnya
      if (headers.length) {
        headers[headers.length - 1].nilai += ' ' + b.trim();
      } else barisInvalid++;
      continue;
    }
    const m = b.match(/^([!-9;-~]+):[ \t]?(.*)$/);
    if (m) headers.push({ nama: m[1], nilai: m[2].trim() });
    else if (b.trim()) barisInvalid++;
  }
  return { headers, barisInvalid, adaBadan };
}

const ambil = (h: HeaderMentah[], nama: string) =>
  h.filter((x) => x.nama.toLowerCase() === nama.toLowerCase())
    .map((x) => x.nilai);
const domainDari = (s: string): string => {
  const m = s.match(/@([A-Za-z0-9.-]+\.[A-Za-z]{2,})/);
  return m ? m[1].toLowerCase().replace(/[>\])].*$/, '') : '';
};
const selaras = (a: string, b: string) =>
  a === b || a.endsWith('.' + b) || b.endsWith('.' + a);

function parseHop(nilai: string): Omit<Hop, 'jedaDetik'> {
  const titikKoma = nilai.lastIndexOf(';');
  const utama = titikKoma >= 0 ? nilai.slice(0, titikKoma) : nilai;
  const tanggalTeks = titikKoma >= 0 ? nilai.slice(titikKoma + 1).trim() : '';
  const klausa = (kata: string) => {
    const m = utama.match(new RegExp(
      `\\b${kata}\\s+([^\\s(]+(?:\\s*\\([^)]*\\))?)`, 'i'));
    return m ? m[1].trim() : '';
  };
  const tgl = tanggalTeks ? new Date(tanggalTeks) : null;
  return {
    dari: klausa('from'), oleh: klausa('by'), dengan: klausa('with'),
    id: klausa('id'), untuk: klausa('for'),
    tanggal: tgl && !Number.isNaN(tgl.getTime()) ? tgl : null,
    tanggalTeks, mentah: nilai,
  };
}

function parseAuthResults(nilai: string, sumber: string): HasilAuth[] {
  // authserv-id; metode=hasil props; metode=hasil props
  const bagian = nilai.split(';').map((s) => s.trim()).filter(Boolean);
  const out: HasilAuth[] = [];
  for (const b of bagian.slice(1)) {
    const m = b.match(/^([a-z][a-z0-9-]*)\s*=\s*([a-z]+)\b(.*)$/i);
    if (m) {
      out.push({
        metode: m[1].toLowerCase(), hasil: m[2].toLowerCase(),
        detail: m[3].trim(), sumber,
      });
    }
  }
  return out;
}

const PENJELASAN: Record<string, Record<string, string>> = {
  SPF: {
    pass: 'Server pengirim tercatat diizinkan domain pengirim amplop.',
    fail: 'Server pengirim TIDAK diizinkan domain pengirim amplop — tanda spoofing kuat.',
    softfail: 'Domain pengirim amplop meragukan server ini, tapi tidak menolak tegas.',
    neutral: 'Domain pengirim amplop tidak menyatakan sikap soal server ini.',
    none: 'Tidak ada record SPF yang dinilai server penerima.',
    temperror: 'Pemeriksaan SPF gagal sementara di server penerima.',
    permerror: 'Record SPF domain pengirim rusak/tidak valid.',
  },
  DKIM: {
    pass: 'Tanda tangan DKIM valid — isi tidak diubah sejak ditandatangani domain itu.',
    fail: 'Tanda tangan DKIM tidak valid — isi mungkin diubah atau kunci salah.',
    neutral: 'DKIM tidak menghasilkan vonis tegas di server penerima.',
    none: 'Tidak ada tanda tangan DKIM yang dinilai.',
    temperror: 'Pemeriksaan DKIM gagal sementara di server penerima.',
    permerror: 'Tanda tangan/record DKIM tidak valid secara permanen.',
  },
  DMARC: {
    pass: 'Domain From selaras dengan SPF/DKIM yang lolos menurut kebijakan DMARC.',
    fail: 'DMARC gagal: From tidak selaras dengan autentikasi yang lolos.',
    none: 'Tidak ada kebijakan DMARC yang dinilai untuk domain From.',
    temperror: 'Pemeriksaan DMARC gagal sementara di server penerima.',
    permerror: 'Record DMARC domain From tidak valid.',
  },
  ARC: {
    pass: 'Rantai ARC utuh — hasil autentikasi hop sebelumnya dapat dipercaya penerus.',
    fail: 'Rantai ARC rusak — hasil autentikasi hop sebelumnya tidak bisa dipercaya.',
    none: 'Tidak ada rantai ARC yang dinilai.',
  },
};

const PENJELASAN_EN: Record<string, Record<string, string>> = {
  SPF: {
    pass: 'The sending server is recorded as authorized by the envelope sender domain.',
    fail: 'The sending server is NOT authorized by the envelope sender domain — a strong spoofing sign.',
    softfail: 'The envelope sender domain doubts this server, but does not firmly reject it.',
    neutral: 'The envelope sender domain takes no stance on this server.',
    none: 'No SPF record was evaluated by the receiving server.',
    temperror: 'The SPF check failed temporarily at the receiving server.',
    permerror: 'The sender domain SPF record is broken/invalid.',
  },
  DKIM: {
    pass: 'The DKIM signature is valid — content was not changed since that domain signed it.',
    fail: 'The DKIM signature is invalid — content may have been changed or the key is wrong.',
    neutral: 'DKIM produced no firm verdict at the receiving server.',
    none: 'No DKIM signature was evaluated.',
    temperror: 'The DKIM check failed temporarily at the receiving server.',
    permerror: 'The DKIM signature/record is permanently invalid.',
  },
  DMARC: {
    pass: 'The From domain aligns with passing SPF/DKIM under the DMARC policy.',
    fail: 'DMARC failed: From does not align with passing authentication.',
    none: 'No DMARC policy was evaluated for the From domain.',
    temperror: 'The DMARC check failed temporarily at the receiving server.',
    permerror: 'The From domain DMARC record is invalid.',
  },
  ARC: {
    pass: 'The ARC chain is intact — earlier-hop authentication results can be trusted downstream.',
    fail: 'The ARC chain is broken — earlier-hop authentication results cannot be trusted.',
    none: 'No ARC chain was evaluated.',
  },
};

export type EmailHeaderLocale = 'id' | 'en';

export function analisisHeader(raw: string, locale: EmailHeaderLocale = 'id'): AnalisisHeader {
  const en = locale === 'en';
  const kosong: AnalisisHeader = {
    valid: false, pesanInvalid: '', headers: [], barisInvalid: 0,
    adaBadan: false, ringkas: {}, hops: [], auth: [], verdict: [],
    anomali: [], totalJedaDetik: null,
  };
  if (raw.length > HEADER_MAKS_KARAKTER) {
    return { ...kosong, pesanInvalid: en
      ? `Headers exceed the ${HEADER_MAKS_KARAKTER / 1024} KiB limit — paste only the headers, not the whole email body.`
      : `Header melebihi batas ${HEADER_MAKS_KARAKTER / 1024} KiB — tempel headernya saja, bukan seluruh isi email.` };
  }
  const { headers, barisInvalid, adaBadan } = parseHeaderMentah(raw);
  const namaAda = new Set(headers.map((h) => h.nama.toLowerCase()));
  const dikenal = ['received', 'from', 'to', 'subject', 'date',
    'message-id', 'authentication-results', 'dkim-signature',
    'return-path'].filter((n) => namaAda.has(n));
  if (headers.length < 3 || dikenal.length < 2) {
    return { ...kosong, headers, barisInvalid, adaBadan,
      pesanInvalid: en
        ? 'This does not look like raw email headers yet. Get the full headers first (Gmail/Outlook instructions below), then paste them here.'
        : 'Ini belum terlihat seperti header email mentah. Ambil header lengkapnya dulu (petunjuk Gmail/Outlook di bawah), lalu tempel di sini.' };
  }

  const ringkas: Record<string, string> = {};
  const kunciRingkas = en
    ? [['From', 'From'], ['To', 'To'], ['Subject', 'Subject'], ['Date', 'Date'],
      ['Message-ID', 'Message-ID'], ['Return-Path', 'Return-Path'],
      ['Reply-To', 'Reply-To']] as const
    : [['Dari', 'From'], ['Untuk', 'To'],
      ['Subjek', 'Subject'], ['Tanggal', 'Date'],
      ['Message-ID', 'Message-ID'], ['Return-Path', 'Return-Path'],
      ['Reply-To', 'Reply-To']] as const;
  for (const [kunci, nama] of kunciRingkas) {
    const v = ambil(headers, nama)[0];
    if (v) ringkas[kunci] = dekodeEncodedWord(v);
  }

  // Received teratas = hop terakhir; balik jadi kronologis.
  const hopsMentah = ambil(headers, 'Received').map(parseHop).reverse();
  const hops: Hop[] = hopsMentah.map((h, i) => ({
    ...h,
    jedaDetik: i > 0 && h.tanggal && hopsMentah[i - 1].tanggal
      ? Math.round((h.tanggal.getTime()
          - hopsMentah[i - 1].tanggal!.getTime()) / 1000)
      : null,
  }));
  const bertanggal = hops.filter((h) => h.tanggal);
  const totalJedaDetik = bertanggal.length >= 2
    ? Math.round((bertanggal[bertanggal.length - 1].tanggal!.getTime()
        - bertanggal[0].tanggal!.getTime()) / 1000)
    : null;

  const auth: HasilAuth[] = [];
  for (const v of ambil(headers, 'Authentication-Results')) {
    auth.push(...parseAuthResults(v, 'Authentication-Results'));
  }
  for (const v of ambil(headers, 'ARC-Authentication-Results')) {
    auth.push(...parseAuthResults(v, 'ARC-Authentication-Results'));
  }
  for (const v of ambil(headers, 'Received-SPF')) {
    const m = v.match(/^([a-z]+)\b/i);
    if (m) auth.push({ metode: 'spf', hasil: m[1].toLowerCase(),
      detail: v.slice(m[0].length).trim(), sumber: 'Received-SPF' });
  }

  const verdict: KartuVerdict[] = (['SPF', 'DKIM', 'DMARC', 'ARC'] as const)
    .map((metode) => {
      const cocok = auth.filter((a) => a.metode === metode.toLowerCase());
      // Hasil tercatat terakhir (paling atas di header) yang utama;
      // ARC juga bisa dinilai dari keberadaan ARC-Seal.
      const utama = cocok[0];
      if (!utama) {
        const adaSeal = metode === 'ARC' && namaAda.has('arc-seal');
        return {
          metode, status: adaSeal
            ? (en ? 'seal present, result not recorded' : 'seal ada, hasil tak tercatat')
            : (en ? 'not recorded' : 'tidak tercatat'), tingkat: 'netral' as const,
          penjelasan: metode === 'ARC' && adaSeal
            ? (en
              ? 'An ARC-Seal is present, but its chain evaluation result is not recorded in these headers.'
              : 'Ada ARC-Seal, tapi hasil penilaian rantainya tidak tercatat di header ini.')
            : (en
              ? `No ${metode} result is recorded in these headers — that does not mean it failed; the receiving server may not write it.`
              : `Hasil ${metode} tidak tercatat di header ini — bukan berarti gagal, server penerima mungkin tidak menuliskannya.`),
          detail: '',
        };
      }
      const tingkat = utama.hasil === 'pass' ? 'baik'
        : utama.hasil === 'fail' ? 'buruk'
        : ['softfail', 'temperror', 'permerror'].includes(utama.hasil)
          ? 'waspada' : 'netral';
      return {
        metode, status: utama.hasil, tingkat: tingkat as KartuVerdict['tingkat'],
        penjelasan: (en ? PENJELASAN_EN : PENJELASAN)[metode][utama.hasil]
          ?? (en
            ? `The ${metode} result is recorded as "${utama.hasil}" at the receiving server.`
            : `Hasil ${metode} tercatat "${utama.hasil}" di server penerima.`),
        detail: [utama.detail, en ? `source: ${utama.sumber}` : `sumber: ${utama.sumber}`,
          cocok.length > 1
            ? (en ? `${cocok.length} recorded results` : `${cocok.length} hasil tercatat`) : '']
          .filter(Boolean).join(' · '),
      };
    });

  const anomali: string[] = [];
  hops.forEach((h, i) => {
    if (h.jedaDetik !== null && h.jedaDetik < 0) {
      anomali.push(en
        ? `Clock went backwards at hop ${i + 1}: recorded ${Math.abs(h.jedaDetik)} seconds earlier than the previous hop — server clocks are out of sync or early-hop headers were forged.`
        : `Jam mundur di hop ${i + 1}: tercatat ${Math.abs(h.jedaDetik)} detik lebih awal dari hop sebelumnya — jam server tidak sinkron atau header hop awal dipalsukan.`);
    }
    if (h.jedaDetik !== null && h.jedaDetik > 86400) {
      anomali.push(en
        ? `Hop ${i + 1} delay is over a day (${Math.round(h.jedaDetik / 3600)} hours) — a long queue or an implausible date.`
        : `Jeda hop ${i + 1} lebih dari sehari (${Math.round(h.jedaDetik / 3600)} jam) — antrean panjang atau tanggal tidak wajar.`);
    }
    if (!h.tanggal) {
      anomali.push(en
        ? `Hop ${i + 1} has no readable date — its timing cannot be verified.`
        : `Hop ${i + 1} tanpa tanggal terbaca — urutan waktunya tidak bisa diverifikasi.`);
    }
  });
  const domainFrom = domainDari(ambil(headers, 'From')[0] ?? '');
  const domainReturn = domainDari(ringkas['Return-Path'] ?? '');
  if (domainFrom && domainReturn && !selaras(domainFrom, domainReturn)) {
    anomali.push(en
      ? `The From domain (${domainFrom}) differs from Return-Path (${domainReturn}) — normal for bulk sending services, suspicious for personal email.`
      : `Domain From (${domainFrom}) berbeda dari Return-Path (${domainReturn}) — wajar untuk layanan kirim massal, mencurigakan untuk email personal.`);
  }
  const domainReply = domainDari(ringkas['Reply-To'] ?? '');
  if (domainFrom && domainReply && !selaras(domainFrom, domainReply)) {
    anomali.push(en
      ? `Reply-To (${domainReply}) is a different domain from From (${domainFrom}) — your reply goes to someone else; check before replying.`
      : `Reply-To (${domainReply}) berbeda domain dari From (${domainFrom}) — balasanmu pergi ke pihak lain; periksa sebelum membalas.`);
  }
  const dkim = ambil(headers, 'DKIM-Signature')[0];
  const domainDkim = dkim?.match(/\bd=([^;\s]+)/)?.[1]?.toLowerCase() ?? '';
  if (domainFrom && domainDkim && !selaras(domainFrom, domainDkim)) {
    anomali.push(en
      ? `DKIM was signed by domain ${domainDkim}, not the From domain ${domainFrom} — check its DMARC alignment.`
      : `DKIM ditandatangani domain ${domainDkim}, bukan domain From ${domainFrom} — periksa keselarasan DMARC-nya.`);
  }
  const domainMid = domainDari(ringkas['Message-ID'] ?? '');
  if (domainFrom && domainMid && !selaras(domainFrom, domainMid)) {
    anomali.push(en
      ? `The Message-ID domain (${domainMid}) differs from From (${domainFrom}) — often normal via sending services, but note it.`
      : `Domain Message-ID (${domainMid}) berbeda dari From (${domainFrom}) — sering wajar lewat layanan kirim, tapi catat.`);
  }
  if (ambil(headers, 'From').length > 1) {
    anomali.push(en
      ? 'There is more than one From header — unusual and can confuse email clients.'
      : 'Ada lebih dari satu header From — tidak lazim dan bisa membingungkan klien email.');
  }
  for (const wajib of ['From', 'Date', 'Message-ID']) {
    if (!namaAda.has(wajib.toLowerCase())) {
      anomali.push(en
        ? `The ${wajib} header is missing — legitimate email almost always has it.`
        : `Header ${wajib} tidak ada — email sah hampir selalu memilikinya.`);
    }
  }
  if (!auth.length) {
    anomali.push(en
      ? 'No Authentication-Results/Received-SPF: the receiving server did not record SPF/DKIM/DMARC verdicts in these headers.'
      : 'Tidak ada Authentication-Results/Received-SPF: server penerima tidak mencatat verdict SPF/DKIM/DMARC di header ini.');
  }
  if (barisInvalid > 0) {
    anomali.push(en
      ? `${barisInvalid} lines could not be read as headers and were ignored.`
      : `${barisInvalid} baris tidak terbaca sebagai header dan diabaikan.`);
  }

  return {
    valid: true, pesanInvalid: '', headers, barisInvalid, adaBadan,
    ringkas, hops, auth, verdict, anomali, totalJedaDetik,
  };
}

export function formatJeda(detik: number | null, locale: EmailHeaderLocale = 'id'): string {
  const en = locale === 'en';
  if (detik === null) return en ? 'unknown delay' : 'jeda tak diketahui';
  const tanda = detik < 0 ? '−' : '';
  const a = Math.abs(detik);
  if (en) {
    if (a < 60) return `${tanda}${a} sec`;
    if (a < 3600) return `${tanda}${Math.floor(a / 60)} min ${a % 60} sec`;
    if (a < 86400) return `${tanda}${Math.floor(a / 3600)} h ${Math.floor((a % 3600) / 60)} min`;
    return `${tanda}${Math.floor(a / 86400)} d ${Math.floor((a % 86400) / 3600)} h`;
  }
  if (a < 60) return `${tanda}${a} detik`;
  if (a < 3600) return `${tanda}${Math.floor(a / 60)} mnt ${a % 60} dtk`;
  if (a < 86400) return `${tanda}${Math.floor(a / 3600)} jam ${Math.floor((a % 3600) / 60)} mnt`;
  return `${tanda}${Math.floor(a / 86400)} hari ${Math.floor((a % 86400) / 3600)} jam`;
}

export function laporanHeader(h: AnalisisHeader, markdown = false, locale: EmailHeaderLocale = 'id'): string {
  const en = locale === 'en';
  const b: string[] = [];
  b.push(markdown
    ? (en ? '# Email Header Analysis Report' : '# Laporan Analisis Header Email')
    : (en ? 'EMAIL HEADER ANALYSIS REPORT' : 'LAPORAN ANALISIS HEADER EMAIL'));
  b.push(en
    ? 'The verdicts below are results recorded in the headers by the receiving server, not live DNS verification. Early-hop headers can be forged.'
    : 'Verdict di bawah adalah hasil yang tercatat di header dari server penerima, bukan verifikasi DNS live. Header hop awal bisa dipalsukan.');
  b.push('');
  for (const [k, v] of Object.entries(h.ringkas)) b.push(`${k}: ${v}`);
  b.push('', markdown
    ? (en ? '## Recorded verdicts' : '## Verdict tercatat')
    : (en ? 'RECORDED VERDICTS' : 'VERDICT TERCATAT'));
  for (const v of h.verdict) {
    b.push(`- ${v.metode}: ${v.status} — ${v.penjelasan}${v.detail ? ` (${v.detail})` : ''}`);
  }
  b.push('', markdown
    ? (en ? '## Received chain (sender to recipient)' : '## Rantai Received (pengirim ke penerima)')
    : (en ? 'RECEIVED CHAIN' : 'RANTAI RECEIVED'));
  h.hops.forEach((hop, i) => {
    b.push(en
      ? `${i + 1}. from ${hop.dari || '?'} by ${hop.oleh || '?'}`
        + `${hop.dengan ? ` with ${hop.dengan}` : ''}`
        + ` — ${hop.tanggalTeks || 'no date'}`
        + `${i > 0 ? ` (delay ${formatJeda(hop.jedaDetik, locale)})` : ''}`
      : `${i + 1}. dari ${hop.dari || '?'} oleh ${hop.oleh || '?'}`
        + `${hop.dengan ? ` dengan ${hop.dengan}` : ''}`
        + ` — ${hop.tanggalTeks || 'tanpa tanggal'}`
        + `${i > 0 ? ` (jeda ${formatJeda(hop.jedaDetik)})` : ''}`);
  });
  if (h.totalJedaDetik !== null) {
    b.push(en
      ? `Total recorded journey: ${formatJeda(h.totalJedaDetik, locale)}`
      : `Total perjalanan tercatat: ${formatJeda(h.totalJedaDetik)}`);
  }
  b.push('', markdown
    ? (en ? '## Anomalies & notes' : '## Anomali & catatan')
    : (en ? 'ANOMALIES & NOTES' : 'ANOMALI & CATATAN'));
  if (h.anomali.length) for (const a of h.anomali) b.push(`- ${a}`);
  else b.push(en
    ? '- No anomalies detected by this parser (not a guarantee the email is legitimate).'
    : '- Tidak ada anomali yang terdeteksi parser ini (bukan jaminan email sah).');
  return b.join('\n') + '\n';
}

// Contoh teranonimkan (domain .example, IP dokumentasi RFC 5737):
// folded lines, Received berlapis, Authentication-Results multi.
export const CONTOH_HEADER = `Delivered-To: penerima@contoh.example
Received: by 2002:a05:0000:0000:0000:0000:0000:0001 with SMTP id contoh1;
        Tue, 08 Dec 2026 09:14:22 +0700
X-Received: by 2002:a17:0000:0000:0000:0000:0000:0002 with SMTP id contoh2;
        Tue, 08 Dec 2026 09:14:21 +0700
ARC-Seal: i=1; a=rsa-sha256; t=1796698461; cv=none;
        d=contoh.example; s=arc-2026; b=CONTOHTIDAKASLI
ARC-Authentication-Results: i=1; mx.contoh.example;
        spf=pass (domain of pengirim@bank.contoh.example designates 192.0.2.10 as permitted sender) smtp.mailfrom=pengirim@bank.contoh.example;
        dkim=pass header.i=@bank.contoh.example header.s=sel1;
        dmarc=pass (p=REJECT) header.from=bank.contoh.example;
        arc=pass
Return-Path: <pengirim@bank.contoh.example>
Received: from mail.bank.contoh.example (mail.bank.contoh.example [192.0.2.10])
        by mx.contoh.example with ESMTPS id contoh3
        for <penerima@contoh.example>;
        Tue, 08 Dec 2026 09:13:58 +0700
Received: from aplikasi-internal (unknown [198.51.100.7])
        by mail.bank.contoh.example with ESMTPSA id contoh4;
        Tue, 08 Dec 2026 09:12:10 +0700
Authentication-Results: mx.contoh.example;
        spf=pass (domain of pengirim@bank.contoh.example designates 192.0.2.10 as permitted sender) smtp.mailfrom=pengirim@bank.contoh.example;
        dkim=pass header.i=@bank.contoh.example header.s=sel1 header.b=CONTOH;
        dmarc=pass (p=REJECT sp=REJECT dis=NONE) header.from=bank.contoh.example
DKIM-Signature: v=1; a=rsa-sha256; c=relaxed/relaxed;
        d=bank.contoh.example; s=sel1; t=1796698330;
        h=from:to:subject:date:message-id; bh=CONTOHHASH=;
        b=CONTOHTANDATANGAN
From: Bank Contoh <pengirim@bank.contoh.example>
To: penerima@contoh.example
Subject: =?UTF-8?Q?Tagihan_kartu_kredit_=E2=80=94_jatuh_tempo_15_Desember?=
Date: Tue, 08 Dec 2026 09:12:05 +0700
Message-ID: <contoh-1234@bank.contoh.example>
MIME-Version: 1.0
Content-Type: text/plain; charset="UTF-8"`;

// English sample (anonymized, .example domains, RFC 5737 documentation IPs).
export const CONTOH_HEADER_EN = `Delivered-To: recipient@example.example
Received: by 2002:a05:0000:0000:0000:0000:0000:0001 with SMTP id sample1;
        Tue, 08 Dec 2026 09:14:22 +0700
X-Received: by 2002:a17:0000:0000:0000:0000:0000:0002 with SMTP id sample2;
        Tue, 08 Dec 2026 09:14:21 +0700
ARC-Seal: i=1; a=rsa-sha256; t=1796698461; cv=none;
        d=example.example; s=arc-2026; b=SAMPLENOTREAL
ARC-Authentication-Results: i=1; mx.example.example;
        spf=pass (domain of sender@bank.example.example designates 192.0.2.10 as permitted sender) smtp.mailfrom=sender@bank.example.example;
        dkim=pass header.i=@bank.example.example header.s=sel1;
        dmarc=pass (p=REJECT) header.from=bank.example.example;
        arc=pass
Return-Path: <sender@bank.example.example>
Received: from mail.bank.example.example (mail.bank.example.example [192.0.2.10])
        by mx.example.example with ESMTPS id sample3
        for <recipient@example.example>;
        Tue, 08 Dec 2026 09:13:58 +0700
Received: from internal-app (unknown [198.51.100.7])
        by mail.bank.example.example with ESMTPSA id sample4;
        Tue, 08 Dec 2026 09:12:10 +0700
Authentication-Results: mx.example.example;
        spf=pass (domain of sender@bank.example.example designates 192.0.2.10 as permitted sender) smtp.mailfrom=sender@bank.example.example;
        dkim=pass header.i=@bank.example.example header.s=sel1 header.b=SAMPLE;
        dmarc=pass (p=REJECT sp=REJECT dis=NONE) header.from=bank.example.example
DKIM-Signature: v=1; a=rsa-sha256; c=relaxed/relaxed;
        d=bank.example.example; s=sel1; t=1796698330;
        h=from:to:subject:date:message-id; bh=SAMPLEHASH=;
        b=SAMPLESIGNATURE
From: Example Bank <sender@bank.example.example>
To: recipient@example.example
Subject: =?UTF-8?Q?Credit_card_bill_=E2=80=94_due_15_December?=
Date: Tue, 08 Dec 2026 09:12:05 +0700
Message-ID: <sample-1234@bank.example.example>
MIME-Version: 1.0
Content-Type: text/plain; charset="UTF-8"`;
