// Tes FIN-4: terbilang tulisan tangan + inti invoice #135
// (finance-pipeline/terbilang.ts + invoice.ts).
//
// Fixture terbilang dihitung dari kaidah baku Bahasa Indonesia:
// irregulars 10 "sepuluh", 11 "sebelas", 100 "seratus", 1.000
// "SERIBU" (bukan "satu ribu" — kegagalan paket npm terbilang yang
// di-BAN, F3 konsep), gaya formal "satu juta/miliar/triliun".
//
// Fixture totals dihitung tangan:
// - PPN: DPP Rp1.000.000 → 11% = Rp110.000; 12% = Rp120.000; 0% = 0.
// - Multi-item: A 2 × 150.000 disc 10% = 270.000; B 1 × 80.500 =
//   80.500; subtotal 350.500; diskon global 10% = 35.050; DPP
//   315.450; PPN 11% = roundIDR(34.699,5) = 34.700; total 350.150.
// - Pembulatan PER BARIS dikunci: 2 baris @ Rp1.001 disc 50% →
//   per baris roundIDR(500,5) = 501 → subtotal 1.002 (pembulatan
//   global atas 1.001 akan memberi 1.001 — beda, dan yang benar
//   untuk dokumen rupiah adalah per baris).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  NOT_TAX_INVOICE_STATEMENT, TAX_PRESETS, applyNumberPattern,
  buildInvoiceBodyHtml, buildInvoiceDocument, computeInvoiceTotals,
  loadInvoiceTemplate, saveInvoiceTemplate, clearInvoiceTemplate,
  INVOICE_TEMPLATE_KEY, formatIDR, terbilang,
} from '../src/lib/finance-pipeline/index.ts';

describe('terbilang — irregulars terkunci', () => {
  const cases = [
    [0, 'nol'],
    [7, 'tujuh'],
    [10, 'sepuluh'],
    [11, 'sebelas'],
    [12, 'dua belas'],
    [19, 'sembilan belas'],
    [20, 'dua puluh'],
    [100, 'seratus'],
    [115, 'seratus lima belas'],
    [200, 'dua ratus'],
    [1000, 'seribu'],
    [1100, 'seribu seratus'],
    [1111, 'seribu seratus sebelas'],
    [2000, 'dua ribu'],
    [12345, 'dua belas ribu tiga ratus empat puluh lima'],
    [100000, 'seratus ribu'],
    [1000000, 'satu juta'],
    [1000000000, 'satu miliar'],
    [1000000000000, 'satu triliun'],
    [503728220, 'lima ratus tiga juta tujuh ratus dua puluh delapan ribu dua ratus dua puluh'],
    [-1500, 'minus seribu lima ratus'],
  ];
  for (const [n, expected] of cases) {
    it(`${n} → "${expected}"`, () => {
      assert.equal(terbilang(n), expected);
    });
  }
  it('regresi kegagalan npm terbilang: 1000 BUKAN "satu ribu"', () => {
    assert.notEqual(terbilang(1000), 'satu ribu');
    assert.equal(terbilang(1000), 'seribu');
  });
  it('di luar rentang (>= 10^15) ditolak berpesan, bukan ditebak', () => {
    assert.throws(() => terbilang(1e15), RangeError);
    assert.throws(() => terbilang(1e15), /di luar rentang/);
    assert.throws(() => terbilang(-1e15), RangeError);
  });
  it('bukan bulat / bukan finite ditolak berpesan', () => {
    assert.throws(() => terbilang(100.5), RangeError);
    assert.throws(() => terbilang(Number.NaN), RangeError);
    assert.throws(() => terbilang(Number.POSITIVE_INFINITY), RangeError);
  });
  it('nilai terbesar dalam rentang tetap terucap', () => {
    const s = terbilang(999_999_999_999_999);
    assert.ok(s.startsWith('sembilan ratus sembilan puluh sembilan triliun'));
  });
});

