import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Page } from '../../components/layout/AppShell';
import { Container, Flex } from '../../components/layout/Layout';
import { AgeingBadge, StageBadge } from '../../components/data-display/Badges';
import { Alert, Loader } from '../../components/feedback/Feedback';
import { useAuth } from '../../hooks/useAuth';
import { get } from '../../services/api';
import { fmtDateTime } from '../../utils/format';
import type { DashboardData, QueueKey } from '../../types/api';

const GROUPS = [
  { type: 'gazetted', label: 'Gazetted', prefix: 'gaz' },
  { type: 'non_gazetted', label: 'Non-Gazetted', prefix: 'non_gaz' },
  { type: 'family', label: 'Family pension / Legal heir', prefix: 'fam' },
] as const;
const QUEUES: { key: QueueKey; label: string }[] = [
  { key: 'fresh', label: 'Fresh' }, { key: 'resubmit', label: 'Resubmitted' }, { key: 'forward', label: 'Forwarded' },
  { key: 'return', label: 'Returned' }, { key: 'approve', label: 'Approved' },
];

const labelFor = (stage: string | null, key: QueueKey, fallback: string) =>
  stage === 'deo' ? ({ fresh: 'To assign', forward: 'Assigned', approve: 'Approved' } as Record<string, string>)[key] ?? fallback
  : key === 'return' ? 'Returned' : fallback;

export function Dashboard() {
  const { user } = useAuth();
  const nav = useNavigate();
  const { data, isLoading } = useQuery({ queryKey: ['dashboard'], queryFn: () => get<DashboardData>('/dashboard'), refetchInterval: 60_000 });
  if (!user) return null;
  if (isLoading || !data) return <Page title="Dashboard"><Loader /></Page>;

  const a = data.ageing;
  const total = Math.max(1, a.pending_total);
  const blocksToday = a.imported_today > 0 && (user.stage === 'sao' || user.stage === 'go');

  return (
    <Page title="Dashboard" subtitle={`${user.role_label} · ${user.sections.map((s) => s.name).join(', ') || 'all sections'}`}>
      {blocksToday && <Alert tone="info" title={`${a.imported_today} case(s) were imported today`}>They can be worked on, but cannot be {user.stage === 'go' ? 'approved' : 'forwarded'} before tomorrow.</Alert>}

      {data.exceptions_pending > 0 && (
        <Alert tone="warn" title={user.role === 'go' ? `${data.exceptions_pending} request(s) from SAO need your decision` : `${data.exceptions_pending} of your request(s) are waiting for GO`}>
          <Link to="/exceptions">Open</Link>
        </Alert>
      )}

      {user.stage && (
        <Container title="Waiting with you">
          <Flex gap={28} wrap align="center">
            <div className="stat"><span className="stat__l">Pending now</span><span className="stat__v">{a.pending_total}</span></div>
            <div style={{ flex: '1 1 320px' }}>
              <div style={{ display: 'flex', height: 12, borderRadius: 6, overflow: 'hidden', background: 'var(--line)' }} role="img"
                aria-label={`${a.ok} on time, ${a.warn} ageing, ${a.critical} critical`}>
                <div style={{ width: `${(a.ok / total) * 100}%`, background: 'var(--ok)' }} />
                <div style={{ width: `${(a.warn / total) * 100}%`, background: '#f59e0b' }} />
                <div style={{ width: `${(a.critical / total) * 100}%`, background: 'var(--crit)' }} />
              </div>
              <Flex gap={16} wrap style={{ marginTop: 8 }}>
                <span className="small"><span className="dot" style={{ background: 'var(--ok)' }} /> under {a.warn_days} days: <b>{a.ok}</b></span>
                <span className="small"><span className="dot" style={{ background: '#f59e0b' }} /> {a.warn_days}–{a.critical_days - 1} days: <b>{a.warn}</b></span>
                <span className="small"><span className="dot" style={{ background: 'var(--crit)' }} /> {a.critical_days}+ days: <b>{a.critical}</b></span>
              </Flex>
            </div>
          </Flex>
        </Container>
      )}

      {data.oldest_pending.length > 0 && (
        <Container title="Deal with these first (earliest assigned = highest priority)" padded={false}>
          <table className="dt">
            <thead><tr><th>Case</th><th>Subscriber</th><th>Stage</th><th>Assigned</th><th>In this stage</th></tr></thead>
            <tbody>
              {data.oldest_pending.map((c) => (
                <tr key={c.id} className="clickable" onClick={() => nav(`/case/${c.id}`)}>
                  <td><Link to={`/case/${c.id}`} onClick={(e) => e.stopPropagation()}>{c.case_no}</Link></td>
                  <td>{c.name}<div className="muted small">{c.gpf_number}</div></td>
                  <td><StageBadge stage={c.current_stage} /></td>
                  <td>{fmtDateTime(c.assigned_at ?? c.imported_at)}</td>
                  <td><AgeingBadge days={c.days_in_stage} level={c.ageing_level} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Container>
      )}

      {GROUPS.map((g) => (
        <section key={g.type} aria-label={g.label}>
          <h2 style={{ marginBottom: 10 }}>{g.label}</h2>
          <div className="kpis">
            {QUEUES.filter((q) => !(q.key === 'forward' && user.stage === 'go') && !(user.stage === 'deo' && ['resubmit', 'return'].includes(q.key))).map((q) => (
              <Link key={q.key} to={`/cases/${g.type}/${q.key}`} className={`kpi g-${q.key}`}>
                <span className="kpi__n">{data.counts[`${g.prefix}_${q.key}`] ?? 0}</span>
                <span className="kpi__l">{labelFor(user.stage, q.key, q.label)}</span>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </Page>
  );
}
