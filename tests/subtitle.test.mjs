// Tes MED-5: media-pipeline/subtitle.ts — fixture parser konsep
// §3.C PENUH (delta 11-08/11-17): koma→titik pada semua timestamp
// VTT; header WEBVTT selalu ada; cue multi-baris utuh; timestamp
// tanpa jam diterima; berkas tanpa nomor urut diterima; shift
// −5.000 ms pada cue mulai 2.000 ms → dijepit ke 0 DAN terhitung;
// drift dua jangkar linear pada fixture dua titik diketahui; byte
// Windows-1252 ter-decode tanpa mojibake DAN fallbackUsed = true;
// keluaran selalu UTF-8 valid; round-trip SRT→VTT→SRT ±1 ms.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseSubtitles, serializeVTT, serializeSRT,
  shiftCues, driftCues, decodeSubtitleBytes,
  parseCueTime, formatCueTime,
  SUBTITLE_MAX_BYTES, SUBTITLE_MAX_CUES, checkSubtitleCaps,
} from '../src/lib/media-pipeline/subtitle.ts';

const SRT_BASIC = `1
00:00:00,500 --> 00:00:02,000
Halo dunia

2
00:00:02,500 --> 00:00:04,250
Baris pertama
Baris kedua <i>miring</i>

3
01:02:03,750 --> 01:02:05,000
Cue ketiga
`;

describe('parseSubtitles — SRT dasar', () => {
  it('tiga cue terbaca dengan waktu ms eksak dan format srt', () => {
    const r = parseSubtitles(SRT_BASIC);
    assert.equal(r.format, 'srt');
    assert.equal(r.stats.total, 3);
    assert.equal(r.stats.overlapping, 0);
    assert.equal(r.stats.skippedBlocks, 0);
    assert.deepEqual(r.cues[0], { startMs: 500, endMs: 2000, text: 'Halo dunia' });
    assert.equal(r.cues[2].startMs, 3723750);
    assert.equal(r.cues[2].endMs, 3725000);
  });

  it('cue multi-baris utuh, tag <i> dipertahankan apa adanya', () => {
    const r = parseSubtitles(SRT_BASIC);
    assert.equal(r.cues[1].text, 'Baris pertama\nBaris kedua <i>miring</i>');
  });

  it('timestamp tanpa jam diterima (02:03,500 = 123500 ms)', () => {
    const r = parseSubtitles('1\n02:03,500 --> 02:05,000\nTanpa jam\n');
    assert.equal(r.stats.total, 1);
    assert.equal(r.cues[0].startMs, 123500);
    assert.equal(r.cues[0].endMs, 125000);
  });

  it('berkas tanpa nomor urut diterima', () => {
    const r = parseSubtitles('00:00:01,000 --> 00:00:02,000\nSatu\n\n00:00:03,000 --> 00:00:04,000\nDua\n');
    assert.equal(r.stats.total, 2);
    assert.equal(r.cues[1].text, 'Dua');
  });

  it('BOM dan CRLF ditoleransi', () => {
    const r = parseSubtitles('﻿1\r\n00:00:01,000 --> 00:00:02,000\r\nCRLF\r\n');
    assert.equal(r.stats.total, 1);
    assert.equal(r.cues[0].text, 'CRLF');
  });

  it('blok rusak dilewati + terhitung, cue valid tetap terbaca', () => {
    const r = parseSubtitles(
      'ini bukan cue\nsama sekali\n\n1\n00:00:01,000 --> 00:00:02,000\nValid\n\n2\nwaktu rusak --> entah\nHilang\n',
    );
    assert.equal(r.stats.total, 1);
    assert.equal(r.stats.skippedBlocks, 2);
    assert.equal(r.cues[0].text, 'Valid');
  });

  it('cue tumpang tindih terhitung dan DIPERTAHANKAN apa adanya', () => {
    const r = parseSubtitles(
      '1\n00:00:01,000 --> 00:00:03,000\nA\n\n2\n00:00:02,500 --> 00:00:04,000\nB\n\n3\n00:00:04,000 --> 00:00:05,000\nC\n',
    );
    assert.equal(r.stats.total, 3);
    assert.equal(r.stats.overlapping, 1); // B mulai sebelum A selesai; C tepat di akhir B bukan tumpang tindih
    assert.equal(r.cues[1].startMs, 2500);
  });
});

