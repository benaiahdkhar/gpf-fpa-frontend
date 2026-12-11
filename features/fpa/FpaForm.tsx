import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Container, Grid, GridItem, Flex } from '../../components/layout/Layout';
import { FormField } from '../../components/forms/FormField';
import { Button } from '../../components/actions/Button';
import { Alert } from '../../components/feedback/Feedback';
import { ApiError, get, put } from '../../services/api';
import { useToast } from '../../hooks/useToast';
import type { CaseDetail, FpaDetails } from '../../types/api';

interface TrRow { code: string; name: string }
interface DdoRow { id: number; ddo_code: string; name: string }

const empty: FpaDetails = { phone_no: '', nominee: '', reference_no: '', reference_date: '', treasury_code: null, ddo_code: null, address: '', gender: null, payment_mode: '0', payment_type: null, final_amount: null, amount_to_be_paid: null, remark: '' };

export function FpaForm({ detail }: { detail: CaseDetail }) {
  const c = detail.case;
  const editable = detail.permissions.can_edit;
  const qc = useQueryClient();
  const toast = useToast();
  const [f, setF] = useState<FpaDetails>({ ...empty, ...(detail.details ?? {}), reference_date: detail.details?.reference_date?.slice(0, 10) ?? '' });
  const [name, setName] = useState(detail.employee.name);
  const [dor, setDor] = useState(detail.employee.dor?.slice(0, 10) ?? '');
  const [dod, setDod] = useState(detail.employee.dod?.slice(0, 10) ?? '');
  const [labels, setLabels] = useState({ treasury: detail.lookups.treasury ?? undefined, ddo: detail.lookups.ddo ?? undefined });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [top, setTop] = useState<string>();
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof FpaDetails>(k: K, v: FpaDetails[K]) => setF((x) => ({ ...x, [k]: v }));
  const isLa = c.category === 'la', isGa = c.category === 'ga';
  const over = f.amount_to_be_paid && f.final_amount && Number(f.amount_to_be_paid) > Number(f.final_amount);

  const save = async () => {
    setBusy(true); setErrs({}); setTop(undefined);
    try {
      await put(`/cases/${c.id}/fpa`, { name, dor: dor || null, dod: dod || null, ...f, amount_to_be_paid: f.amount_to_be_paid === '' ? null : f.amount_to_be_paid });
      toast('FPA details saved.', 'success');
      await qc.invalidateQueries({ queryKey: ['case', c.id] }); void qc.invalidateQueries({ queryKey: ['timeline', c.id] });
    } catch (e) {
      const x = e as ApiError;
      const fe = x.body.errors; if (fe) setErrs(Object.fromEntries(Object.entries(fe).map(([k, v]) => [k, v[0]])));
      setTop(x.message);
    } finally { setBusy(false); }
  };

  return (
    <Flex direction="column" gap={16}>
      {!editable && <Alert tone="info">Read-only: only the assigned Table user can edit these details while the case is at Table.</Alert>}
      {top && <Alert tone="crit">{top}</Alert>}
      <Container title="Subscriber & payee">
        <Grid minColWidth={240}>
          <FormField label="Name" name="name" value={name} onChange={setName} readOnly={!editable} required errorMsg={errs.name} />
          <FormField label={isLa ? 'Date of death' : 'Date of retirement'} name={isLa ? 'dod' : 'dor'} inputType="date" value={isLa ? dod : dor} onChange={isLa ? setDod : setDor} readOnly={!editable} required errorMsg={errs[isLa ? 'dod' : 'dor']} />
          <FormField label="Gender (for salutation)" name="gender" inputType="select" value={f.gender} onChange={(v) => set('gender', (v || null) as FpaDetails['gender'])} readOnly={!editable} required errorMsg={errs.gender}
            options={[{ value: 'M', label: 'Male (Shri)' }, { value: 'F', label: 'Female (Smti)' }, { value: 'L', label: 'Not specified' }]} />
          <FormField label="Phone" name="phone_no" value={f.phone_no} onChange={(v) => set('phone_no', v)} readOnly={!editable} inputMode="numeric" errorMsg={errs.phone_no} />
          {isLa && <FormField label="Nominee / legal heir" name="nominee" value={f.nominee} onChange={(v) => set('nominee', v)} readOnly={!editable} required errorMsg={errs.nominee} />}
          <GridItem span="full"><FormField label="Address" name="address" inputType="textarea" rows={2} value={f.address} onChange={(v) => set('address', v)} readOnly={!editable} errorMsg={errs.address} /></GridItem>
        </Grid>
      </Container>

      <Container title="Office reference, treasury & payment">
        <Grid minColWidth={240}>
          <FormField label="Reference number" name="reference_no" value={f.reference_no} onChange={(v) => set('reference_no', v)} readOnly={!editable} required errorMsg={errs.reference_no} />
          <FormField label="Reference date" name="reference_date" inputType="date" value={f.reference_date} onChange={(v) => set('reference_date', v)} readOnly={!editable} required errorMsg={errs.reference_date} />
          <FormField label="Treasury" name="treasury_code" inputType="search-select" required readOnly={!editable} errorMsg={errs.treasury_code}
            value={f.treasury_code} selectedLabel={labels.treasury} queryKey={['treasuries']}
            fetchPage={(search, page) => get<{ data: TrRow[]; total: number }>('/masters/treasuries', { search, page })}
            toOption={(t: TrRow) => ({ value: t.code, label: t.name })}
            onChange={(v, o) => { setF((x) => ({ ...x, treasury_code: v, ddo_code: null })); setLabels({ treasury: o.label, ddo: undefined }); }} />
          <FormField label={isGa ? 'DDO (not needed for gazetted)' : 'DDO'} name="ddo_code" inputType="search-select" required={!isGa} readOnly={!editable || !f.treasury_code} errorMsg={errs.ddo_code}
            value={f.ddo_code} selectedLabel={labels.ddo} queryKey={['ddos', f.treasury_code]} placeholder={f.treasury_code ? 'Select DDO…' : 'Choose a treasury first'}
            fetchPage={(search, page) => get<{ data: DdoRow[]; total: number }>('/masters/ddos', { search, page, treasury: f.treasury_code })}
            toOption={(d: DdoRow) => ({ value: d.ddo_code, label: d.name })} onChange={(v, o) => { set('ddo_code', v); setLabels((l) => ({ ...l, ddo: o.label })); }} />
          <FormField label="Payment mode" name="payment_mode" inputType="select" value={f.payment_mode} onChange={(v) => set('payment_mode', (v || '0') as '0' | '1')} readOnly={!editable} options={[{ value: '0', label: 'Through treasury' }, { value: '1', label: 'By cheque' }]} errorMsg={errs.payment_mode} />
          <FormField label="Payment type" name="payment_type" inputType="select" value={f.payment_type} onChange={(v) => set('payment_type', (v || null) as FpaDetails['payment_type'])} readOnly={!editable} required errorMsg={errs.payment_type}
            options={[{ value: 'en', label: 'Entire balance' }, { value: 'av', label: 'Available balance' }, { value: 're', label: 'Residual balance' }]} />
        </Grid>
      </Container>

      <Container title="Amount">
        <Grid minColWidth={240}>
          <FormField label="Computed closing balance" name="final_amount" value={f.final_amount ? Number(f.final_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 }) : 'Save the worksheet first'} onChange={() => undefined} readOnly hint="From the worksheet – not typed by hand." />
          <FormField label="Amount to be paid" name="amount_to_be_paid" inputMode="decimal" value={f.amount_to_be_paid} onChange={(v) => set('amount_to_be_paid', v)} readOnly={!editable}
            hint="Defaults to the closing balance. It can be lower (e.g. available/residual) but never higher." errorMsg={over ? 'Cannot exceed the computed closing balance.' : errs.amount_to_be_paid} />
          <GridItem span="full"><FormField label="Remark" name="remark" inputType="textarea" rows={2} value={f.remark} onChange={(v) => set('remark', v)} readOnly={!editable} /></GridItem>
        </Grid>
      </Container>

      {editable && <div><Button variant="primary" loading={busy} disabled={!!over} onClick={() => void save()}>Save FPA details</Button></div>}
    </Flex>
  );
}