const baseModel = (overrides = {}) => ({
  mode: 'invoice',
  seller: { name: 'CV Berkah Digital', address: 'Jl. Merdeka No. 10, Bandung' },
  buyer: { name: 'PT Pelanggan Sejahtera' },
  number: 'INV/2026/12/001',
  issueDate: '2026-12-09',
  dueDate: '2026-12-23',
  items: [{ description: 'Jasa', qty: 1, unit: 'paket', unitPrice: 1000000 }],
  taxRatePct: 11,
  taxLabel: TAX_PRESETS[0].label,
  status: 'unpaid',
  ...overrides,
});

describe('computeInvoiceTotals — PPN dari model (delta 10-09)', () => {
  it('preset non-mewah 11%: DPP 1.000.000 → PPN Rp110.000, total Rp1.110.000', () => {
    const t = computeInvoiceTotals(baseModel());
    assert.equal(t.dpp, 1000000);
    assert.equal(t.tax, 110000);
    assert.equal(t.total, 1110000);
    assert.equal(t.terbilangTotal, 'satu juta seratus sepuluh ribu');
  });
  it('preset mewah 12% → PPN Rp120.000', () => {
    const t = computeInvoiceTotals(baseModel({ taxRatePct: 12, taxLabel: TAX_PRESETS[1].label }));
    assert.equal(t.tax, 120000);
    assert.equal(t.total, 1120000);
  });
  it('preset 0% non-PKP → PPN 0', () => {
    const t = computeInvoiceTotals(baseModel({ taxRatePct: 0, taxLabel: TAX_PRESETS[2].label }));
    assert.equal(t.tax, 0);
    assert.equal(t.total, 1000000);
  });
  it('multi-item + diskon per item + diskon global (fixture tangan)', () => {
    const t = computeInvoiceTotals(baseModel({
      items: [
        { description: 'A', qty: 2, unit: 'pcs', unitPrice: 150000, discountPct: 10 },
        { description: 'B', qty: 1, unit: 'pcs', unitPrice: 80500 },
      ],
      globalDiscountPct: 10,
    }));
    assert.equal(t.lines[0].lineTotal, 270000);
    assert.equal(t.lines[1].lineTotal, 80500);
    assert.equal(t.subtotal, 350500);
    assert.equal(t.globalDiscount, 35050);
    assert.equal(t.dpp, 315450);
    assert.equal(t.tax, 34700);
    assert.equal(t.total, 350150);
  });
  it('pembulatan PER BARIS dikunci (bukan global)', () => {
    const t = computeInvoiceTotals(baseModel({
      items: [
        { description: 'X', qty: 1, unit: '', unitPrice: 1001, discountPct: 50 },
        { description: 'Y', qty: 1, unit: '', unitPrice: 1001, discountPct: 50 },
      ],
      taxRatePct: 0,
    }));
    assert.equal(t.lines[0].lineTotal, 501);
    assert.equal(t.subtotal, 1002);
  });
  it('diskon global nominal mengalahkan persen dan terpotong di subtotal', () => {
    const t = computeInvoiceTotals(baseModel({
      globalDiscountPct: 10, globalDiscountAmount: 99999999, taxRatePct: 0,
    }));
    assert.equal(t.globalDiscount, 1000000);
    assert.equal(t.dpp, 0);
    assert.equal(t.total, 0);
  });
});

