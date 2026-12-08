// Tes Kategori 7 DSG-2: penilaian warna — #99 kontras WCAG & #100 CVD.
// Aturan spek yang dikunci di sini:
// - Putusan WCAG dari rasio MENTAH (Jebakan 2): pasangan yang tampilannya
//   terbulatkan "4,50"/"7,00"/"3,00" tetapi nilai mentahnya di bawah ambang
//   WAJIB berputus GAGAL. Fixture batas dicari terprogram dari culori lalu
//   dibekukan sebagai hex (rasio mentahnya diasertasi ulang di sini).
// - Rasio hanya dari modul wcag culori (Jebakan 1) — fixture dikenal luas
//   (hitam/putih 21, #767676 di putih ≈ 4,54) + kesetaraan vs culori langsung.
// - Simulasi CVD = filter Machado culori langsung (Jebakan 3): severity 0
//   identitas; vektor 0,5 & 1 sama dengan deficiency.js culori.
// - Akromatopsia = pendekatan luminansi (dilabeli): abu-abu murni dengan
//   luminansi yang sama.
// - Jalur piksel gambar (image.ts): matriks yang diekstrak dari filter
//   culori harus setara per piksel dengan simulateCvd/simulateAchromatopsia.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  filterDeficiencyProt,
  filterDeficiencyDeuter,
  filterDeficiencyTrit,
  wcagContrast,
} from 'culori/fn';
import { parseColor, toRgb, formatString, displayColor } from '../src/lib/color-pipeline/color.ts';
import {
  contrastRatio,
  relativeLuminance,
  simulateCvd,
  simulateAchromatopsia,
  simulateVision,
  collapsePairs,
} from '../src/lib/color-pipeline/vision.ts';
import { wcagVerdicts, fixLightness, gradientWorstRatio, WCAG_THRESHOLDS } from '../src/lib/color-pipeline/contrast.ts';
import { applyVisionToPixels, simulatePixelReference, cvdMatrix } from '../src/lib/color-pipeline/image.ts';

const near = (a, b, eps = 0.001) => Math.abs(a - b) <= eps;
const P = (s) => parseColor(s);
const WHITE = P('#ffffff');

describe('#99 rasio kontras — fixture dikenal & kesetaraan culori', () => {
  it('hitam/putih = 21 persis; warna identik = 1', () => {
    assert.equal(contrastRatio(P('#000000'), WHITE), 21);
    assert.equal(contrastRatio(P('#3b82f6'), P('#3b82f6')), 1);
  });
  it('#767676 di putih ≈ 4,54 (fixture terpublikasi luas) dan LULUS AA normal', () => {
    const r = contrastRatio(P('#767676'), WHITE);
    assert.ok(near(r, 4.5422, 0.001), `rasio ${r}`);
    assert.equal(wcagVerdicts(P('#767676'), WHITE).aaNormal, true);
  });
  it('rasio vision.ts identik dengan wcagContrast culori langsung', () => {
    for (const [a, b] of [['#e11d48', '#fef3c7'], ['#0ea5e9', '#1e293b'], ['#84cc16', '#3f3f46']]) {
      assert.ok(near(contrastRatio(P(a), P(b)), wcagContrast(P(a), P(b)), 1e-12), `${a}/${b}`);
    }
  });
  it('luminansi hitam 0, putih 1', () => {
    assert.equal(relativeLuminance(P('#000000')), 0);
    assert.ok(near(relativeLuminance(WHITE), 1, 1e-12));
  });
});

describe('#99 FIXTURE BATAS — putusan dari nilai mentah, bukan tampilan', () => {
  // Pasangan dibekukan dari pencarian terprogram (rasio mentah diasertasi).
  const cases = [
    // [fg, rasio mentah, kelas, lulus?] — tampilan 2 desimal MENIPU di semua baris "gagal".
    ['#77767c', 4.4999, 'aaNormal', false], // tampil "4,50" tapi GAGAL AA normal
    ['#757778', 4.5003, 'aaNormal', true],
    ['#59595a', 6.9968, 'aaaNormal', false], // tampil "7,00" tapi GAGAL AAA
    ['#555a5b', 7.0005, 'aaaNormal', true],
    ['#919695', 2.9998, 'aaLarge', false], // tampil "3,00" tapi GAGAL teks besar
    ['#909697', 3.0020, 'aaLarge', true],
    ['#919695', 2.9998, 'nonText', false], // kelas non-teks ambang sama 3:1
    ['#909697', 3.0020, 'nonText', true],
  ];
  for (const [fg, expected, klass, pass] of cases) {
    it(`${fg} di putih: rasio ≈ ${expected} → ${klass} ${pass ? 'LULUS' : 'GAGAL'}`, () => {
      const v = wcagVerdicts(P(fg), WHITE);
      assert.ok(near(v.ratio, expected, 0.001), `rasio mentah ${v.ratio}`);
      assert.equal(v[klass], pass);
      if (!pass) {
        // Buktikan jebakannya nyata: string tampilan 2 desimal terlihat lulus.
        assert.equal(v.ratio.toFixed(2), Number(WCAG_THRESHOLDS[klass]).toFixed(2));
      }
    });
  }
  it('tepat 4,5:1 (hitam di #757778-terbalik simetris) — rasio simetris', () => {
    assert.ok(near(contrastRatio(WHITE, P('#757778')), contrastRatio(P('#757778'), WHITE), 1e-12));
  });
});

