// amortization.ts — inti jadwal amortisasi #137 (FIN-2, konsep §2 #137
// + §7.7 + delta 10-10). SATU mesin iterasi INTEGER RUPIAH melayani
// kedua rezim bunga Indonesia:
//
// - ANUITAS/efektif (standar KPR): bunga baris = roundIDR(saldo × i),
//   cicilan tetap dari rumus anuitas.
// - FLAT: bunga dihitung atas POKOK AWAL selama pinjaman berjalan;
//   total bunga target = roundIDR(P × f × t) dan baris terakhir
//   menyerap residu bunga agar totalnya persis target.
//
// Kedua rezim menutup PERSIS ke 0 secara konstruksi: cicilan terakhir
// = saldo + bunga terakhir, sehingga Σ pokok baris = pokok pinjaman
// selalu. Ini keputusan berbasis bukti F6 konsep: jadwal float murni
// 240 bulan menyisakan saldo −0,000010 — dokumen rupiah tidak boleh
// "hampir nol" (Jebakan 8).
//
// Catatan fixture F5 (dinyatakan, bukan disembunyikan): cicilan anuitas
// integer cocok PERSIS dengan acuan (Rp4.182.200), tetapi total bunga
// jadwal integer adalah Rp503.728.220 sedangkan angka F5
// Rp503.728.083 adalah total dari rumus FLOAT (240 × cicilan float −
// pokok). Selisih Rp137 (0,00003%) adalah akumulasi pembulatan per
// baris — harga yang memang dibayar konstruksi integer agar jadwal
// menutup persis; tes mengunci cicilan secara eksak dan total bunga
// dalam toleransi yang dinyatakan ini.
//
// Tarif flat TIDAK PERNAH disajikan seolah efektif: solver bisection
// di bawah menghitung laju anuitas yang cicilannya sama dengan cicilan
// flat (Jebakan 2) — keluaran nominal tahunan + EAR.

import { roundIDR } from './money.ts';

export type LoanRegime = 'annuity' | 'flat';

/** Titik ganti tarif pada skenario bertahap (fixed → floating). */
export interface RateStep {
  /** Bulan pertama (1-based) yang memakai tarif baru. */
  fromMonth: number;
  /** Tarif tahunan baru, dalam persen. */
  annualRatePct: number;
}

export interface AmortizationParams {
  /** Pokok pinjaman (rupiah; dibulatkan ke integer di pintu masuk). */
  principal: number;
  /** Tarif tahunan dalam persen (anuitas: nominal efektif; flat: tarif flat). */
  annualRatePct: number;
  /** Tenor kontraktual dalam bulan (1..1200). */
  months: number;
  regime: LoanRegime;
  /** Ekstra pokok yang dibayar SETIAP bulan (rupiah, ≥ 0). */
  extraMonthly?: number;
  /** Bulan (1-based) pembayaran ekstra satu kali; 0/absen = tidak ada. */
  extraOneOffMonth?: number;
  /** Besaran ekstra satu kali (rupiah, ≥ 0). */
  extraOneOffAmount?: number;
  /**
   * Skenario tarif bertahap — HANYA rezim anuitas (pada rezim flat
   * tarif bersifat definisional atas seluruh tenor, jadi step
   * diabaikan). Berlabel asumsi skenario pengguna di UI; bukan janji
   * bank mana pun.
   */
  rateStep?: RateStep | null;
}

export interface AmortizationRow {
  /** Bulan ke- (1-based). */
  month: number;
  /** Total dibayar bulan ini (integer rupiah). */
  payment: number;
  /** Porsi bunga baris ini (integer rupiah). */
  interest: number;
  /** Porsi pokok baris ini (integer rupiah). */
  principal: number;
  /** Ekstra yang BENAR-BENAR terpakai bulan ini (sesudah cap saldo). */
  extra: number;
  /** Saldo SETELAH baris ini; baris terakhir selalu 0. */
  balance: number;
}

export interface AmortizationSchedule {
  rows: AmortizationRow[];
  /** Cicilan reguler kontraktual (sebelum ekstra; sesudah step bila ada, nilai awal). */
  regularPayment: number;
  /** Jumlah baris aktual — bisa < tenor kontraktual bila ada ekstra. */
  months: number;
  totalInterest: number;
  totalPaid: number;
  totalExtra: number;
  /** Cicilan baris terakhir (menyerap residu pembulatan). */
  finalPayment: number;
}

