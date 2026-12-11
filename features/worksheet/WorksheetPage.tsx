import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Loader } from '../../components/feedback/Feedback';
import { Button } from '../../components/actions/Button';
import { Container, Flex } from '../../components/layout/Layout';
import { get, post, put } from '../../services/api';
import { useToast } from '../../hooks/useToast';
import { toRupees, type ChainYear } from '../../domain/gpfChain';
import type { Worksheet } from '../../types/api';
import { useLiveChain, type Draft, type Field } from './useChain';
import { WorksheetSettings } from './WorksheetSettings';

const inr = (paise: number) => (paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const FIELDS: { f: Field; label: string }[] = [{ f: 'sub', label: 'Subscription' }, { f: 'refund', label: 'Refund' }, { f: 'other', label: 'Other credits' }, { f: 'withdrawal', label: 'Withdrawal' }];

export function WorksheetPage({ caseId, canEdit }: { caseId: number; canEdit: boolean }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [draft, setDraft] = useState<Draft>({});
  const [sel, setSel] = useState<number | null>(null);
  const [busy, setBusy] = useState<'save' | 'verify' | null>(null);
  const [verify, setVerify] = useState<string | null>(null);
  const [settings, setSettings] = useState(false);

  const q = useQuery({ queryKey: ['worksheet', caseId], queryFn: () => get<Worksheet>(`/cases/${caseId}/worksheet`) });
  const ws = q.data;
  const live = useLiveChain(ws, draft);

  useEffect(() => { if (sel === null && ws?.years.length) setSel(ws.years[ws.years.length - 1].fy_start); }, [ws, sel]);

  const serverClosing = useMemo(() => new Map(ws?.years.map((y) => [y.fy_start, Math.round(y.closing * 100)]) ?? []), [ws]);
  const dirtyYears = useMemo(() => {
    const s = new Set<number>();
    for (const k of Object.keys(draft)) { const [y, m] = k.split('-').map(Number); s.add(m >= 4 ? y : y - 1); }
    return s;
  }, [draft]);

  if (q.isLoading) return <Loader label="Calculating worksheet…" />;
  if (q.isError || !ws) return <Alert tone="crit">{(q.error as Error)?.message ?? 'Could not load the worksheet.'}</Alert>;
  if (!ws.ready) return <Alert tone="warn" title="Worksheet cannot be built yet">{ws.errors.join(' ')}</Alert>;

  const years: ChainYear[] = live?.years ?? [];
  const cur = years.find((y) => y.fyStart === sel) ?? years[years.length - 1];
  const changed = (y: ChainYear) => serverClosing.get(y.fyStart) !== undefined && serverClosing.get(y.fyStart) !== y.closingPaise;
  const firstChanged = years.findIndex(changed);
  const cascade = firstChanged >= 0 ? years.length - firstChanged - (dirtyYears.has(years[firstChanged].fyStart) ? 1 : 0) : 0;
  const hasDraft = Object.keys(draft).length > 0;
  const closingNow = live ? (live.complete ? live.closingPaise : null) : null;
  const closingSrv = ws.closing !== null ? Math.round(ws.closing * 100) : null;

  const setCell = (year: number, month: number, f: Field, v: string) => {
    if (v !== '' && !/^\d*\.?\d{0,2}$/.test(v)) return;
    setDraft((d) => ({ ...d, [`${year}-${month}`]: { ...d[`${year}-${month}`], [f]: v } }));
  };
  const cellVal = (year: number, month: number, f: Field, serverPaise: number) => {
    const dv = draft[`${year}-${month}`]?.[f];
    return dv !== undefined ? dv : serverPaise ? String(serverPaise / 100) : '';
  };
  const rowsFor = (y: ChainYear) => y.rows.map((r) => ({ year: r.year, month: r.month, sub: toRupees(r.sub), refund: toRupees(r.refund), other: toRupees(r.other), withdrawal: toRupees(r.withdrawal) }));
  const draftRows = () => years.flatMap((y) => y.rows.filter((r) => draft[`${r.year}-${r.month}`]).map((r) => ({ year: r.year, month: r.month, sub: toRupees(r.sub), refund: toRupees(r.refund), other: toRupees(r.other), withdrawal: toRupees(r.withdrawal) })));

  const saveYear = async () => {
    if (!cur) return;
    setBusy('save');
    try {
      const res = await put<Worksheet>(`/cases/${caseId}/worksheet/years/${cur.fyStart}`, { rows: rowsFor(cur) });
      qc.setQueryData(['worksheet', caseId], { ...ws, ...res, editable: ws.editable });
      setDraft((d) => Object.fromEntries(Object.entries(d).filter(([k]) => { const [y, m] = k.split('-').map(Number); return (m >= 4 ? y : y - 1) !== cur.fyStart; })));
      void qc.invalidateQueries({ queryKey: ['case', caseId] }); void qc.invalidateQueries({ queryKey: ['timeline', caseId] });
      toast(`FY ${cur.label} saved. ${years.length - years.indexOf(cur) - 1} later year(s) recalculated.`, 'success');
    } catch (e) { toast((e as Error).message, 'error'); } finally { setBusy(null); }
  };

  const verifyWithServer = async () => {
    setBusy('verify'); setVerify(null);
    try {
      const res = await post<Worksheet>(`/cases/${caseId}/worksheet/preview`, { rows: draftRows() });
      const srv = res.closing !== null ? Math.round(res.closing * 100) : null;
      setVerify(srv === closingNow ? `Server agrees: closing balance ₹ ${inr(srv ?? 0)}.` : `MISMATCH – screen shows ₹ ${inr(closingNow ?? 0)}, server calculates ₹ ${srv === null ? 'n/a' : inr(srv)}. Do not rely on the screen figure; save to take the server value.`);
    } catch (e) { toast((e as Error).message, 'error'); } finally { setBusy(null); }
  };

  const curDirty = cur ? dirtyYears.has(cur.fyStart) : false;

  return (
    <Flex direction="column" gap={16}>
      <Container>
        <Flex gap={28} wrap align="center" justify="between">
          <Flex gap={28} wrap>
            <div className="stat"><span className="stat__l">Years in chain</span><span className="stat__v">{years.length}</span></div>
            <div className="stat"><span className="stat__l">Interest up to</span><span className="stat__v">{ws.meta.applied_month}/{ws.meta.applied_year}</span></div>
            <div className="stat"><span className="stat__l">Closing balance</span><span className="stat__v">{closingNow !== null ? `₹ ${inr(closingNow)}` : '—'}</span></div>
            {hasDraft && closingSrv !== null && closingNow !== null && closingNow !== closingSrv && <div className="stat"><span className="stat__l">Saved value</span><span className="stat__v muted">₹ {inr(closingSrv)}</span></div>}
          </Flex>
          <Flex gap={8}>
            {canEdit && <Button onClick={() => setSettings(true)}>Interest period & rates</Button>}
            <Button disabled={!hasDraft} loading={busy === 'verify'} onClick={() => void verifyWithServer()}>Verify with server</Button>
          </Flex>
        </Flex>
      </Container>

      {(ws.errors.length > 0 || (live && live.errors.length > 0)) && <Alert tone="crit" title="The chain stops here">{(live?.errors.length ? live.errors : ws.errors).join(' ')}</Alert>}
      {ws.warnings?.map((w) => <Alert key={w} tone="warn">{w}</Alert>)}
      {verify && <Alert tone={verify.startsWith('MISMATCH') ? 'crit' : 'ok'}>{verify}</Alert>}
      {cascade > 0 && <Alert tone="info" title="Unsaved changes ripple forward">Your edit changes the opening balance of {cascade} later year{cascade > 1 ? 's' : ''}; they are recalculated on screen and will be recalculated by the server when you save. Nothing needs to be re-imported.</Alert>}
      {!canEdit && <Alert tone="info">The worksheet is read-only: only the assigned Table user can edit it while the case is at Table.</Alert>}

      <div className="ws">
        <Container padded={false} className="rail" >
          <div role="listbox" aria-label="Financial years">
            {years.map((y) => (
              <button key={y.fyStart} role="option" aria-selected={cur?.fyStart === y.fyStart}
                className={`rail__item ${cur?.fyStart === y.fyStart ? 'rail__item--sel' : ''} ${changed(y) ? 'rail__item--changed' : ''} ${y.isFinal ? 'rail__item--final' : ''}`} onClick={() => setSel(y.fyStart)}>
                <span className="rail__top"><span>{y.label}</span>{(dirtyYears.has(y.fyStart) || changed(y)) && <span className="badge badge--warn">{dirtyYears.has(y.fyStart) ? 'edited' : 'changed'}</span>}{y.isFinal && !changed(y) && !dirtyYears.has(y.fyStart) && <span className="badge badge--ok">final</span>}</span>
                <span className="rail__bal"><span>Closing</span><span>{inr(y.closingPaise)}</span></span>
              </button>
            ))}
          </div>
        </Container>

        {cur && (
          <Container title={`FY ${cur.label}${cur.isFinal ? ' · final year' : ''}`} padded={false}
            actions={canEdit && <>
              <Button size="sm" disabled={!hasDraft} onClick={() => setDraft({})}>Discard all edits</Button>
              <Button size="sm" variant="primary" disabled={!curDirty} loading={busy === 'save'} onClick={() => void saveYear()}>Save this year</Button>
            </>}>
            <Flex gap={28} wrap style={{ padding: '14px 18px', borderBottom: '1px solid var(--line)' }}>
              <div className="stat"><span className="stat__l">Opening</span><span className="stat__v">{inr(cur.openingPaise)}</span></div>
              <div className="stat"><span className="stat__l">Credits</span><span className="stat__v">{inr(cur.creditsPaise)}</span></div>
              <div className="stat"><span className="stat__l">Withdrawals</span><span className="stat__v">{inr(cur.debitsPaise)}</span></div>
              <div className="stat"><span className="stat__l">Interest @ {(cur.rateHundredths / 100).toFixed(2)}%{ws.years.find((y) => y.fy_start === cur.fyStart)?.rate_overridden ? ' (override)' : ''}</span><span className="stat__v">{cur.interest.toLocaleString('en-IN')}</span></div>
              <div className="stat"><span className="stat__l">Closing</span><span className="stat__v">{inr(cur.closingPaise)}</span></div>
            </Flex>
            {cur.warnings.map((w) => <div key={w} style={{ padding: '8px 18px' }}><Alert tone="warn">{w}</Alert></div>)}
            <div style={{ overflowX: 'auto' }}>
              <table className="grid-ws">
                <thead><tr><th>Month</th>{FIELDS.map((x) => <th key={x.f}>{x.label}</th>)}<th>Balance</th></tr></thead>
                <tbody>
                  {cur.rows.map((r) => (
                    <tr key={`${r.year}-${r.month}`} className={r.earnsInterest ? '' : 'dim'} title={r.earnsInterest ? undefined : 'After the applied month – earns no interest'}>
                      <td>{r.name.slice(0, 3)} {r.year}</td>
                      {FIELDS.map(({ f, label }) => {
                        const k = `${r.year}-${r.month}`;
                        return (
                          <td key={f}><input inputMode="decimal" aria-label={`${label} ${r.name} ${r.year}`} readOnly={!canEdit} className={draft[k]?.[f] !== undefined ? 'dirty' : ''}
                            value={cellVal(r.year, r.month, f, r[f])} placeholder="0" onChange={(e) => setCell(r.year, r.month, f, e.target.value)} /></td>
                        );
                      })}
                      <td className="num">{inr(r.runningPaise)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot><tr><td>Interest base</td><td colSpan={4}>Σ monthly balances = {inr(cur.progressiveTotalPaise)} → ÷12 × {(cur.rateHundredths / 100).toFixed(2)}% = {cur.interest.toLocaleString('en-IN')}</td><td>{inr(cur.closingPaise)}</td></tr></tfoot>
              </table>
            </div>
          </Container>
        )}
      </div>
      {canEdit && <WorksheetSettings show={settings} onClose={() => setSettings(false)} caseId={caseId} ws={ws} onSaved={(w) => qc.setQueryData(['worksheet', caseId], { ...ws, ...w })} />}
    </Flex>
  );
}

