// freelance.ts — kerangka tarif #139 (FIN-3, konsep §2 #139, delta
// 10-11). Nilai tool ini adalah METODOLOGI dua arah yang transparan:
// tarif diturunkan dari target & waktu pengguna sendiri, lalu tarif
// pasar dapat dicek balik menjadi pendapatan tersirat (reality check).
//
// URUTAN RUMUS (mengikat — ditulis persis sama di riset §6, konsep
// §2 #139, dan rencana FIN-3):
//
//   tarif/jam = (target + biaya operasional + cadangan pajak
//                + cadangan non-billable) / jam billable tahunan
//
//   basis            = target tahunan + biaya operasional tahunan
//   cadangan pajak   = basis × cadanganPajak% / 100
//   pendapatan perlu = basis + cadangan pajak + cadangan non-billable
//   jam billable     = hari kerja/tahun × jam/hari × utilisasi%
//   tarif/jam        = pendapatan perlu / jam billable
//
// Cadangan pajak adalah PERSEN DARI BASIS (target + biaya) yang
// ditambahkan di atasnya — BUKAN gross-up (tidak ada pembagi
// (1 − tarif) di satu pun dokumen konsep/rencana/riset; ketiganya
// menulis pembilang yang sama sebagai JUMLAH empat komponen).
// Jumlah rupiah hasil persen itu selalu ditampilkan UI agar pengguna
// melihat persis berapa yang dihasilkan persen isiannya.
//
// DISIPLIN PAJAK (§7.2 konsep, delta 10-11): file ini mengandung NOL
// konstanta tarif pajak — tidak ada persen rezim, tidak ada tabel
// NPPN, tidak ada angka yang diklaim berlaku bagi pengguna. Cadangan
// pajak adalah input % pengguna murni. Ditegakkan grep di tes.

export interface FreelanceRateInputs {
  /** Target pendapatan (take-home) yang diinginkan per tahun, Rp. */
  targetAnnual: number;
  /** Biaya operasional/biaya bisnis per tahun, Rp. */
  overheadAnnual: number;
  /**
   * Cadangan pajak dalam % DARI (target + biaya) — diisi pengguna.
   * BUKAN tarif pajak resmi apa pun; hanya porsi yang disisihkan
   * pengguna dari pendapatannya sendiri.
   */
  taxReservePct: number;
  /** Cadangan non-billable/lainnya per tahun, Rp (input pengguna). */
  nonBillableReserveAnnual: number;
  /** Hari kerja per tahun (input pengguna). */
  workingDaysPerYear: number;
  /** Jam kerja per hari (input pengguna). */
  hoursPerDay: number;
  /** Utilisasi: porsi jam kerja yang benar-benar terbillable, %. */
  utilizationPct: number;
}

export interface FreelanceRateBreakdown {
  /** target + biaya operasional. */
  base: number;
  /** Rupiah cadangan pajak = basis × taxReservePct/100. */
  taxReserveAmount: number;
  /** Pendapatan tahunan yang harus dicapai = basis + kedua cadangan. */
  requiredRevenue: number;
  /** Jam billable tahunan = hari × jam/hari × utilisasi. */
  billableHours: number;
  /** Tarif per jam. null bila jam billable ≤ 0 (tidak terdefinisi). */
  hourlyRate: number | null;
  /** Tarif per hari billable = tarif/jam × jam/hari. null mengikuti tarif. */
  dayRate: number | null;
  /** Pendapatan perlu per bulan = requiredRevenue / 12. */
  monthlyRevenue: number;
}

/** Jam billable tahunan dari parameter waktu. */
export function billableHours(daysPerYear: number, hoursPerDay: number, utilizationPct: number): number {
  return daysPerYear * hoursPerDay * (utilizationPct / 100);
}

/**
 * Kerangka tarif arah maju: target → tarif. Jam billable ≤ 0 (mis.
 * utilisasi 0) menghasilkan tarif null — tool menampilkan keadaan
 * galat yang jujur, bukan Infinity berpakaian tarif.
 */
export function computeFreelanceRate(inp: FreelanceRateInputs): FreelanceRateBreakdown {
  const base = inp.targetAnnual + inp.overheadAnnual;
  const taxReserveAmount = base * (inp.taxReservePct / 100);
  const requiredRevenue = base + taxReserveAmount + inp.nonBillableReserveAnnual;
  const hours = billableHours(inp.workingDaysPerYear, inp.hoursPerDay, inp.utilizationPct);
  const hourlyRate = hours > 0 ? requiredRevenue / hours : null;
  return {
    base,
    taxReserveAmount,
    requiredRevenue,
    billableHours: hours,
    hourlyRate,
    dayRate: hourlyRate === null ? null : hourlyRate * inp.hoursPerDay,
    monthlyRevenue: requiredRevenue / 12,
  };
}

