import { useState } from 'react';
import { Modal } from '../../components/overlay/Modal';
import { Button } from '../../components/actions/Button';
import { FormField } from '../../components/forms/FormField';
import { Alert } from '../../components/feedback/Feedback';
import { Flex, Grid } from '../../components/layout/Layout';
import { put } from '../../services/api';
import { MONTH_NAMES } from '../../domain/fiscalYear';
import type { Worksheet } from '../../types/api';

interface Props { show: boolean; onClose: () => void; caseId: number; ws: Worksheet; onSaved: (w: Worksheet) => void }

/** Case-level interest period (reference date, last month that earns interest) and explicit, reasoned rate overrides. */
export function WorksheetSettings({ show, onClose, caseId, ws, onSaved }: Props) {
  const m = ws.meta;
  const [ref, setRef] = useState(m.ref_date ?? '');
  const [applied, setApplied] = useState(`${m.applied_year}-${m.applied_month}`);
  const [ovFy, setOvFy] = useState('');
  const [ovRate, setOvRate] = useState('');
  const [ovReason, setOvReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string>();

  // allowed applied months: from the last interest date backwards 12 months
  const last = m.last_interest_date ? new Date(m.last_interest_date) : new Date();
  const choices = Array.from({ length: 13 }, (_, i) => { const d = new Date(last.getFullYear(), last.getMonth() - i, 1); return { value: `${d.getFullYear()}-${d.getMonth() + 1}`, label: `${MONTH_NAMES[d.getMonth() + 1]} ${d.getFullYear()}` }; });

  const save = async (body: object) => {
    setBusy(true); setErr(undefined);
    try { const r = await put<Worksheet>(`/cases/${caseId}/worksheet/settings`, body); onSaved(r); setOvFy(''); setOvRate(''); setOvReason(''); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  const [ay, am] = applied.split('-').map(Number);

  return (
    <Modal show={show} onClose={onClose} title="Interest period & rates" size="md" footer={<Button onClick={onClose}>Close</Button>}>
      <Flex direction="column" gap={18}>
        <Alert tone="info">Interest is payable up to <b>{m.last_interest_date}</b> (retirement/death rule). You can stop earlier, never later.</Alert>
        <Grid columns={2}>
          <FormField label="Reference date" name="ref" inputType="date" value={ref} onChange={setRef} />
          <FormField label="Interest paid up to" name="applied" inputType="select" value={applied} onChange={setApplied} options={choices} />
        </Grid>
        <div><Button variant="primary" loading={busy} onClick={() => void save({ ref_date: ref || null, applied_year: ay, applied_month: am })}>Save period</Button></div>

        <hr style={{ border: 0, borderTop: '1px solid var(--line)', width: '100%' }} />
        <h3>Override an interest rate for this case</h3>
        <div className="muted small">Rates normally come from the notified-rate master. Use an override only when this case genuinely differs; the reason is kept in the audit trail.</div>
        <Grid columns="1fr 1fr">
          <FormField label="Financial year" name="ovfy" inputType="select" value={ovFy} onChange={setOvFy} options={ws.years.map((y) => ({ value: String(y.fy_start), label: y.label }))} />
          <FormField label="Rate (%)" name="ovrate" inputMode="decimal" value={ovRate} onChange={setOvRate} />
        </Grid>
        <FormField label="Reason" name="ovreason" inputType="textarea" rows={2} value={ovReason} onChange={setOvReason} />
        <div><Button disabled={!ovFy || !ovRate || !ovReason.trim()} loading={busy} onClick={() => void save({ rate_overrides: [{ fy_start: Number(ovFy), rate: Number(ovRate), reason: ovReason }] })}>Apply override</Button></div>

        {ws.rate_overrides && ws.rate_overrides.length > 0 && (
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {ws.rate_overrides.map((o) => (
              <li key={o.fy_start}>{o.fy_start}-{o.fy_start + 1}: <b>{(o.rate_hundredths / 100).toFixed(2)}%</b> — {o.reason}{' '}
                <Button size="sm" variant="ghost" onClick={() => void save({ rate_overrides: [{ fy_start: o.fy_start, rate: null }] })}>remove</Button></li>
            ))}
          </ul>
        )}
        {err && <Alert tone="crit">{err}</Alert>}
      </Flex>
    </Modal>
  );
}
