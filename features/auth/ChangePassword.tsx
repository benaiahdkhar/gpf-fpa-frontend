import { useState } from 'react';
import { Modal } from '../../components/overlay/Modal';
import { Button } from '../../components/actions/Button';
import { FormField } from '../../components/forms/FormField';
import { post } from '../../services/api';
import { useToast } from '../../hooks/useToast';

export function ChangePassword({ show, onClose }: { show: boolean; onClose: () => void }) {
  const [cur, setCur] = useState(''); const [pw, setPw] = useState(''); const [pw2, setPw2] = useState('');
  const [err, setErr] = useState<string>(); const [busy, setBusy] = useState(false);
  const toast = useToast();
  const mismatch = pw2 !== '' && pw !== pw2;

  const save = async () => {
    setBusy(true); setErr(undefined);
    try {
      await post('/auth/change-password', { current_password: cur, password: pw, password_confirmation: pw2 });
      toast('Password changed.', 'success'); setCur(''); setPw(''); setPw2(''); onClose();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <Modal show={show} onClose={onClose} title="Change password" size="sm"
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} disabled={!cur || pw.length < 8 || mismatch || !pw2} onClick={() => void save()}>Save</Button></>}>
      <div className="flex" style={{ flexDirection: 'column', gap: 12 }}>
        <FormField label="Current password" name="cur" inputType="password" value={cur} onChange={setCur} />
        <FormField label="New password" name="new" inputType="password" value={pw} onChange={setPw} hint="At least 8 characters with upper-case, lower-case and a number." />
        <FormField label="Confirm new password" name="new2" inputType="password" value={pw2} onChange={setPw2} errorMsg={mismatch ? 'Passwords do not match.' : err} />
      </div>
    </Modal>
  );
}
