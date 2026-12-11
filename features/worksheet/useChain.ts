import { useMemo } from 'react';
import { computeChain, toPaise, type ChainResult, type LedgerMap } from '../../domain/gpfChain';
import type { Worksheet } from '../../types/api';

export type DraftKey = string; // "YYYY-M"
export type Field = 'sub' | 'refund' | 'other' | 'withdrawal';
export type Draft = Record<DraftKey, Partial<Record<Field, string>>>;

/**
 * Rebuild the chain in the browser from: what the server returned + what the user has typed but not saved.
 * Because opening(FY+1) = closing(FY), editing any year re-prices every later year on the next keystroke.
 */
export function useLiveChain(ws: Worksheet | undefined, draft: Draft): ChainResult | null {
  return useMemo(() => {
    if (!ws?.ready || !ws.years.length || !ws.meta.first_fy || !ws.meta.final_fy || !ws.meta.applied_month) return null;

    const ledger: LedgerMap = {};
    const rates: Record<number, number> = {};
    const rateChanges: Record<number, Record<number, number>> = {};
    for (const y of ws.years) {
      rates[y.fy_start] = Math.round((y.rate ?? 0) * 100);
      // a year whose rate changed mid-year: every segment after the 1-April one is a change from that month
      for (const s of (y.rate_segments ?? []).slice(1)) {
        (rateChanges[y.fy_start] ??= {})[s.from_month] = Math.round(s.rate * 100);
      }
      for (const r of y.rows) {
        const key = `${r.year}-${r.month}`;
        const d = draft[key];
        const has = r.has_entry || !!d;
        if (!has) continue;
        const pick = (f: Field) => (d && d[f] !== undefined ? toPaise(d[f] === '' ? 0 : d[f]) : toPaise(r[f]));
        ledger[key] = { sub: pick('sub'), refund: pick('refund'), other: pick('other'), withdrawal: pick('withdrawal') };
      }
    }

    // a missing-rate stop on the server means later years aren't in ws.years – the engine reports the same stop
    const lastKnown = ws.years[ws.years.length - 1].fy_start;
    const finalFy = ws.complete ? ws.meta.final_fy : lastKnown;
    const finalMonth = ws.complete ? ws.meta.applied_month : 3;
    try {
      return computeChain({ seedFy: ws.meta.first_fy, seedOpeningPaise: toPaise(ws.meta.opening_seed ?? 0), ledger, rates, rateChanges, finalFy, finalMonth });
    } catch {
      return null;
    }
  }, [ws, draft]);
}