const EMPTY: AmortizationSchedule = {
  rows: [], regularPayment: 0, months: 0, totalInterest: 0, totalPaid: 0, totalExtra: 0, finalPayment: 0,
};

/** Cicilan anuitas FLOAT (tanpa pembulatan) — juga dipakai solver. */
export function annuityPaymentFloat(principal: number, annualRatePct: number, months: number): number {
  if (principal <= 0 || months <= 0) return 0;
  const i = annualRatePct / 100 / 12;
  if (i === 0) return principal / months;
  return (principal * i) / (1 - (1 + i) ** -months);
}

function monthlyRate(annualRatePct: number): number {
  return annualRatePct / 100 / 12;
}

/**
 * Bangun jadwal amortisasi integer rupiah. Lihat header modul untuk
 * kontrak kedua rezim. Ekstra mempercepat lunas pada kedua rezim;
 * pada rezim flat modelnya dinyatakan apa adanya: bunga dibebankan
 * per bulan ATAS POKOK AWAL selama pinjaman berjalan, jadi bulan
 * yang hilang karena lunas lebih cepat tidak lagi dibebankan bunga
 * pada model ini (praktik kontrak nyata bisa berbeda — UI menyatakan
 * ini, engine tidak berpura-pura menjadi anuitas).
 */
export function buildAmortizationSchedule(params: AmortizationParams): AmortizationSchedule {
  const principal = Math.max(0, roundIDR(params.principal));
  const months = Math.min(1200, Math.max(0, Math.round(params.months)));
  if (principal <= 0 || months <= 0) return { ...EMPTY };
  const regime = params.regime;
  const ratePct = Math.max(0, params.annualRatePct);
  const extraMonthly = Math.max(0, roundIDR(params.extraMonthly ?? 0));
  const oneOffMonth = Math.round(params.extraOneOffMonth ?? 0);
  const oneOffAmount = Math.max(0, roundIDR(params.extraOneOffAmount ?? 0));
  const step = regime === 'annuity' && params.rateStep
    && params.rateStep.fromMonth >= 2 && params.rateStep.fromMonth <= months
    ? { fromMonth: Math.round(params.rateStep.fromMonth), annualRatePct: Math.max(0, params.rateStep.annualRatePct) }
    : null;

  // Target bunga flat & cicilan reguler per rezim.
  const flatTotalInterest = regime === 'flat'
    ? roundIDR(principal * (ratePct / 100) * (months / 12))
    : 0;
  const flatMonthlyInterest = regime === 'flat' ? roundIDR(principal * monthlyRate(ratePct)) : 0;
  let regularPayment = regime === 'annuity'
    ? roundIDR(annuityPaymentFloat(principal, ratePct, months))
    : roundIDR((principal + flatTotalInterest) / months);
  const initialPayment = regularPayment;
  // Penjaga sudut patologis: cicilan hasil pembulatan tidak boleh
  // ≤ bunga bulan pertama (jadwal tidak akan pernah berkurang).
  if (regime === 'annuity' && ratePct > 0) {
    const firstInterest = roundIDR(principal * monthlyRate(ratePct));
    if (regularPayment <= firstInterest) regularPayment = firstInterest + 1;
  }

  const rows: AmortizationRow[] = [];
  let balance = principal;
  let flatInterestSoFar = 0;
  for (let m = 1; m <= months; m++) {
    const activeRatePct = step && m >= step.fromMonth ? step.annualRatePct : ratePct;
    if (step && m === step.fromMonth) {
      // Tarif berubah: cicilan dihitung ulang dari saldo atas sisa tenor.
      regularPayment = roundIDR(annuityPaymentFloat(balance, step.annualRatePct, months - m + 1));
      const firstInterest = roundIDR(balance * monthlyRate(step.annualRatePct));
      if (step.annualRatePct > 0 && regularPayment <= firstInterest) regularPayment = firstInterest + 1;
    }
    let interest: number;
    if (regime === 'annuity') {
      interest = roundIDR(balance * monthlyRate(activeRatePct));
    } else if (m === months) {
      // Baris kontraktual terakhir menyerap residu agar total bunga
      // flat persis target.
      interest = flatTotalInterest - flatInterestSoFar;
    } else {
      interest = flatMonthlyInterest;
    }
    if (regime === 'flat') flatInterestSoFar += interest;

    const extraWanted = extraMonthly + (m === oneOffMonth ? oneOffAmount : 0);
    const basePrincipal = regularPayment - interest;
    const desiredPrincipal = basePrincipal + extraWanted;
    let principalPart: number;
    let payment: number;
    let extraApplied: number;
    if (desiredPrincipal >= balance || m === months) {
      principalPart = balance;
      payment = balance + interest;
      // Ekstra yang terpakai = porsi pokok di atas porsi terjadwal,
      // dibatasi ekstra yang diminta bulan ini. Residu penyerapan
      // pembulatan pada bulan kontraktual terakhir BUKAN ekstra —
      // tanpa batas extraWanted ini, jadwal tanpa ekstra pun tercatat
      // "ekstra" sebesar residunya (terbukti pada fixture F5: Rp103).
      extraApplied = Math.max(0, Math.min(extraWanted, principalPart - basePrincipal));
      balance = 0;
      rows.push({ month: m, payment, interest, principal: principalPart, extra: extraApplied, balance });
      break;
    }
    principalPart = desiredPrincipal;
    payment = regularPayment + extraWanted;
    extraApplied = extraWanted;
    balance -= principalPart;
    rows.push({ month: m, payment, interest, principal: principalPart, extra: extraApplied, balance });
  }

  let totalInterest = 0;
  let totalPaid = 0;
  let totalExtra = 0;
  for (const r of rows) {
    totalInterest += r.interest;
    totalPaid += r.payment;
    totalExtra += r.extra;
  }
  return {
    rows,
    regularPayment: initialPayment,
    months: rows.length,
    totalInterest,
    totalPaid,
    totalExtra,
    finalPayment: rows.length ? rows[rows.length - 1].payment : 0,
  };
}

