import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '../../components/actions/Button';
import { ConfirmDialog } from '../../components/overlay/ConfirmDialog';
import { Alert } from '../../components/feedback/Feedback';
import { FormField } from '../../components/forms/FormField';
import { Flex } from '../../components/layout/Layout';
import { ApiError, get, post } from '../../services/api';
import { useToast } from '../../hooks/useToast';
import { useAuth } from '../../hooks/useAuth';
import { fmtDate } from '../../utils/format';
import type { CaseDetail, Preflight } from '../../types/api';

type Action = 'forward' | 'approve' | 'return';
const COPY: Record<Action, { title: string; ok: string; variant: 'primary' | 'success' | 'danger' }> = {
  forward: { title: 'Forward case', ok: 'Case forwarded.', variant: 'primary' },
  approve: { title: 'Final approval', ok: 'Case approved.', variant: 'success' },
  return: { title: 'Return case', ok: 'Case returned.', variant: 'danger' },
};

/**
 * Every move starts with a PRE-FLIGHT call; the dialog shows what the rules say BEFORE anything changes:
 *   • hard blockers (same-day import, worksheet stale …)                      → confirm disabled
 *   • Table / AAO / GO with older cases pending → warning, move only after ticking "I am moving this ahead";
 *     a reason may be given now or added later from the case history
 *   • SAO with older cases pending → cannot move alone: ask GO for approval (reason required)
 * The server re-checks all of it inside a row lock, so a stale screen can never bypass a rule.
 */
