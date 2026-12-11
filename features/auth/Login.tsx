import { useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { Button } from '../../components/actions/Button';
import { FormField } from '../../components/forms/FormField';

export function Login() {
  const { user, login } = useAuth();
  const [username, setU] = useState('');
  const [password, setP] = useState('');
  const [err, setErr] = useState<string>();
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to="/" replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErr(undefined);
    try { await login(username.trim(), password); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };

  return (
    <div className="login">
      <form className="login__card" onSubmit={submit}>
        <div><h1>FPA</h1><div className="muted">Final Payment Authority · sign in</div></div>
        <FormField label="Username" name="username" value={username} onChange={setU} required />
        <FormField label="Password" name="password" inputType="password" value={password} onChange={setP} required errorMsg={err} />
        <Button type="submit" variant="primary" loading={busy} disabled={!username || !password}>Sign in</Button>
      </form>
    </div>
  );
}
