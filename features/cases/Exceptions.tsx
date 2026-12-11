import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Page } from '../../components/layout/AppShell';
import { Container, Flex } from '../../components/layout/Layout';
import { Button } from '../../components/actions/Button';
import { ConfirmDialog } from '../../components/overlay/ConfirmDialog';
import { FormField } from '../../components/forms/FormField';
import { Alert, Loader } from '../../components/feedback/Feedback';
import { get, post } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { fmtDate, fmtDateTime } from '../../utils/format';
import type { Preflight } from '../../types/api';

interface Row {
  id: number; status: 'pending' | 'approved' | 'rejected'; case_id: number; case_no: string; name: string; gpf_number: string;
  requested_by: string | null; requested_at: string; reason: string; older_pending_total: number; older_pending: Preflight['older_pending'];
  decided_by: string | null; decided_at: string | null; decision_reason: string | null;
}

/** SAO asked to approve a case ahead of older ones; GO approves or rejects, with a reason. */
export function Exceptions() {
  const { user } = useAuth();
  const qc = useQueryClient(); const toast = useToast();
  const [status, setStatus] = useState<'pending' | 'all'>('pending');
  const [deciding, setDeciding] = useState<{ row: Row; decision: 'approved' | 'rejected' } | null>(null);
  const [reason, setReason] = useState('');
  const q = useQuery({ queryKey: ['exceptions', status], queryFn: () => get<Row[]>('/exceptions', { status }) });

  const decide = useMutation({
    mutationFn: () => post(`/exceptions/${deciding!.row.id}/decide`, { decision: deciding!.decision, reason }),
    onSuccess: () => { toast('Decision recorded.', 'success'); setDeciding(null); setReason(''); void qc.invalidateQueries(); },
    onError: (e) => toast((e as Error).message, 'error'),
  });

  return (
    <Page title="Approval to move ahead" subtitle={user?.role === 'go' ? 'SAO requests to approve a case before older pending cases' : 'Your requests to the Group Officer'}
      actions={<Flex gap={6}><Button size="sm" variant={status === 'pending' ? 'primary' : 'default'} onClick={() => setStatus('pending')}>Pending</Button><Button size="sm" variant={status === 'all' ? 'primary' : 'default'} onClick={() => setStatus('all')}>All</Button></Flex>}>
      {q.isLoading && <Loader />}
      {q.data?.length === 0 && <Alert tone="info">Nothing {status === 'pending' ? 'waiting for a decision' : 'here yet'}.</Alert>}
      {q.data?.map((r) => (
        <Container key={r.id}>
          <div className="ex-card" style={{ border: 0, padding: 0 }}>
            <Flex justify="between" align="center" wrap>
              <div><Link to={`/case/${r.case_id}`} className="strong">{r.case_no}</Link> · {r.name} <span className="muted">({r.gpf_number})</span></div>
              <span className={`badge ${r.status === 'approved' ? 'badge--ok' : r.status === 'rejected' ? 'badge--crit' : 'badge--info'}`}>{r.status}</span>
            </Flex>
            <div className="small muted">Requested by {r.requested_by} · {fmtDateTime(r.requested_at)}</div>
            <div className="tl__quote">{r.reason}</div>
            <div><span className="strong">Older cases that would be skipped ({r.older_pending_total}):</span>
              <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
                {r.older_pending.map((o) => <li key={o.id}><Link to={`/case/${o.id}`}>{o.case_no}</Link> – {o.name} · assigned {fmtDate(o.assigned_at)} · {o.days_in_stage}d with the SAO</li>)}
              </ul>
            </div>
            {r.decided_at && <div className="small">Decided by {r.decided_by} · {fmtDateTime(r.decided_at)} — “{r.decision_reason}”</div>}
            {user?.role === 'go' && r.status === 'pending' && (
              <Flex gap={8}>
                <Button variant="success" onClick={() => { setDeciding({ row: r, decision: 'approved' }); setReason(''); }}>Allow</Button>
                <Button variant="danger" onClick={() => { setDeciding({ row: r, decision: 'rejected' }); setReason(''); }}>Do not allow</Button>
              </Flex>
            )}
          </div>
        </Container>
      ))}

      <ConfirmDialog show={deciding !== null} title={deciding?.decision === 'approved' ? 'Allow this case to go first' : 'Do not allow'} variant={deciding?.decision === 'approved' ? 'success' : 'danger'}
        confirmLabel={deciding?.decision === 'approved' ? 'Allow' : 'Reject'} loading={decide.isPending} disabled={reason.trim().length < 3} onCancel={() => setDeciding(null)} onConfirm={() => decide.mutate()}>
        <FormField label="Your reason" name="dr" inputType="textarea" rows={3} value={reason} onChange={setReason} required hint="Recorded in the case history for everyone who handles this case." />
      </ConfirmDialog>
    </Page>
  );
}