export function ActionPanel({ detail }: { detail: CaseDetail }) {
  const { user } = useAuth();
  const nav = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const [action, setAction] = useState<Action | null>(null);
  const [pf, setPf] = useState<Preflight | null>(null);
  const [remarks, setRemarks] = useState('');
  const [skipReason, setSkipReason] = useState('');
  const [ack, setAck] = useState(false);
  const [toUser, setToUser] = useState('');
  const [exReason, setExReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const id = detail.case.id;

  if (!user || !detail.permissions.holds || user.stage === 'deo') return null;

  const open = async (a: Action) => {
    setAction(a); setPf(null); setRemarks(''); setSkipReason(''); setAck(false); setToUser(''); setExReason(''); setError(undefined);
    try {
      const r = await get<Preflight>(`/cases/${id}/preflight`, { action: a });
      setPf(r);
      if (r.recipients.length === 1) setToUser(String(r.recipients[0].id));
    } catch (e) { setError((e as Error).message); }
  };
  const close = () => { setAction(null); setPf(null); };

  const requestMode = !!pf?.can_request_exception;
  const confirm = async () => {
    if (!action) return;
    setBusy(true); setError(undefined);
    try {
      if (requestMode) {
        await post(`/cases/${id}/exception-request`, { reason: exReason });
        toast('Request sent to the Group Officer.', 'success');
        await qc.invalidateQueries(); close(); return;
      }
      const body = action === 'return' ? { remarks } : { remarks: remarks || undefined, acknowledge: ack || undefined, skip_reason: skipReason || undefined, to_user_id: toUser ? Number(toUser) : undefined };
      await post(`/cases/${id}/${action}`, body);
      toast(COPY[action].ok, 'success');
      await qc.invalidateQueries(); close(); nav(-1);
    } catch (e) {
      if (e instanceof ApiError && [409, 422].includes(e.status)) await open(action);   // state changed under us → re-check
      setError((e as Error).message);
    } finally { setBusy(false); }
  };

  const blockersShown = (pf?.blockers ?? []).filter((b) => !(requestMode && b.code === 'EXCEPTION_REQUIRED'));
  const canConfirm = !!pf && (requestMode
    ? exReason.trim().length >= 5
    : pf.allowed && (action !== 'return' || remarks.trim() !== '') && (!pf.requires_ack || ack) && (!pf.recipient_required || toUser !== ''));
  const label = requestMode ? 'Ask GO for approval' : action === 'approve' ? 'Approve (final)' : action === 'return' ? 'Return' : user.stage === 'sao' ? 'Approve & send to GO' : 'Forward';

  return (
    <>
      <Flex gap={8} wrap>
        {user.can_forward && <Button variant="primary" onClick={() => void open('forward')}>{user.stage === 'sao' ? 'Approve & send to GO' : 'Forward'}</Button>}
        {user.can_approve && <Button variant="success" onClick={() => void open('approve')}>Approve (final)</Button>}
        {user.can_return && <Button variant="danger" onClick={() => void open('return')}>Return</Button>}
      </Flex>

      <ConfirmDialog show={action !== null} title={action ? COPY[action].title : ''} variant={action ? COPY[action].variant : 'primary'}
        confirmLabel={label} loading={busy} disabled={!canConfirm} onCancel={close} onConfirm={() => void confirm()}>
        <Flex direction="column" gap={14}>
          <div><span className="strong">{detail.case.name}</span> · {detail.case.gpf_number} · {detail.case.case_no}</div>
          {!pf && !error && <div className="muted"><span className="spinner" /> Checking rules…</div>}

          {blockersShown.map((b) => <Alert key={b.code + b.message} tone="crit" title={b.code === 'SAME_DAY_IMPORT' ? 'Not allowed today' : 'Cannot proceed'}>{b.message}</Alert>)}

          {pf && pf.older_pending_total > 0 && (
            <Alert tone="warn" title={`${pf.older_pending_total} older case(s) are still pending with you`}>
              <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                {pf.older_pending.map((o) => (
                  <li key={o.id}><a href={`/case/${o.id}`} target="_blank" rel="noreferrer">{o.case_no}</a> – {o.name} · assigned {fmtDate(o.assigned_at)} · {o.days_in_stage}d here</li>
                ))}
              </ul>
              {pf.older_pending_total > pf.older_pending.length && <div className="small">…and {pf.older_pending_total - pf.older_pending.length} more.</div>}
              <div style={{ marginTop: 8 }}>Cases assigned earlier have higher priority.</div>
            </Alert>
          )}

          {pf?.exception && pf.exception.status !== 'approved' && (
            <Alert tone={pf.exception.status === 'rejected' ? 'crit' : 'info'} title={`Your request to GO is ${pf.exception.status}`}>
              “{pf.exception.reason}”{pf.exception.decision_reason && <> — GO: “{pf.exception.decision_reason}”</>}
            </Alert>
          )}
          {pf?.exception?.status === 'approved' && <Alert tone="ok" title="GO has approved moving this case ahead">“{pf.exception.decision_reason}”</Alert>}

          {requestMode && <FormField label="Why should this case go before the older ones?" name="exreason" inputType="textarea" rows={3} value={exReason} onChange={setExReason} required
            hint="GO sees this reason, the older cases, and decides. The case stays with you until then." />}

          {pf?.requires_ack && (
            <>
              <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} style={{ marginTop: 3 }} />
                <span>I understand older cases are still pending and I am moving this one ahead. It will be marked “pushed ahead” for the officers above me.</span>
              </label>
              <FormField label="Reason (optional now)" name="skipreason" inputType="textarea" rows={2} value={skipReason} onChange={setSkipReason} hint="You can also add the reason later from the case history; it is visible to AAO, SAO and GO." />
            </>
          )}

          {pf?.allowed && !requestMode && action === 'forward' && pf.recipients.length > 0 && (
            pf.recipient_required
              ? <FormField label={`Send to ${pf.next_stage?.toUpperCase()}`} name="to_user" inputType="select" required value={toUser} onChange={setToUser}
                  options={pf.recipients.map((r) => ({ value: String(r.id), label: `${r.name} — ${r.open_cases} open case${r.open_cases === 1 ? '' : 's'}` }))} />
              : <div className="muted small">It will go to {pf.recipients[0].name}.</div>
          )}

          {pf?.allowed && !requestMode && <FormField label={action === 'return' ? 'Reason for returning' : 'Remarks (optional)'} name="remarks" inputType="textarea" rows={3} value={remarks} onChange={setRemarks} required={action === 'return'} />}
          {error && <Alert tone="crit">{error}</Alert>}
        </Flex>
      </ConfirmDialog>
    </>
  );
}
