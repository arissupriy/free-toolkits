// Tes Kategori 7 DSG-6: tangga warna #107, optimizer SVGO #109, konverter
// format #110. Aturan spek yang dikunci di sini:
// - #107: tepat 11 langkah; langkah jangkar (bawaan 500) = warna dasar
//   PERSIS; L monoton; langkah luar gamut DITANDAI dan HEX-nya hasil
//   pemetaan (bukan kliping); label aproksimasi adalah kewajiban UI/deskripsi
//   (diuji di smoke + audit teks, bukan di sini).
// - #109: preset aman TIDAK mematahkan <use> internal, animasi SMIL, atau
//   <title> (Jebakan 7); viewBox dipertahankan; hemat per plugin konsisten
//   dengan total (jumlah saved == selisih byte total persis).
// - #110: JSX via parser pohon (atribut camelCase, xlink:href -> href,
//   style string -> objek, data-* utuh, nilai berisi '>' tidak merusak
//   parse); Data URI kedua encoding round-trip PERSIS; target PNG
//   > 8192px DITOLAK dengan penjelasan kebijakan tool (delta 07-10);
//   referensi eksternal terdeteksi SEBELUM konversi (Jebakan 8).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseColor, formatString, toOklch } from '../src/lib/color-pipeline/color.ts';
import {
  SHADE_STEPS,
  buildShadeScale,
  sanitizeScaleName,
  scaleToCssVars,
  scaleToTheme,
  scaleToJson,
} from '../src/lib/color-pipeline/scale.ts';
import { PLUGIN_DEFS, DEFAULT_ENABLED } from '../src/lib/svg-pipeline/plugins.ts';
import { optimizeWithBreakdown, byteLen } from '../src/lib/svg-pipeline/optimize.ts';
import {
  parseSvgDocument,
  findExternalRefs,
  svgToJsx,
  svgToDataUri,
  dataUriToSvg,
  intrinsicSize,
  planPngSize,
  PNG_MAX_SIDE,
} from '../src/lib/svg-pipeline/convert.ts';

const BLUE = '#3b82f6';