describe('buildInvoiceDocument — dokumen cetak', () => {
  it('memuat pernyataan bukan-faktur-pajak + label preset terpilih', () => {
    const doc = buildInvoiceDocument(baseModel());
    assert.ok(doc.includes(NOT_TAX_INVOICE_STATEMENT));
    assert.ok(doc.includes('bukan faktur pajak'));
    assert.ok(doc.includes(TAX_PRESETS[0].label));
    assert.ok(doc.includes('@page { size: A4;'));
    assert.ok(doc.includes('print-color-adjust: exact'));
  });
  it('string pengguna berbahaya TER-ESCAPE (tidak ada <script> hidup)', () => {
    const doc = buildInvoiceDocument(baseModel({
      items: [{ description: '<script>alert(1)</script>', qty: 1, unit: '', unitPrice: 1000 }],
      seller: { name: '<img src=x onerror=alert(2)>' },
    }));
    assert.ok(doc.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
    assert.ok(!doc.includes('<script>alert(1)</script>'));
    assert.ok(!doc.includes('<img src=x onerror=alert(2)>'));
  });
  it('konsistensi pratinjau ≡ cetak: dokumen memuat total & terbilang dari computeInvoiceTotals', () => {
    const model = baseModel();
    const t = computeInvoiceTotals(model);
    const doc = buildInvoiceDocument(model);
    const body = buildInvoiceBodyHtml(model);
    // formatIDR memakai NBSP sesudah "Rp" (Intl id-ID) — bandingkan
    // lewat formatter yang sama, bukan string spasi biasa.
    assert.ok(doc.includes(formatIDR(1110000)));
    assert.ok(doc.includes('Satu juta seratus sepuluh ribu rupiah'));
    assert.equal(t.total, 1110000);
    assert.ok(body.includes(formatIDR(1110000)));
  });
  it('cabang kwitansi: stempel LUNAS + frasa kwitansi dari model yang sama', () => {
    const doc = buildInvoiceDocument(baseModel({
      mode: 'receipt', status: 'paid',
      paymentDate: '2026-12-09', paymentMethod: 'Transfer bank',
    }));
    assert.ok(doc.includes('KWITANSI'));
    assert.ok(doc.includes('LUNAS · PAID'));
    assert.ok(doc.includes('Diterima dari'));
    assert.ok(doc.includes('Untuk pembayaran'));
    assert.ok(doc.includes('Transfer bank'));
  });
  it('status BELUM LUNAS tampil sebagai stempel peringatan', () => {
    const doc = buildInvoiceDocument(baseModel({ status: 'unpaid' }));
    assert.ok(doc.includes('BELUM LUNAS'));
  });
});

describe('template opt-in — tanpa opt-in TIDAK menulis (tes logika)', () => {
  const makeStorage = () => {
    const map = new Map();
    const calls = { set: 0, remove: 0 };
    return {
      calls,
      getItem: (k) => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => { calls.set++; map.set(k, String(v)); },
      removeItem: (k) => { calls.remove++; map.delete(k); },
    };
  };
  it('load tidak menulis apa pun; save hanya menulis field template', () => {
    const st = makeStorage();
    assert.equal(loadInvoiceTemplate(st), null);
    assert.equal(st.calls.set, 0);
    const ok = saveInvoiceTemplate(st, {
      sellerName: 'CV Berkah Digital', sellerAddress: 'Bandung', sellerNpwp: '',
      sellerContact: '', taxRatePct: 11, taxLabel: TAX_PRESETS[0].label,
      numberPattern: 'INV/{YYYY}/{MM}/{NO}',
    });
    assert.equal(ok, true);
    assert.equal(st.calls.set, 1);
    const raw = JSON.parse(st.getItem(INVOICE_TEMPLATE_KEY));
    assert.deepEqual(
      Object.keys(raw).sort(),
      ['numberPattern', 'sellerAddress', 'sellerContact', 'sellerName', 'sellerNpwp', 'taxLabel', 'taxRatePct'],
      'template TIDAK boleh memuat item/pembeli',
    );
    const loaded = loadInvoiceTemplate(st);
    assert.equal(loaded.sellerName, 'CV Berkah Digital');
    clearInvoiceTemplate(st);
    assert.equal(loadInvoiceTemplate(st), null);
  });
});

describe('pola nomor + disiplin paket', () => {
  it('applyNumberPattern mengganti token tanpa klaim standar', () => {
    assert.equal(applyNumberPattern('INV/{YYYY}/{MM}/{NO}', '2026-12-09', '007'), 'INV/2026/12/007');
    assert.equal(applyNumberPattern('KW-{DD}{MM}{YYYY}-{NO}', '2026-01-05', '3'), 'KW-05012026-3');
  });
  it('paket npm terbilang TIDAK terpasang (BAN Jebakan 4)', () => {
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
    const all = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
    assert.ok(!('terbilang' in all));
  });
});