describe('#99 perbaiki-untuk-saya (fixLightness)', () => {
  it('menggeser #777777 di putih tepat melewati 4,5 dengan langkah minimal', () => {
    const fix = fixLightness(P('#777777'), WHITE, 4.5);
    assert.equal(fix.reached, true);
    assert.ok(fix.ratio >= 4.5 && fix.ratio < 4.65, `rasio hasil ${fix.ratio}`);
    assert.ok(fix.toL < fix.fromL, 'abu terang di latar putih harus digelapkan');
  });
  it('sudah lulus → tidak digeser', () => {
    const fix = fixLightness(P('#000000'), WHITE, 4.5);
    assert.equal(fix.reached, true);
    assert.equal(fix.toL, fix.fromL);
    assert.equal(fix.ratio, 21);
  });
  it('tidak tercapai → reached=false secara jujur (putih di atas #777777, target AAA)', () => {
    const fix = fixLightness(WHITE, P('#777777'), 7);
    assert.equal(fix.reached, false);
    assert.ok(fix.ratio < 7);
  });
  it('warna hasil sebagai HEX pun lulus (kuantisasi hex tidak membatalkan batas)', () => {
    // Regresi smoke DSG-2: hasil float tepat di batas 4,5 bisa terkuantisasi
    // hex menjadi 4,499x. fixLightness wajib memajukan lightness sampai
    // warna hex yang benar-benar diterapkan pengguna ikut lulus.
    for (const [fg, bg, target] of [['#77767c', '#ffffff', 4.5], ['#777777', '#ffffff', 4.5], ['#3b82f6', '#ffffff', 4.5], ['#eab308', '#1e293b', 7]]) {
      const fix = fixLightness(P(fg), P(bg), target);
      assert.equal(fix.reached, true, `${fg} target ${target}`);
      const appliedHex = formatString(displayColor(fix.color), 'hex');
      const appliedRatio = contrastRatio(P(appliedHex), P(bg));
      assert.ok(appliedRatio >= target, `${fg}→${appliedHex}: rasio hex ${appliedRatio} < ${target}`);
    }
  });
  it('menggeser LATAR juga bekerja (teks putih, latar digelapkan ke AA)', () => {
    const fix = fixLightness(P('#a3a3a3'), WHITE, 4.5);
    assert.equal(fix.reached, true);
    assert.ok(fix.ratio >= 4.5);
  });
});

describe('#99 latar gradien — nilai terburuk menentukan', () => {
  it('teks putih di gradien hitam→putih: terburuk di ujung putih (rasio 1)', () => {
    const g = gradientWorstRatio(WHITE, P('#000000'), P('#ffffff'));
    assert.ok(near(g.worst, 1, 1e-9));
    assert.equal(g.worstT, 1);
    assert.equal(g.ratios.length, 9);
  });
  it('gradien sempit di zona aman: terburuk = rasio ujung terlemah', () => {
    const g = gradientWorstRatio(WHITE, P('#1e293b'), P('#334155'));
    const endRatio = contrastRatio(WHITE, P('#334155'));
    assert.ok(near(g.worst, endRatio, 1e-9));
  });
});

describe('#100 simulasi CVD — vektor Machado vs culori deficiency.js langsung', () => {
  const filters = { protan: filterDeficiencyProt, deutan: filterDeficiencyDeuter, tritan: filterDeficiencyTrit };
  const samples = ['#e11d48', '#22c55e', '#3b82f6', '#eab308', '#7c3aed', '#f97316'];
  for (const [type, fn] of Object.entries(filters)) {
    for (const sev of [0, 0.5, 1]) {
      it(`${type} severity ${sev} identik dengan filter culori`, () => {
        for (const s of samples) {
          const mine = toRgb(simulateCvd(P(s), type, sev));
          const ref = toRgb(fn(sev)(P(s)));
          for (const ch of ['r', 'g', 'b']) assert.ok(near(mine[ch], ref[ch], 1e-9), `${s} kanal ${ch}`);
        }
      });
    }
    it(`${type} severity 0 = identitas`, () => {
      for (const s of samples) assert.equal(formatString(simulateCvd(P(s), type, 0), 'hex'), formatString(P(s), 'hex'));
    });
  }
});

