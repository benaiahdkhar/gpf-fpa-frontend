import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../hooks/useAuth';
import { get } from '../../services/api';
import type { DashboardData, ListType, QueueKey } from '../../types/api';
import { Button } from '../actions/Button';
import { ChangePassword } from '../../features/auth/ChangePassword';

const TYPES: { type: Exclude<ListType, 'all'>; label: string; prefix: string }[] = [
  { type: 'gazetted', label: 'Gazetted', prefix: 'gaz' },
  { type: 'non_gazetted', label: 'Non-Gazetted', prefix: 'non_gaz' },
  { type: 'family', label: 'Family pension / Legal heir', prefix: 'fam' },
];
const QUEUES: { key: QueueKey; label: string }[] = [
  { key: 'fresh', label: 'Fresh' }, { key: 'resubmit', label: 'Resubmitted' }, { key: 'forward', label: 'Forwarded' },
  { key: 'return', label: 'Returned' }, { key: 'approve', label: 'Approved' },
];

export function AppShell() {
  const { user, logout } = useAuth();
  const [pw, setPw] = useState(false);
  // counts refresh every minute and whenever an action invalidates ['dashboard']
  const { data } = useQuery({ queryKey: ['dashboard'], queryFn: () => get<DashboardData>('/dashboard'), refetchInterval: 60_000 });
  if (!user) return null;
  const isAdmin = user.role === 'admin';

  return (
    <div className="shell">
      <aside className="sidebar" aria-label="Main navigation">
        <div className="sidebar__brand">FPA<small>Final Payment Authority</small></div>
        <NavLink className="nav" to="/" end>Dashboard</NavLink>

        {TYPES.map((t) => (
          <div key={t.type}>
            <div className="sidebar__group">{t.label}</div>
            {QUEUES.filter((q) => !(q.key === 'forward' && user.stage === 'go') && !(user.stage === 'deo' && ['resubmit', 'return'].includes(q.key))).map((q) => (
              <NavLink key={q.key} className="nav" to={`/cases/${t.type}/${q.key}`}>
                <span>{user.stage === 'deo' ? ({ fresh: 'To assign', forward: 'Assigned', approve: 'Approved' } as Record<string, string>)[q.key] : q.label}</span>
                <span className="nav__count">{data?.counts[`${t.prefix}_${q.key}`] ?? '–'}</span>
              </NavLink>
            ))}
          </div>
        ))}

        {(user.role === 'sao' || user.role === 'go') && (
          <>
            <div className="sidebar__group">Priority exceptions</div>
            <NavLink className="nav" to="/exceptions"><span>{user.role === 'go' ? 'Requests from SAO' : 'My requests to GO'}</span><span className="nav__count">{data?.exceptions_pending ?? '–'}</span></NavLink>
          </>
        )}
        {user.role !== 'table' && (<><div className="sidebar__group">Monitoring</div><NavLink className="nav" to="/reports/pendency">Pendency report</NavLink></>)}
        {isAdmin && (
          <>
            <div className="sidebar__group">Administration</div>
            <NavLink className="nav" to="/admin/users">Users</NavLink>
            <NavLink className="nav" to="/admin/rates">Interest rates</NavLink>
            <NavLink className="nav" to="/admin/imports">EGPF import</NavLink>
          </>
        )}
        <div className="sidebar__foot">
          <div style={{ color: '#fff', fontWeight: 600 }}>{user.name}</div>
          <div className="small">{user.role_label}{user.sections[0] ? ` · ${user.sections.map((s) => s.name).join(', ')}` : ''}</div>
          <div className="flex" style={{ gap: 6, marginTop: 10 }}>
            <Button size="sm" onClick={() => setPw(true)}>Password</Button>
            <Button size="sm" onClick={() => void logout()}>Sign out</Button>
          </div>
        </div>
      </aside>
      <div className="main">
        <Outlet />
      </div>
      <ChangePassword show={pw} onClose={() => setPw(false)} />
    </div>
  );
}

export function Page({ title, subtitle, actions, children }: { title: string; subtitle?: string; actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <>
      <div className="topbar">
        <div><h1>{title}</h1>{subtitle && <div className="muted small">{subtitle}</div>}</div>
        <div className="flex" style={{ gap: 8 }}>{actions}</div>
      </div>
      <div className="content">{children}</div>
    </>
  );
}