describe('parseSubtitles — VTT', () => {
  const VTT = 'WEBVTT\n\n00:00:01.500 --> 00:00:03.000 align:center position:50%\nHalo VTT\n\ncue-id-2\n02:03.500 --> 02:05.000\nTanpa jam, ber-ID\n';
  it('header WEBVTT terdeteksi, format vtt, titik desimal', () => {
    const r = parseSubtitles(VTT);
    assert.equal(r.format, 'vtt');
    assert.equal(r.stats.total, 2);
    assert.equal(r.cues[0].startMs, 1500);
  });
  it('pengaturan cue sesudah timestamp dipertahankan', () => {
    const r = parseSubtitles(VTT);
    assert.equal(r.cues[0].settings, 'align:center position:50%');
    assert.equal(r.cues[1].settings, undefined);
  });
  it('timestamp VTT tanpa jam diterima (02:03.500)', () => {
    const r = parseSubtitles(VTT);
    assert.equal(r.cues[1].startMs, 123500);
  });
  it('blok NOTE/STYLE dilewati tanpa mengotori statistik rusak', () => {
    const r = parseSubtitles('WEBVTT\n\nNOTE komentar\nbaris kedua\n\n00:00:01.000 --> 00:00:02.000\nIsi\n');
    assert.equal(r.stats.total, 1);
    assert.equal(r.stats.skippedBlocks, 0);
  });
});

