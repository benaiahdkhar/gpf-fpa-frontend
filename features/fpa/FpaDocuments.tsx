import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Container, Flex } from '../../components/layout/Layout';
import { Button } from '../../components/actions/Button';
import { Alert } from '../../components/feedback/Feedback';
import { ConfirmDialog } from '../../components/overlay/ConfirmDialog';
import { FormField } from '../../components/forms/FormField';
import { api, post } from '../../services/api';
import { useToast } from '../../hooks/useToast';
import type { CaseDetail, TimelineData } from '../../types/api';

/** GO: generate the FPA letter (numbers are reserved atomically on the server), download it, sign it, upload the signed copy. */
export function FpaDocuments({ detail, timeline }: { detail: CaseDetail; timeline: TimelineData }) {
  const c = detail.case;
  const qc = useQueryClient();
  const toast = useToast();
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [reviseOpen, setReviseOpen] = useState(false);
  const [reason, setReason] = useState('');
  const current = timeline.documents.find((d) => d.revision === c.revision && !d.superseded);

  const refresh = async () => { await qc.invalidateQueries({ queryKey: ['timeline', c.id] }); await qc.invalidateQueries({ queryKey: ['case', c.id] }); };
  const run = async (key: string, fn: () => Promise<unknown>, ok: string) => {
    setBusy(key);
    try { await fn(); toast(ok, 'success'); await refresh(); } catch (e) { toast((e as Error).message, 'error'); } finally { setBusy(null); }
  };

  /** open the private PDF with the session cookie (never a public URL) */
  const open = async (rev: number, signed: boolean) => {
    const r = await api.get(`/cases/${c.id}/fpa/${rev}/pdf`, { params: signed ? { signed: 1 } : undefined, responseType: 'blob' });
    window.open(URL.createObjectURL(r.data as Blob), '_blank', 'noopener');
  };

  return (
    <Container title="FPA document">
      <Flex direction="column" gap={14}>
        {!current ? (
          <Alert tone="info" title="Approved – the FPA letter has not been generated yet">Generating reserves the next FP number and outward numbers for this section and financial year. Doing it twice never uses a second number.</Alert>
        ) : (
          <Alert tone="ok" title={`FP-${current.fp_number} · outward ${current.outward_numbers.join(' & ')}`}>
            Generated {new Date(current.generated_at).toLocaleString('en-IN')} · SHA-256 {current.sha256.slice(0, 16)}… · {current.signed_at ? `signed ${new Date(current.signed_at).toLocaleString('en-IN')}` : 'awaiting signed copy'}
          </Alert>
        )}
        <Flex gap={8} wrap>
          {!current && <Button variant="primary" loading={busy === 'gen'} onClick={() => void run('gen', () => post(`/cases/${c.id}/fpa/generate`), 'FPA generated.')}>Generate FPA</Button>}
          {current && <Button onClick={() => void open(current.revision, false)}>View PDF</Button>}
          {current && !current.signed_at && (
            <>
              <input ref={file} type="file" accept="application/pdf" hidden onChange={(e) => {
                const f = e.target.files?.[0]; if (!f) return;
                const fd = new FormData(); fd.append('file', f);
                void run('sign', () => api.post(`/cases/${c.id}/fpa/signed`, fd), 'Signed copy stored.'); e.target.value = '';
              }} />
              <Button loading={busy === 'sign'} onClick={() => file.current?.click()}>Upload signed PDF</Button>
            </>
          )}
          {current?.signed_at && <Button onClick={() => void open(current.revision, true)}>View signed PDF</Button>}
          <Button variant="danger" onClick={() => setReviseOpen(true)}>Revise case…</Button>
        </Flex>
        <div className="small muted">Digital signing: sign the downloaded PDF with the department’s DSC tool, then upload the signed file here. (Browser-applet signing from the old system is not carried over.)</div>
        {timeline.documents.filter((d) => d.superseded).map((d) => <div key={d.revision} className="small muted">Revision {d.revision}: FP-{d.fp_number} — superseded (kept for audit)</div>)}
      </Flex>

      <ConfirmDialog show={reviseOpen} title="Revise approved case" variant="danger" confirmLabel="Re-open case" loading={busy === 'rev'} disabled={reason.trim().length < 5}
        onCancel={() => setReviseOpen(false)}
        onConfirm={() => void run('rev', async () => { await post(`/cases/${c.id}/revise`, { reason }); setReviseOpen(false); setReason(''); }, 'Case re-opened at Table.')}>
        <Flex direction="column" gap={12}>
          <Alert tone="warn">The case goes back to Table as a new revision. The current FPA and its numbers stay in the history as superseded; nothing is deleted.</Alert>
          <FormField label="Reason" name="reason" inputType="textarea" rows={3} value={reason} onChange={setReason} required />
        </Flex>
      </ConfirmDialog>
    </Container>
  );
}