export interface ImpliedIncomeInputs {
  /** Tarif pasar per jam yang sedang dicek, Rp/jam. */
  marketRate: number;
  overheadAnnual: number;
  taxReservePct: number;
  nonBillableReserveAnnual: number;
  workingDaysPerYear: number;
  hoursPerDay: number;
  utilizationPct: number;
}

export interface ImpliedIncomeBreakdown {
  billableHours: number;
  /** Pendapatan tahunan tersirat = tarif pasar × jam billable. */
  impliedRevenue: number;
  /** Cadangan pajak tersirat pada pendapatan itu (basis yang sama). */
  taxReserveAmount: number;
  /**
   * Take-home tahunan tersirat: invers PERSIS kerangka maju —
   * pendapatan = (target + biaya)(1 + pajak%) + cadangan non-billable
   * dibalik menjadi target = (pendapatan − cadangan) / (1 + pajak%)
   * − biaya. null bila jam billable ≤ 0.
   */
  impliedTargetAnnual: number | null;
  /** Take-home tersirat per bulan. null mengikuti impliedTargetAnnual. */
  impliedTargetMonthly: number | null;
}

/** Mode balik: tarif pasar → pendapatan & take-home tersirat. */
export function impliedIncome(inp: ImpliedIncomeInputs): ImpliedIncomeBreakdown {
  const hours = billableHours(inp.workingDaysPerYear, inp.hoursPerDay, inp.utilizationPct);
  const impliedRevenue = inp.marketRate * hours;
  if (hours <= 0) {
    return {
      billableHours: hours,
      impliedRevenue,
      taxReserveAmount: 0,
      impliedTargetAnnual: null,
      impliedTargetMonthly: null,
    };
  }
  const base = (impliedRevenue - inp.nonBillableReserveAnnual) / (1 + inp.taxReservePct / 100);
  const impliedTargetAnnual = base - inp.overheadAnnual;
  return {
    billableHours: hours,
    impliedRevenue,
    taxReserveAmount: base * (inp.taxReservePct / 100),
    impliedTargetAnnual,
    impliedTargetMonthly: impliedTargetAnnual / 12,
  };
}

/**
 * Tarif pada beberapa tingkat utilisasi (strip sensitivitas UI):
 * semua parameter lain tetap, hanya utilisasi yang diganti.
 */
export function utilizationSensitivity(
  inp: FreelanceRateInputs,
  utilizationPcts: number[],
): { utilizationPct: number; hourlyRate: number | null }[] {
  return utilizationPcts.map((u) => ({
    utilizationPct: u,
    hourlyRate: computeFreelanceRate({ ...inp, utilizationPct: u }).hourlyRate,
  }));
}

export interface ProjectPhase {
  name: string;
  hours: number;
}

export interface ProjectPrice {
  totalHours: number;
  /** Biaya tenaga = tarif × total jam fase. */
  laborCost: number;
  /** Rupiah buffer = laborCost × buffer%. */
  bufferAmount: number;
  fixedCosts: number;
  /** Harga proyek = labor + buffer + biaya tetap. */
  total: number;
}

/**
 * Harga proyek (konsep §2 #139): tarif × Σ jam fase × (1 + buffer %),
 * ditambah biaya tetap proyek bila ada (input pengguna, dinyatakan
 * terpisah agar tidak menyamar sebagai tarif).
 */
export function priceProject(
  hourlyRate: number,
  phases: ProjectPhase[],
  bufferPct: number,
  fixedCosts = 0,
): ProjectPrice {
  const totalHours = phases.reduce((a, p) => a + p.hours, 0);
  const laborCost = hourlyRate * totalHours;
  const bufferAmount = laborCost * (bufferPct / 100);
  return {
    totalHours,
    laborCost,
    bufferAmount,
    fixedCosts,
    total: laborCost + bufferAmount + fixedCosts,
  };
}

/**
 * Cek balik anggaran: tarif per jam tersirat dari anggaran proyek
 * pada estimasi jam yang sama. null bila total jam ≤ 0.
 */
export function impliedRateForBudget(budget: number, totalHours: number): number | null {
  return totalHours > 0 ? budget / totalHours : null;
}