describe('#100 akromatopsia — pendekatan luminansi berlabel', () => {
  it('hasil selalu abu-abu murni (r=g=b)', () => {
    for (const s of ['#ff0000', '#22c55e', '#3b82f6', '#eab308']) {
      const g = toRgb(simulateAchromatopsia(P(s)));
      assert.ok(near(g.r, g.g, 1e-9) && near(g.g, g.b, 1e-9), s);
    }
  });
  it('luminansi hasil = luminansi asal; merah murni → abu masuk akal (~0,50)', () => {
    const red = simulateAchromatopsia(P('#ff0000'));
    assert.ok(near(relativeLuminance(red), relativeLuminance(P('#ff0000')), 1e-9));
    const g = toRgb(red);
    assert.ok(g.r > 0.45 && g.r < 0.55, `abu merah ${g.r}`);
    // Hijau murni lebih terang dari merah; biru murni jauh lebih gelap.
    assert.ok(toRgb(simulateAchromatopsia(P('#00ff00'))).r > g.r);
    assert.ok(toRgb(simulateAchromatopsia(P('#0000ff'))).r < 0.3);
  });
  it('simulateVision mengarahkan achroma ke pendekatan yang sama', () => {
    assert.equal(formatString(simulateVision(P('#e11d48'), 'achroma'), 'hex'), formatString(simulateAchromatopsia(P('#e11d48')), 'hex'));
  });
});

describe('#100 peringatan pasangan kolaps (heuristik)', () => {
  it('pasangan identik selalu kolaps di semua tipe', () => {
    const pairs = collapsePairs([P('#dc2626'), P('#dc2626')], 'protan', 1);
    assert.equal(pairs.length, 1);
    assert.equal(pairs[0].distance, 0);
  });
  it('pasangan garis-konfusi merah/hijau kolaps di bawah protan severity 1', () => {
    // #f03c28 (merah) vs #3c5a28 (hijau redup): aslinya berjarak ΔEOK 0,32,
    // hasil simulasi protan-1 hanya 0,012 — pasangan garis konfusi nyata
    // (ditemukan terprogram; merah/hijau MURNI tidak kolaps karena lightness
    // simulasinya tetap berjauhan — karena itu fixture-nya pasangan ini).
    const pairs = collapsePairs([P('#f03c28'), P('#3c5a28')], 'protan', 1);
    assert.equal(pairs.length, 1, JSON.stringify(pairs));
    assert.ok(pairs[0].distance < 0.02);
    // Dan pada severity 0 (penglihatan normal) pasangan yang sama aman.
    assert.equal(collapsePairs([P('#f03c28'), P('#3c5a28')], 'protan', 0).length, 0);
  });
  it('biru vs kuning TIDAK kolaps di protan severity 1', () => {
    const pairs = collapsePairs([P('#0000ff'), P('#ffff00')], 'protan', 1);
    assert.equal(pairs.length, 0);
  });
  it('severity 0 tidak pernah menghasilkan kolaps untuk warna berbeda jauh', () => {
    assert.equal(collapsePairs([P('#ff0000'), P('#0000ff')], 'deutan', 0).length, 0);
  });
});

describe('#100 jalur piksel gambar — matriks setara filter culori per piksel', () => {
  const pixels = [
    [225, 29, 72], [34, 197, 94], [59, 130, 246], [234, 179, 8],
    [0, 0, 0], [255, 255, 255], [128, 128, 128], [249, 115, 22],
  ];
  for (const type of ['protan', 'deutan', 'tritan']) {
    for (const sev of [0.5, 1]) {
      it(`${type} severity ${sev}: buffer == referensi per piksel (±1)`, () => {
        const data = new Uint8ClampedArray(pixels.flatMap(([r, g, b]) => [r, g, b, 255]));
        applyVisionToPixels(data, pixels.length, 0, 1, type, sev);
        pixels.forEach(([r, g, b], i) => {
          const ref = simulatePixelReference(r, g, b, type, sev);
          for (let ch = 0; ch < 3; ch++) assert.ok(Math.abs(data[i * 4 + ch] - ref[ch]) <= 1, `piksel ${i} kanal ${ch}: ${data[i * 4 + ch]} vs ${ref[ch]}`);
          assert.equal(data[i * 4 + 3], 255, 'alpha tidak disentuh');
        });
      });
    }
    it(`${type}: matriks severity 0 = identitas`, () => {
      const m = cvdMatrix(type, 0);
      assert.deepEqual(m.map((v) => Math.round(v * 1000) / 1000), [1, 0, 0, 0, 1, 0, 0, 0, 1]);
    });
  }
  it('achroma: buffer == referensi luminansi per piksel (±1)', () => {
    const data = new Uint8ClampedArray(pixels.flatMap(([r, g, b]) => [r, g, b, 255]));
    applyVisionToPixels(data, pixels.length, 0, 1, 'achroma', 1);
    pixels.forEach(([r, g, b], i) => {
      const ref = simulatePixelReference(r, g, b, 'achroma', 1);
      for (let ch = 0; ch < 3; ch++) assert.ok(Math.abs(data[i * 4 + ch] - ref[ch]) <= 1, `piksel ${i} kanal ${ch}`);
      assert.equal(data[i * 4], data[i * 4 + 1]);
      assert.equal(data[i * 4 + 1], data[i * 4 + 2]);
    });
  });
});
