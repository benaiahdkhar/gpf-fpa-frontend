import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '../../components/actions/Button';
import { Modal } from '../../components/overlay/Modal';
import { Alert } from '../../components/feedback/Feedback';
import { FormField } from '../../components/forms/FormField';
import { Flex } from '../../components/layout/Layout';
import { get, post } from '../../services/api';
import { useToast } from '../../hooks/useToast';
import { useAuth } from '../../hooks/useAuth';
import type { CaseDetail, Recipient } from '../../types/api';

/** DEO: hand an imported case to a specific Table user (Table 1, Table 2 …), or move it to another one. */
export function AssignPanel({ detail }: { detail: CaseDetail }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [to, setTo] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string>();
  const c = detail.case;
  const unassigned = c.current_stage === 'deo';
  const reassignable = c.current_stage === 'table' && c.status !== 'approved';

  const users = useQuery({ queryKey: ['assignees', c.id], enabled: open, queryFn: () => get<{ users: Recipient[] }>(`/cases/${c.id}/assignees`) });
  if (!user?.can_assign || !(unassigned || reassignable)) return null;

  const submit = async () => {
    setBusy(true); setErr(undefined);
    try {
      await post(`/cases/${c.id}/${unassigned ? 'assign' : 'reassign'}`, { to_user_id: Number(to), reason: reason || undefined });
      toast(unassigned ? 'Case assigned.' : 'Case reassigned.', 'success');
      await qc.invalidateQueries(); setOpen(false);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <>
      <Button variant="primary" onClick={() => { setOpen(true); setTo(''); setReason(''); setErr(undefined); }}>{unassigned ? 'Assign to Table…' : 'Reassign…'}</Button>
      <Modal show={open} onClose={() => setOpen(false)} title={unassigned ? 'Assign to a Table user' : 'Reassign to another Table user'} size="sm"
        footer={<><Button onClick={() => setOpen(false)}>Cancel</Button><Button variant="primary" loading={busy} disabled={!to} onClick={() => void submit()}>{unassigned ? 'Assign' : 'Reassign'}</Button></>}>
        <Flex direction="column" gap={12}>
          <Alert tone="info">{unassigned ? 'The date and time you assign it becomes this case’s priority date at every later stage.' : 'The original priority date is kept.'}</Alert>
          <FormField label="Table user" name="to" inputType="select" required value={to} onChange={setTo}
            options={(users.data?.users ?? []).filter((u) => u.id !== detail.case.held_by_id).map((u) => ({ value: String(u.id), label: `${u.name} — ${u.open_cases} open case${u.open_cases === 1 ? '' : 's'}` }))} />
          {!unassigned && <FormField label="Reason (optional)" name="reason" inputType="textarea" rows={2} value={reason} onChange={setReason} />}
          {err && <Alert tone="crit">{err}</Alert>}
        </Flex>
      </Modal>
    </>
  );
}