export interface FlatEquivalent {
  /** Cicilan flat FLOAT per bulan (pembanding solver). */
  flatPayment: number;
  /** Laju anuitas nominal tahunan (%) yang cicilannya = cicilan flat. */
  nominalAnnualPct: number;
  /** EAR dari laju ekuivalen itu (%). */
  earPct: number;
}

/**
 * Ekuivalen efektif sebuah tarif flat: bisection atas laju bulanan
 * anuitas yang cicilan float-nya sama dengan cicilan flat float.
 * Tarif flat 0 → ekuivalen 0. Mengembalikan null bila pokok/tenor
 * tidak sah.
 */
export function solveFlatEquivalent(
  principal: number,
  flatAnnualRatePct: number,
  months: number,
): FlatEquivalent | null {
  const P = Math.max(0, roundIDR(principal));
  const n = Math.round(months);
  if (P <= 0 || n <= 0) return null;
  const f = Math.max(0, flatAnnualRatePct) / 100;
  const flatPayment = (P + P * f * (n / 12)) / n;
  if (f === 0) return { flatPayment, nominalAnnualPct: 0, earPct: 0 };
  let lo = 0;
  let hi = 1; // laju bulanan; 100%/bulan adalah batas atas yang jauh cukup
  for (let k = 0; k < 200; k++) {
    const mid = (lo + hi) / 2;
    const pay = mid === 0 ? P / n : (P * mid) / (1 - (1 + mid) ** -n);
    if (pay < flatPayment) lo = mid; else hi = mid;
  }
  const i = (lo + hi) / 2;
  return {
    flatPayment,
    nominalAnnualPct: i * 12 * 100,
    earPct: ((1 + i) ** 12 - 1) * 100,
  };
}

export interface YearSubtotal {
  year: number;
  months: number;
  payment: number;
  interest: number;
  principal: number;
  extra: number;
  /** Saldo akhir tahun ini. */
  endBalance: number;
}

/** Ringkasan per tahun (bulan 1–12 = tahun 1, dst.) untuk tabel & grafik. */
export function yearlySubtotals(rows: AmortizationRow[]): YearSubtotal[] {
  const out: YearSubtotal[] = [];
  for (const r of rows) {
    const y = Math.floor((r.month - 1) / 12) + 1;
    let cur = out[out.length - 1];
    if (!cur || cur.year !== y) {
      cur = { year: y, months: 0, payment: 0, interest: 0, principal: 0, extra: 0, endBalance: r.balance };
      out.push(cur);
    }
    cur.months += 1;
    cur.payment += r.payment;
    cur.interest += r.interest;
    cur.principal += r.principal;
    cur.extra += r.extra;
    cur.endBalance = r.balance;
  }
  return out;
}
