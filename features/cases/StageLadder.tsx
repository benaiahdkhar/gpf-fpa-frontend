import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '../../components/actions/Button';
import { Modal } from '../../components/overlay/Modal';
import { FormField } from '../../components/forms/FormField';
import { Alert } from '../../components/feedback/Feedback';
import { StageBadge } from '../../components/data-display/Badges';
import { post } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { fmtDateTime } from '../../utils/format';
import type { TimelineData, Visit } from '../../types/api';

const OUTCOME: Record<string, string> = { assigned: 'Assigned to Table', reassigned: 'Reassigned', forwarded: 'Forwarded', returned: 'Returned', approved: 'Approved (final)', revised: 'Re-opened' };

/**
 * The DMS-style ladder GO reads: imported → received by Table → forwarded → received by AAO → … → GO.
 * One row per hand-over: who, when it arrived, when it left, days held, whether an older case was skipped, and why.
 */
export function StageLadder({ t, caseId }: { t: TimelineData; caseId: number }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const [forVisit, setForVisit] = useState<Visit | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string>();

  const canAdd = (v: Visit) => !!user && (user.id === v.user_id || user.role === 'go' || user.role === 'admin');
  const save = async () => {
    setBusy(true); setErr(undefined);
    try {
      await post(`/cases/${caseId}/notes`, { body: text });
      toast('Reason added.', 'success'); setForVisit(null); setText('');
      await qc.invalidateQueries({ queryKey: ['timeline', caseId] });
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <>
      <div style={{ overflowX: 'auto' }}>
        <table className="dt ladder">
          <thead><tr><th>Stage</th><th>Handled by</th><th>Received</th><th>Forwarded</th><th className="num">Days</th><th>Outcome</th></tr></thead>
          <tbody>
            {t.visits.map((v) => (
              <tr key={v.id} className={v.is_current ? 'is-current' : ''}>
                <td><StageBadge stage={v.stage} />{v.revision > 1 && <div className="small muted">rev {v.revision}</div>}</td>
                <td>{v.user ?? '—'}</td>
                <td>{fmtDateTime(v.received_at)}</td>
                <td>{v.is_current ? <span className="badge badge--info">here now</span> : fmtDateTime(v.forwarded_at)}</td>
                <td className="num strong">{v.days}</td>
                <td>
                  {v.outcome ? OUTCOME[v.outcome] ?? v.outcome : '—'}
                  {v.remarks && <div className="small muted">“{v.remarks}”</div>}
                  {v.pushed_ahead && (
                    <div className={`reason ${v.reason_missing ? 'reason--missing' : ''}`}>
                      <b>Pushed ahead of {v.skipped_count} older case{v.skipped_count === 1 ? '' : 's'}</b>{v.skipped_cases.length > 0 && <> ({v.skipped_cases.join(', ')}{v.skipped_count > v.skipped_cases.length ? '…' : ''})</>}
                      {v.reasons.filter((r) => r.kind === 'skip_reason').map((r) => <div key={r.id}>“{r.body}” — {r.by}, {fmtDateTime(r.at)}</div>)}
                      {v.reason_missing && <div>No reason recorded yet. {canAdd(v) && <Button size="sm" variant="ghost" onClick={() => { setForVisit(v); setText(''); setErr(undefined); }}>Add reason</Button>}</div>}
                    </div>
                  )}
                  {v.reasons.filter((r) => r.kind === 'note').map((r) => <div key={r.id} className="small muted">Note: “{r.body}” — {r.by}</div>)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {t.exceptions.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <h3 style={{ marginBottom: 8 }}>GO approval to move ahead</h3>
          {t.exceptions.map((e) => (
            <Alert key={e.id} tone={e.status === 'approved' ? 'ok' : e.status === 'rejected' ? 'crit' : 'info'} title={`SAO request — ${e.status} · ${fmtDateTime(e.requested_at)}`}>
              <div>{e.requested_by}: “{e.reason}” (ahead of {e.older_pending_total} older case{e.older_pending_total === 1 ? '' : 's'})</div>
              {e.decided_at && <div>{e.decided_by}: “{e.decision_reason}” · {fmtDateTime(e.decided_at)}</div>}
            </Alert>
          ))}
        </div>
      )}

      <Modal show={forVisit !== null} onClose={() => setForVisit(null)} title="Add the reason" size="sm"
        footer={<><Button onClick={() => setForVisit(null)}>Cancel</Button><Button variant="primary" loading={busy} disabled={text.trim().length < 3} onClick={() => void save()}>Save reason</Button></>}>
        <FormField label="Why was this case moved ahead of older ones?" name="late" inputType="textarea" rows={3} value={text} onChange={setText} errorMsg={err}
          hint="It is added to the case history with your name and the time. It cannot be edited afterwards." />
      </Modal>
    </>
  );
}
