import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ensureCsrf, get, post } from '../services/api';
import type { User } from '../types/api';

interface AuthCtx { user: User | null; loading: boolean; login: (u: string, p: string) => Promise<void>; logout: () => Promise<void> }
const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const qc = useQueryClient();

  useEffect(() => {
    get<{ user: User }>('/auth/me').then((r) => setUser(r.user)).catch(() => setUser(null)).finally(() => setLoading(false));
    const out = () => { setUser(null); qc.clear(); };
    window.addEventListener('fpa:unauthenticated', out);
    return () => window.removeEventListener('fpa:unauthenticated', out);
  }, [qc]);

  const login = useCallback(async (username: string, password: string) => {
    await ensureCsrf();
    const r = await post<{ user: User }>('/auth/login', { username, password });
    setUser(r.user);
  }, []);

  const logout = useCallback(async () => { await post('/auth/logout'); setUser(null); qc.clear(); }, [qc]);

  const value = useMemo(() => ({ user, loading, login, logout }), [user, loading, login, logout]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth outside AuthProvider');
  return c;
}
