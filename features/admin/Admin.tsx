import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Page } from '../../components/layout/AppShell';
import { Container, Flex, Grid } from '../../components/layout/Layout';
import { Button } from '../../components/actions/Button';
import { Modal } from '../../components/overlay/Modal';
import { FormField } from '../../components/forms/FormField';
import { Alert, Loader } from '../../components/feedback/Feedback';
import { del, get, post, put } from '../../services/api';
import { useToast } from '../../hooks/useToast';
import type { RoleKey } from '../../types/api';

/* ------------------------------------------------------------------ users */
interface U { id: number; username: string; name: string; role: RoleKey; active: boolean; sections: { id: number; name: string }[]; last_login_at: string | null }

export function Users() {
  const qc = useQueryClient(); const toast = useToast();
  const users = useQuery({ queryKey: ['admin-users'], queryFn: () => get<U[]>('/admin/users') });
  const sections = useQuery({ queryKey: ['sections'], queryFn: () => get<{ id: number; name: string }[]>('/masters/sections') });
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ username: '', name: '', role: 'table', password: '', section: '' });
  const [err, setErr] = useState<string>();

  const create = useMutation({
    mutationFn: () => post('/admin/users', { ...f, section_ids: f.section ? [Number(f.section)] : [] }),
    onSuccess: () => { toast('User created.', 'success'); setOpen(false); setF({ username: '', name: '', role: 'table', password: '', section: '' }); void qc.invalidateQueries({ queryKey: ['admin-users'] }); },
    onError: (e) => setErr((e as Error).message),
  });
  const toggle = useMutation({ mutationFn: (u: U) => put(`/admin/users/${u.id}`, { active: !u.active }), onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin-users'] }) });

  return (
    <Page title="Users" actions={<Button variant="primary" onClick={() => { setErr(undefined); setOpen(true); }}>New user</Button>}>
      <Container padded={false}>
        {users.isLoading ? <Loader /> : (
          <table className="dt">
            <thead><tr><th>Username</th><th>Name</th><th>Role</th><th>Section</th><th>Last login</th><th>Status</th><th /></tr></thead>
            <tbody>{users.data?.map((u) => (
              <tr key={u.id}><td className="strong">{u.username}</td><td>{u.name}</td><td>{u.role.toUpperCase()}</td><td>{u.sections.map((s) => s.name).join(', ') || '—'}</td>
                <td>{u.last_login_at ? new Date(u.last_login_at).toLocaleString('en-IN') : 'never'}</td>
                <td><span className={`badge ${u.active ? 'badge--ok' : 'badge--neutral'}`}>{u.active ? 'Active' : 'Disabled'}</span></td>
                <td><Button size="sm" onClick={() => toggle.mutate(u)}>{u.active ? 'Disable' : 'Enable'}</Button></td></tr>
            ))}</tbody>
          </table>
        )}
      </Container>
      <Modal show={open} onClose={() => setOpen(false)} title="New user" footer={<><Button onClick={() => setOpen(false)}>Cancel</Button><Button variant="primary" loading={create.isPending} onClick={() => create.mutate()}>Create</Button></>}>
        <Flex direction="column" gap={12}>
          <Grid columns={2}>
            <FormField label="Username" name="u" value={f.username} onChange={(v) => setF({ ...f, username: v })} required />
            <FormField label="Name" name="n" value={f.name} onChange={(v) => setF({ ...f, name: v })} required />
            <FormField label="Role" name="r" inputType="select" value={f.role} onChange={(v) => setF({ ...f, role: v })} options={['deo', 'table', 'aao', 'sao', 'go', 'admin'].map((r) => ({ value: r, label: r.toUpperCase() }))} />
            <FormField label="Section" name="s" inputType="select" value={f.section} onChange={(v) => setF({ ...f, section: v })} options={(sections.data ?? []).map((s) => ({ value: String(s.id), label: s.name }))} hint="Admins need none." />
          </Grid>
          <FormField label="Initial password" name="p" inputType="password" value={f.password} onChange={(v) => setF({ ...f, password: v })} hint="8+ characters, upper & lower case, a number." required />
          {err && <Alert tone="crit">{err}</Alert>}
        </Flex>
      </Modal>
    </Page>
  );
}

/* ------------------------------------------------------------------ interest rates */
interface RateRow { fy_start: number; label: string; rate: number; changes?: { from_month: number; month_name: string; rate: number }[] }
const CHANGE_MONTHS: [number, string][] = [[5, 'May'], [6, 'June'], [7, 'July'], [8, 'August'], [9, 'September'], [10, 'October'], [11, 'November'], [12, 'December'], [1, 'January'], [2, 'February'], [3, 'March']];

export function Rates() {
  const qc = useQueryClient(); const toast = useToast();
  const q = useQuery({ queryKey: ['rates'], queryFn: () => get<RateRow[]>('/masters/interest-rates') });
  const [fy, setFy] = useState(''); const [rate, setRate] = useState('');
  // mid-year change
  const [cFy, setCFy] = useState(''); const [cMonth, setCMonth] = useState('12'); const [cRate, setCRate] = useState('');
  const saveChange = useMutation({
    mutationFn: () => put('/admin/interest-rate-changes', { fy_start: Number(cFy), from_month: Number(cMonth), rate: Number(cRate) }),
    onSuccess: () => { toast('Rate change saved.', 'success'); setCRate(''); void qc.invalidateQueries({ queryKey: ['rates'] }); },
    onError: (e) => toast((e as Error).message, 'error'),
  });
  const removeChange = useMutation({
    mutationFn: (v: { fy_start: number; from_month: number }) => del('/admin/interest-rate-changes', v),
    onSuccess: () => { toast('Rate change removed.', 'success'); void qc.invalidateQueries({ queryKey: ['rates'] }); },
    onError: (e) => toast((e as Error).message, 'error'),
  });
  const save = useMutation({
    mutationFn: () => put('/admin/interest-rates', { fy_start: Number(fy), rate: Number(rate) }),
    onSuccess: () => { toast('Rate saved.', 'success'); setFy(''); setRate(''); void qc.invalidateQueries({ queryKey: ['rates'] }); },
    onError: (e) => toast((e as Error).message, 'error'),
  });

  return (
    <Page title="Interest rates" subtitle="One notified rate per financial year. A missing year stops the calculation with a clear message instead of silently using 0.">
      <Container title="Add or change a rate">
        <Flex gap={12} align="end" wrap>
          <FormField label="Financial year starts (e.g. 2025)" name="fy" inputMode="numeric" value={fy} onChange={setFy} />
          <FormField label="Rate (% p.a.)" name="rate" inputMode="decimal" value={rate} onChange={setRate} />
          <Button variant="primary" disabled={!/^\d{4}$/.test(fy) || !rate} loading={save.isPending} onClick={() => save.mutate()}>Save</Button>
        </Flex>
      </Container>
      <Container title="Rate changed during the year (optional)">
        <p>Use this only for a year in which the notified rate changed part-way. The rate above stays in force from 1 April; this one applies from the 1st of the chosen month. Interest is worked out month by month and rounded once on the total. The year's 1-April rate must be saved first.</p>
        <Flex gap={12} align="end" wrap>
          <FormField label="Financial year starts (e.g. 2011)" name="cfy" inputMode="numeric" value={cFy} onChange={setCFy} />
          <label>New rate applies from
            <select value={cMonth} onChange={(e) => setCMonth(e.target.value)}>
              {CHANGE_MONTHS.map(([m, n]) => <option key={m} value={m}>{n}</option>)}
            </select>
          </label>
          <FormField label="New rate (% p.a.)" name="crate" inputMode="decimal" value={cRate} onChange={setCRate} />
          <Button variant="primary" disabled={!/^\d{4}$/.test(cFy) || !cRate} loading={saveChange.isPending} onClick={() => saveChange.mutate()}>Save change</Button>
        </Flex>
      </Container>
      <Container padded={false}>
        {q.isLoading ? <Loader /> : (
          <table className="dt"><thead><tr><th>Financial year</th><th className="num">Rate % (from 1 April)</th><th>Changed during the year</th></tr></thead>
            <tbody>{[...(q.data ?? [])].reverse().map((r) => (
              <tr key={r.fy_start}>
                <td>{r.label}</td>
                <td className="num">{r.rate.toFixed(2)}</td>
                <td>{(r.changes ?? []).map((c) => (
                  <span key={c.from_month} style={{ marginRight: 12 }}>
                    {c.rate.toFixed(2)}% from {c.month_name}{' '}
                    <Button variant="ghost" size="sm" onClick={() => removeChange.mutate({ fy_start: r.fy_start, from_month: c.from_month })}>Remove</Button>
                  </span>
                ))}</td>
              </tr>
            ))}</tbody></table>
        )}
      </Container>
    </Page>
  );
}

/* ------------------------------------------------------------------ EGPF import */
interface Batch { id: number; status: string; started_at: string; finished_at: string | null; fetched: number; created: number; skipped: number; failed: number; errors: { application_no?: string; error?: string; fatal?: string }[] | null }

export function Imports() {
  const qc = useQueryClient(); const toast = useToast();
  const q = useQuery({ queryKey: ['imports'], queryFn: () => get<Batch[]>('/admin/imports') });
  const run = useMutation({
    mutationFn: () => post<Batch>('/admin/imports/egpf'),
    onSuccess: (b) => { toast(`Import ${b.status}: ${b.created} new, ${b.skipped} already present, ${b.failed} failed.`, b.failed ? 'error' : 'success'); void qc.invalidateQueries({ queryKey: ['imports'] }); void qc.invalidateQueries({ queryKey: ['dashboard'] }); },
    onError: (e) => toast((e as Error).message, 'error'),
  });

  return (
    <Page title="EGPF import" subtitle="Pulls approved cases straight from EGPF. Re-running is safe: cases already imported are skipped, manual ledger edits are never overwritten."
      actions={<Button variant="primary" loading={run.isPending} onClick={() => run.mutate()}>Import now</Button>}>
      <Container padded={false}>
        {q.isLoading ? <Loader /> : (
          <table className="dt">
            <thead><tr><th>Started</th><th>Status</th><th className="num">Fetched</th><th className="num">New</th><th className="num">Skipped</th><th className="num">Failed</th><th>Errors</th></tr></thead>
            <tbody>{q.data?.map((b) => (
              <tr key={b.id}><td>{new Date(b.started_at).toLocaleString('en-IN')}</td>
                <td><span className={`badge ${b.status === 'done' ? 'badge--ok' : b.status === 'failed' ? 'badge--crit' : 'badge--info'}`}>{b.status}</span></td>
                <td className="num">{b.fetched}</td><td className="num">{b.created}</td><td className="num">{b.skipped}</td><td className="num">{b.failed}</td>
                <td className="small">{b.errors?.slice(0, 3).map((e, i) => <div key={i}>{e.application_no ? `${e.application_no}: ` : ''}{e.error ?? e.fatal}</div>)}{(b.errors?.length ?? 0) > 3 && `…+${(b.errors?.length ?? 0) - 3} more`}</td></tr>
            ))}</tbody>
          </table>
        )}
      </Container>
    </Page>
  );
}
