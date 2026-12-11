/**
 * Browser mirror of App\Domain\Gpf\GpfChain – used for LIVE recalculation while a user types.
 * Integer paise throughout. The server recomputes on save and is authoritative; both engines are
 * tested against shared/gpf-vectors.json so they cannot drift apart.
 *
 *   closing(FY) = opening(FY) + credits − debits + interest
 *   opening(FY+1) = closing(FY)       ← so fixing ANY year updates every later year instantly
 */
import { fyLabel, fyMonths, monthPosition } from './fiscalYear';

export interface LedgerPaise { sub: number; refund: number; other: number; withdrawal: number }
export type LedgerMap = Record<string, LedgerPaise>; // key "YYYY-M"

export interface ChainInput {
  seedFy: number;
  seedOpeningPaise: number;
  ledger: LedgerMap;
  /** fyStart → rate in hundredths of a percent (7.10 % = 710). This is the rate from 1 April. */
  rates: Record<number, number>;
  /**
   * Mid-year rate changes: fyStart → { calendar month → new rate (hundredths) } taking effect from
   * the 1st of that month (e.g. 2011: { 12: 860 } = 8.60 % from December 2011). Optional.
   */
  rateChanges?: Record<number, Record<number, number>>;
  finalFy: number;
  finalMonth: number;
}

export interface ChainRow {
  year: number; month: number; name: string;
  sub: number; refund: number; other: number; withdrawal: number; // paise
  runningPaise: number; earnsInterest: boolean; hasEntry: boolean;
  rateHundredths: number; // rate in force for this month
}

export interface ChainYear {
  fyStart: number; label: string; openingPaise: number; rows: ChainRow[];
  creditsPaise: number; debitsPaise: number; progressiveTotalPaise: number;
  rateHundredths: number; // rate from 1 April (the first segment)
  rateSegments: { fromMonth: number; rateHundredths: number }[]; // 1 entry normally, 2+ in a split year
  interestUptoMonth: number; interest: number; closingPaise: number; isFinal: boolean;
  warnings: string[];
}

export interface ChainResult { years: ChainYear[]; complete: boolean; closingPaise: number; errors: string[] }

export const toPaise = (rupees: number | string | null | undefined): number => {
  const n = typeof rupees === 'string' ? parseFloat(rupees) : rupees ?? 0;
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
};
export const toRupees = (paise: number): number => Math.round(paise) / 100;

/**
 * Interest from a WEIGHTED total: Σ over earning months of (balance in paise × that month's rate in
 * hundredths of a percent). ONE rounding, half up, whole rupees:  weighted / 12 000 000.
 * (A single-rate year is the special case weighted = Σpaise × rateH.)
 */
export function interestRupeesWeighted(weighted: number): number {
  if (weighted <= 0) return 0;
  const den = 12_000_000;
  return Math.floor((weighted * 2 + den) / (den * 2));
}

/** round half up, whole rupees:  Σpaise × rateH / 12 000 000  (single rate for the whole year) */
export function interestRupees(progressivePaise: number, rateHundredths: number): number {
  if (progressivePaise <= 0 || rateHundredths <= 0) return 0;
  return interestRupeesWeighted(progressivePaise * rateHundredths);
}

/** The segments (from 1 April) that apply in a financial year, ordered by month position. */
export function rateSegmentsFor(base: number, changes: Record<number, number> | undefined): { fromMonth: number; rateHundredths: number }[] {
  const segs = [{ fromMonth: 4, rateHundredths: base }];
  const extra = Object.entries(changes ?? {})
    .map(([m, r]) => ({ fromMonth: Number(m), rateHundredths: r }))
    .filter((c) => c.fromMonth !== 4)                       // a change "from April" is just the base rate
    .sort((a, b) => monthPosition(a.fromMonth) - monthPosition(b.fromMonth));
  return segs.concat(extra);
}

export function computeChain(inp: ChainInput): ChainResult {
  if (inp.finalFy < inp.seedFy) throw new Error('Final financial year is before the first financial year.');

  const years: ChainYear[] = [];
  const errors: string[] = [];
  let opening = inp.seedOpeningPaise;
  let complete = true;

  for (let fy = inp.seedFy; fy <= inp.finalFy; fy++) {
    const isFinal = fy === inp.finalFy;
    const uptoMonth = isFinal ? inp.finalMonth : 3;
    const rate = inp.rates[fy];
    if (rate === undefined) {
      errors.push(`No interest rate configured for FY ${fyLabel(fy)}. Add it under Masters → Interest rates; the calculation stops here.`);
      complete = false;
      break;
    }

    const uptoPos = monthPosition(uptoMonth);
    const segments = rateSegmentsFor(rate, inp.rateChanges?.[fy]);
    const rateForPos = (pos: number): number => {
      let r = segments[0].rateHundredths;
      for (const s of segments) if (monthPosition(s.fromMonth) <= pos) r = s.rateHundredths;
      return r;
    };
    let running = opening, credits = 0, debits = 0, progressive = 0, weighted = 0;
    const warnings: string[] = [];
    const rows: ChainRow[] = fyMonths(fy).map((m, i) => {
      const l = inp.ledger[`${m.year}-${m.month}`];
      const r = l ?? { sub: 0, refund: 0, other: 0, withdrawal: 0 };
      running += r.sub + r.refund + r.other - r.withdrawal;
      credits += r.sub + r.refund + r.other;
      debits += r.withdrawal;
      const counts = i <= uptoPos;
      const monthRate = rateForPos(i);
      if (counts) { progressive += running; weighted += running * monthRate; }
      if (running < 0) warnings.push(`Balance goes negative in ${m.name} ${m.year}.`);
      return { ...m, ...r, runningPaise: running, earnsInterest: counts, hasEntry: l !== undefined, rateHundredths: monthRate };
    });

    const interest = interestRupeesWeighted(weighted); // one rounding, on the total
    const closing = opening + credits - debits + interest * 100;
    years.push({
      fyStart: fy, label: fyLabel(fy), openingPaise: opening, rows, creditsPaise: credits, debitsPaise: debits,
      progressiveTotalPaise: progressive, rateHundredths: rate, rateSegments: segments, interestUptoMonth: uptoMonth, interest, closingPaise: closing, isFinal, warnings,
    });
    opening = closing;
  }

  return { years, complete, closingPaise: opening, errors };
}