describe('#107 tangga warna bergaya Tailwind (aproksimasi berlabel)', () => {
  it('tepat 11 langkah dan langkah 500 = warna dasar persis', () => {
    const base = parseColor(BLUE);
    const scale = buildShadeScale(base);
    assert.equal(scale.length, 11);
    assert.deepEqual(scale.map((s) => s.step), [...SHADE_STEPS]);
    assert.equal(scale[5].hex, BLUE);
    assert.equal(formatString(scale[5].color, 'hex'), BLUE);
  });

  it('lightness monoton turun dari 50 ke 950', () => {
    const scale = buildShadeScale(parseColor(BLUE));
    for (let i = 1; i < scale.length; i++) {
      assert.ok(
        toOklch(scale[i].color).l < toOklch(scale[i - 1].color).l,
        `L ${scale[i].step} harus < L ${scale[i - 1].step}`,
      );
    }
  });

  it('jangkar 400/600: langkah terpilih = warna dasar persis', () => {
    const base = parseColor('#e11d48');
    for (const anchor of [400, 600]) {
      const scale = buildShadeScale(base, { anchor });
      const at = scale.find((s) => s.step === anchor);
      assert.equal(at.hex, '#e11d48', `jangkar ${anchor}`);
    }
  });

  it('warna dasar luar gamut: langkah ditandai dan HEX hasil pemetaan', () => {
    // Hijau OKLCH sangat jenuh — di luar sRGB pada langkah-langkah tengah.
    const base = parseColor('oklch(0.72 0.37 145)');
    const scale = buildShadeScale(base);
    const out = scale.filter((s) => !s.inGamut);
    assert.ok(out.length > 0, 'harus ada langkah luar gamut yang ditandai');
    for (const s of scale) {
      assert.match(s.hex, /^#[0-9a-f]{6}$/i, 'HEX tampil selalu warna sRGB sah');
      assert.ok(s.contrastOnWhite >= 1 && s.contrastOnBlack >= 1);
    }
  });

  it('override per langkah mengganti kanal itu saja', () => {
    const base = parseColor(BLUE);
    const scale = buildShadeScale(base, { overrides: { 700: { l: 0.3 } } });
    const s700 = scale.find((s) => s.step === 700);
    assert.ok(Math.abs(toOklch(s700.color).l - 0.3) < 1e-9);
    assert.equal(scale[5].hex, BLUE, 'jangkar tak tersentuh override langkah lain');
  });

  it('serializer ekspor memuat 11 langkah di semua format', () => {
    const scale = buildShadeScale(parseColor(BLUE));
    const vars = scaleToCssVars(scale, 'Brand Biru!', 'hex');
    assert.equal((vars.match(/--brand-biru-\d+:/g) ?? []).length, 11);
    assert.ok(vars.includes('--brand-biru-500: #3b82f6;'));
    const theme = scaleToTheme(scale, 'brand');
    assert.ok(theme.startsWith('@theme {'));
    assert.equal((theme.match(/--color-brand-\d+:/g) ?? []).length, 11);
    const json = JSON.parse(scaleToJson(scale, 'brand'));
    assert.deepEqual(Object.keys(json.brand), ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950']);
    assert.equal(sanitizeScaleName('  Warna Utama!! '), 'warna-utama');
    assert.equal(sanitizeScaleName(''), 'brand');
  });
});

const FIXTURE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 24 24" width="24" height="24">
  <title>Ikon Uji</title>
  <metadata><rdf>data editor</rdf></metadata>
  <!-- komentar yang harus dibuang -->
  <defs>
    <path id="segitiga" d="M 10.0000, 20.5000 L 30.0000 40.0000" fill-rule="evenodd"/>
  </defs>
  <use href="#segitiga" fill="rgb(255, 0, 0)"></use>
  <circle cx="12.0000" cy="12" r="5" fill="#ff0000">
    <animate attributeName="r" values="5;6;5" dur="1s" repeatCount="indefinite"/>
  </circle>
</svg>`;

describe('#109 SVGO subset — preset aman tidak mematahkan referensi internal', () => {
  it('registry: 40 plugin, kelompok benar, bawaan hanya kelompok aman', () => {
    assert.equal(PLUGIN_DEFS.length, 40);
    assert.ok(DEFAULT_ENABLED.length >= 30);
    assert.ok(DEFAULT_ENABLED.every((n) => PLUGIN_DEFS.find((d) => d.name === n)?.group === 'aman'));
    for (const risky of ['removeViewBox', 'cleanupIds', 'removeTitle', 'removeDesc', 'removeDimensions']) {
      const def = PLUGIN_DEFS.find((d) => d.name === risky);
      assert.equal(def.group, 'berisiko');
      assert.equal(def.defaultOn, false);
      assert.ok(def.warning && def.warning.length > 10, `${risky} wajib berperingatan`);
    }
  });

  it('preset aman: lebih kecil, viewBox/title/use/SMIL utuh, ID tidak diganti', () => {
    const r = optimizeWithBreakdown(FIXTURE_SVG, DEFAULT_ENABLED);
    assert.ok(r.outputBytes < r.inputBytes, 'hasil harus lebih kecil');
    assert.ok(r.output.includes('viewBox="0 0 24 24"'), 'viewBox dipertahankan');
    assert.ok(r.output.includes('<title>Ikon Uji</title>'), '<title> dipertahankan');
    assert.ok(r.output.includes('id="segitiga"'), 'ID tidak diminifikasi pada preset aman');
    assert.ok(r.output.includes('href="#segitiga"'), 'referensi <use> internal utuh');
    assert.ok(r.output.includes('<animate'), 'animasi SMIL utuh');
    assert.ok(!r.output.includes('komentar yang harus dibuang'), 'komentar dibuang');
    assert.ok(!r.output.includes('<metadata'), 'metadata dibuang');
  });

  it('hemat per plugin konsisten: jumlah saved == total hemat persis', () => {
    const r = optimizeWithBreakdown(FIXTURE_SVG, DEFAULT_ENABLED);
    const sum = r.perPlugin.reduce((a, p) => a + p.saved, 0);
    assert.equal(sum, r.inputBytes - r.outputBytes);
    assert.equal(r.perPlugin.length, DEFAULT_ENABLED.length);
    // Rantai kumulatif: after plugin k == before plugin k+1.
    for (let i = 1; i < r.perPlugin.length; i++) {
      assert.equal(r.perPlugin[i].before, r.perPlugin[i - 1].after);
    }
  });

  it('saklar berisiko mengubah keluaran sesuai labelnya', () => {
    const noVb = optimizeWithBreakdown(FIXTURE_SVG, [...DEFAULT_ENABLED, 'removeViewBox']);
    assert.ok(!noVb.output.includes('viewBox'), 'removeViewBox membuang viewBox');
    const minIds = optimizeWithBreakdown(FIXTURE_SVG, [...DEFAULT_ENABLED, 'cleanupIds']);
    assert.ok(!minIds.output.includes('id="segitiga"'), 'cleanupIds mengganti ID');
    assert.ok(!minIds.output.includes('href="#segitiga"'), 'cleanupIds mengganti referensi juga');
    // Referensi tetap konsisten: href menunjuk ID baru yang ada.
    const newId = /id="([^"]+)"/.exec(minIds.output)?.[1];
    assert.ok(newId && minIds.output.includes(`href="#${newId}"`), '<use> menunjuk ID baru');
  });

  it('input bukan SVG / rusak → error jujur', () => {
    assert.throws(() => optimizeWithBreakdown('<div>hai</div>', DEFAULT_ENABLED), /bukan SVG/);
    assert.throws(() => optimizeWithBreakdown('<svg><path></svg>', DEFAULT_ENABLED));
    assert.throws(() => optimizeWithBreakdown(FIXTURE_SVG, ['pluginNgawur']), /tidak dikenal/);
  });

  it('byteLen menghitung byte UTF-8, bukan panjang string', () => {
    assert.equal(byteLen('é'), 2);
    assert.equal(byteLen('<svg/>'), 6);
  });
});

const FIXTURE_JSX = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 24 24" class="ikon" stroke-width="2" style="display:block">
  <!-- ikon panah -->
  <path d="M4 12h16" fill-rule="evenodd" clip-rule="evenodd" data-testid="panah"/>
  <use xlink:href="#segitiga" style="fill:#ffffff;stroke-width:1.5;opacity:0.5"/>
  <text x="1" y="2">Halo</text>
</svg>`;

describe('#110 konversi JSX via parser pohon', () => {
  it('atribut berhifen menjadi camelCase; class -> className; xlink:href -> href', () => {
    const { jsx, changes } = svgToJsx(parseSvgDocument(FIXTURE_JSX));
    assert.ok(jsx.includes('strokeWidth="2"'), jsx);
    assert.ok(jsx.includes('fillRule="evenodd"'));
    assert.ok(jsx.includes('clipRule="evenodd"'));
    assert.ok(jsx.includes('className="ikon"'));
    assert.ok(jsx.includes('href="#segitiga"'));
    assert.ok(!jsx.includes('xlink'), 'xlink hilang seluruhnya');
    assert.ok(jsx.includes('data-testid="panah"'), 'data-* dipertahankan apa adanya');
    assert.ok(changes.some((c) => c.from === 'stroke-width' && c.to === 'strokeWidth'));
    assert.ok(changes.some((c) => c.from === 'xmlns:xlink'));
  });

  it('style string menjadi objek JSX dengan nilai numerik sebagai angka', () => {
    const { jsx } = svgToJsx(parseSvgDocument(FIXTURE_JSX));
    assert.ok(jsx.includes('style={{ display: "block" }}'), jsx);
    assert.ok(jsx.includes('style={{ fill: "#ffffff", strokeWidth: 1.5, opacity: 0.5 }}'), jsx);
  });

  it('komentar XML menjadi komentar JSX; teks utuh', () => {
    const { jsx } = svgToJsx(parseSvgDocument(FIXTURE_JSX));
    assert.ok(jsx.includes('{/* ikon panah */}'));
    assert.ok(jsx.includes('>Halo</text>'));
  });

  it('nilai atribut berisi > dan = tidak merusak parse (kasus regex buta)', () => {
    const doc = parseSvgDocument('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><path d="M0 0" data-note="a > b = c"/></svg>');
    const { jsx } = svgToJsx(doc);
    assert.ok(jsx.includes('data-note="a > b = c"'), jsx);
  });

  it('dokumen bukan SVG ditolak', () => {
    assert.throws(() => parseSvgDocument('<html><body/></html>'), /bukan SVG/);
    assert.throws(() => parseSvgDocument('<svg><g></svg>'), /tidak cocok/);
  });
});

describe('#110 Data URI round-trip persis', () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><text>é &amp; "kutip" #hash</text></svg>';
  it('utf8: decode kembali == asal', () => {
    const uri = svgToDataUri(svg, 'utf8');
    assert.ok(uri.startsWith('data:image/svg+xml;charset=utf-8,'));
    assert.equal(dataUriToSvg(uri), svg);
  });
  it('base64: decode kembali == asal (termasuk unicode)', () => {
    const uri = svgToDataUri(svg, 'base64');
    assert.ok(uri.startsWith('data:image/svg+xml;base64,'));
    assert.equal(dataUriToSvg(uri), svg);
  });
});

describe('#110 deteksi referensi eksternal sebelum konversi (Jebakan 8)', () => {
  it('image/use eksternal + script terdeteksi; SVG mandiri bersih', () => {
    const dirty = parseSvgDocument(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">
      <image href="https://example.com/foto.png" width="10" height="10"/>
      <use href="sprite.svg#ikon"/>
      <script>alert(1)</script>
    </svg>`);
    const kinds = findExternalRefs(dirty).map((r) => r.kind);
    assert.ok(kinds.includes('image-external'));
    assert.ok(kinds.includes('use-external'));
    assert.ok(kinds.includes('script'));
    const clean = parseSvgDocument('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M0 0h10v10z"/></svg>');
    assert.deepEqual(findExternalRefs(clean), []);
  });
});

describe('#110 perencanaan PNG & kebijakan 8192px', () => {
  const doc = parseSvgDocument('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M0 0h24v24z"/></svg>');
  it('skala dan lebar target dihitung dari ukuran intrinsik', () => {
    const intr = intrinsicSize(doc);
    assert.deepEqual(planPngSize(intr, { mode: 'scale', scale: 8 }), {
      ok: true, width: 192, height: 192, baseWidth: 24, baseHeight: 24,
    });
    const byW = planPngSize(intr, { mode: 'width', width: 512 });
    assert.ok(byW.ok && byW.width === 512 && byW.height === 512);
  });
  it('target melewati 8192px DITOLAK dengan penjelasan kebijakan tool', () => {
    const intr = intrinsicSize(doc);
    const plan = planPngSize(intr, { mode: 'scale', scale: 400 }); // 9600px
    assert.equal(plan.ok, false);
    assert.match(plan.error, /KEBIJAKAN TOOL/);
    assert.ok(plan.error.includes(String(PNG_MAX_SIDE)));
  });
  it('SVG tanpa ukuran & tanpa viewBox: error jujur; mode eksplisit bisa', () => {
    const bare = parseSvgDocument('<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0h1v1z"/></svg>');
    const intr = intrinsicSize(bare);
    assert.equal(planPngSize(intr, { mode: 'scale', scale: 2 }).ok, false);
    const exp = planPngSize(intr, { mode: 'explicit', width: 100, height: 50 });
    assert.ok(exp.ok && exp.width === 100 && exp.height === 50);
  });
  it('hanya viewBox: ukuran dasar dari viewBox', () => {
    const vbOnly = parseSvgDocument('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><path d="M0 0h200v100z"/></svg>');
    const plan = planPngSize(intrinsicSize(vbOnly), { mode: 'width', width: 400 });
    assert.ok(plan.ok && plan.width === 400 && plan.height === 200);
  });
});