describe('serializeVTT / serializeSRT', () => {
  const { cues } = parseSubtitles(SRT_BASIC);
  it('header WEBVTT selalu ada di awal keluaran', () => {
    assert.ok(serializeVTT(cues).startsWith('WEBVTT\n\n'));
    assert.ok(serializeVTT([]).startsWith('WEBVTT'));
  });
  it('koma→titik pada SEMUA timestamp VTT, jam selalu ada', () => {
    const out = serializeVTT(cues);
    const timingLines = out.split('\n').filter((l) => l.includes('-->'));
    assert.equal(timingLines.length, 3);
    for (const l of timingLines) {
      assert.match(l, /^\d{2}:\d{2}:\d{2}\.\d{3} --> \d{2}:\d{2}:\d{2}\.\d{3}/);
      assert.ok(!l.includes(','), `koma tersisa: ${l}`);
    }
    assert.ok(out.includes('00:00:00.500 --> 00:00:02.000'));
    assert.ok(out.includes('01:02:03.750 --> 01:02:05.000'));
  });
  it('serializeSRT: nomor urut + koma desimal', () => {
    const out = serializeSRT(cues);
    assert.ok(out.startsWith('1\n00:00:00,500 --> 00:00:02,000\nHalo dunia'));
    assert.ok(out.includes('\n2\n00:00:02,500 --> 00:00:04,250\n'));
    assert.ok(!out.includes('.500 -->'));
  });
  it('pengaturan cue ikut terserialisasi di VTT', () => {
    const out = serializeVTT([{ startMs: 1000, endMs: 2000, text: 'X', settings: 'align:end' }]);
    assert.ok(out.includes('00:00:01.000 --> 00:00:02.000 align:end'));
  });
  it('round-trip SRT→VTT→SRT mempertahankan waktu ±1 ms dan teks', () => {
    const back = parseSubtitles(serializeVTT(cues));
    assert.equal(back.format, 'vtt');
    assert.equal(back.cues.length, cues.length);
    back.cues.forEach((c, i) => {
      assert.ok(Math.abs(c.startMs - cues[i].startMs) <= 1);
      assert.ok(Math.abs(c.endMs - cues[i].endMs) <= 1);
      assert.equal(c.text, cues[i].text);
    });
    const srtAgain = parseSubtitles(serializeSRT(back.cues));
    assert.deepEqual(srtAgain.cues, cues);
  });
  it('keluaran lolos TextDecoder utf-8 fatal (selalu UTF-8)', () => {
    const bytes = new TextEncoder().encode(serializeVTT(cues));
    assert.doesNotThrow(() => new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  });
});

describe('shiftCues — jepit ke 0 dan laporkan (delta 11-17)', () => {
  it('shift −5000 ms pada cue mulai 2000 ms → start 0 DAN clampedCount memuatnya', () => {
    const { cues, clampedCount } = shiftCues([{ startMs: 2000, endMs: 3500, text: 'A' }], -5000);
    assert.equal(cues[0].startMs, 0);
    assert.equal(cues[0].endMs, 0); // 3500−5000 < 0 → dijepit, end = start
    assert.equal(clampedCount, 1);
  });
  it('cue yang hanya start-nya terjepit dihitung sekali, end tetap bergeser', () => {
    const { cues, clampedCount } = shiftCues(
      [{ startMs: 500, endMs: 2000, text: 'A' }, { startMs: 3000, endMs: 4000, text: 'B' }], -1000);
    assert.deepEqual(cues[0], { startMs: 0, endMs: 1000, text: 'A' });
    assert.deepEqual(cues[1], { startMs: 2000, endMs: 3000, text: 'B' });
    assert.equal(clampedCount, 1);
  });
  it('geser positif tidak menjepit apa pun; masukan tidak dimutasi', () => {
    const input = [{ startMs: 500, endMs: 2000, text: 'A' }];
    const { cues, clampedCount } = shiftCues(input, 1500);
    assert.equal(clampedCount, 0);
    assert.equal(cues[0].startMs, 2000);
    assert.equal(input[0].startMs, 500);
  });
});

describe('driftCues — koreksi linear dua jangkar', () => {
  it('fixture dua titik: a1=0 a2=3600000 b1=1000 b2=3602000 → titik tengah 1800000 ↦ 1801500 persis', () => {
    const { cues, clampedCount } = driftCues(
      [{ startMs: 1800000, endMs: 1802000, text: 'tengah' }], 0, 3600000, 1000, 3602000);
    assert.equal(cues[0].startMs, 1801500);
    assert.equal(cues[0].endMs, 1803501); // 1000 + 1802000×3601000/3600000 = 1803500,55… → 1803501
    assert.equal(clampedCount, 0);
  });
  it('jangkar itu sendiri terpetakan persis ke targetnya', () => {
    const { cues } = driftCues(
      [{ startMs: 60000, endMs: 3600000, text: 'x' }], 60000, 3600000, 61500, 3603000);
    assert.equal(cues[0].startMs, 61500);
    assert.equal(cues[0].endMs, 3603000);
  });
  it('hasil negatif dijepit ke 0 dan terhitung sama seperti shift', () => {
    const { cues, clampedCount } = driftCues(
      [{ startMs: 1000, endMs: 2000, text: 'x' }], 10000, 20000, 0, 10000);
    assert.equal(cues[0].startMs, 0);
    assert.equal(cues[0].endMs, 0);
    assert.equal(clampedCount, 1);
  });
  it('a2 == a1 ditolak berpesan (skala tak terdefinisi)', () => {
    assert.throws(() => driftCues([], 5000, 5000, 0, 1000), /jangkar/i);
  });
});

describe('decodeSubtitleBytes — UTF-8 ketat, fallback Windows-1252 berbendera', () => {
  it('byte Windows-1252 (0x93/0x94 kutip lengkung, 0xE9 é) tanpa mojibake, fallbackUsed=true', () => {
    const bytes = new Uint8Array([
      ...new TextEncoder().encode('1\n00:00:01,000 --> 00:00:02,000\n'),
      0x93, ...new TextEncoder().encode('caf'), 0xe9, 0x94, 0x0a,
    ]);
    const r = decodeSubtitleBytes(bytes);
    assert.equal(r.fallbackUsed, true);
    assert.equal(r.encoding, 'windows-1252');
    assert.ok(r.text.includes('“café”'), `hasil: ${JSON.stringify(r.text)}`);
    assert.ok(!r.text.includes('�'));
    const parsed = parseSubtitles(r.text);
    assert.equal(parsed.cues[0].text, '“café”');
  });
  it('UTF-8 valid → fallbackUsed=false, encoding utf-8', () => {
    const r = decodeSubtitleBytes(new TextEncoder().encode('1\n00:00:01,000 --> 00:00:02,000\ncafé “x”\n'));
    assert.equal(r.fallbackUsed, false);
    assert.equal(r.encoding, 'utf-8');
    assert.ok(r.text.includes('café “x”'));
  });
});

describe('cap 5 MB / 10.000 cue (delta 11-13)', () => {
  it('konstanta kebijakan', () => {
    assert.equal(SUBTITLE_MAX_BYTES, 5 * 1024 * 1024);
    assert.equal(SUBTITLE_MAX_CUES, 10000);
  });
  it('di bawah cap ok; tepat di cap ok', () => {
    assert.deepEqual(checkSubtitleCaps(1024, 10), { ok: true });
    assert.deepEqual(checkSubtitleCaps(SUBTITLE_MAX_BYTES, SUBTITLE_MAX_CUES), { ok: true });
  });
  it('di atas 5 MB ditolak beralasan sebelum decode', () => {
    const r = checkSubtitleCaps(SUBTITLE_MAX_BYTES + 1, 0);
    assert.equal(r.ok, false);
    assert.match(r.reason, /5 MB|batas/);
  });
  it('di atas 10.000 cue ditolak beralasan', () => {
    const r = checkSubtitleCaps(1024, SUBTITLE_MAX_CUES + 1);
    assert.equal(r.ok, false);
    assert.match(r.reason, /10\.000|cue/);
  });
});

describe('parseCueTime / formatCueTime', () => {
  it('dua arah eksak ms', () => {
    assert.equal(parseCueTime('00:00:00.500'), 500);
    assert.equal(parseCueTime('01:02:03,750'), 3723750);
    assert.equal(parseCueTime('02:03.500'), 123500);
    assert.equal(formatCueTime(500, '.'), '00:00:00.500');
    assert.equal(formatCueTime(3723750, ','), '01:02:03,750');
    assert.equal(formatCueTime(0, '.'), '00:00:00.000');
  });
  it('teks rusak → null, bukan NaN', () => {
    assert.equal(parseCueTime('halo'), null);
    assert.equal(parseCueTime('00:99:00.000'), null);
    assert.equal(parseCueTime(''), null);
  });
});
