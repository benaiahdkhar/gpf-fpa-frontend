import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Page } from '../../components/layout/AppShell';
import { Container } from '../../components/layout/Layout';
import { Loader } from '../../components/feedback/Feedback';
import { StageBadge } from '../../components/data-display/Badges';
import { get } from '../../services/api';
import type { StageKey } from '../../types/api';

interface Report {
  total_open: number;
  by_stage: { stage: StageKey; label: string; pending: number; avg_days: number; max_days: number; over_warn: number; over_critical: number }[];
  oldest: { id: number; case_no: string; gpf_number: string; name: string; stage: StageKey; assigned_at: string; days_in_stage: number; days_total: number }[];
}

export function Pendency() {
  const q = useQuery({ queryKey: ['pendency'], queryFn: () => get<Report>('/reports/pendency') });
  if (q.isLoading || !q.data) return <Page title="Pendency report"><Loader /></Page>;

  return (
    <Page title="Pendency report" subtitle={`${q.data.total_open} case(s) not yet finally approved`}>
      <Container title="Pending by stage" padded={false}>
        <table className="dt">
          <thead><tr><th>Stage</th><th className="num">Pending</th><th className="num">Average days</th><th className="num">Longest</th><th className="num">Ageing</th><th className="num">Critical</th></tr></thead>
          <tbody>{q.data.by_stage.map((r) => (
            <tr key={r.stage}><td><StageBadge stage={r.stage} /></td><td className="num strong">{r.pending}</td><td className="num">{r.avg_days}</td><td className="num">{r.max_days}</td>
              <td className="num">{r.over_warn}</td><td className="num" style={{ color: r.over_critical ? 'var(--crit)' : undefined }}>{r.over_critical}</td></tr>
          ))}</tbody>
        </table>
      </Container>
      <Container title="Longest-waiting cases (by assignment date)" padded={false}>
        <table className="dt">
          <thead><tr><th>Case</th><th>Subscriber</th><th>With</th><th>Assigned</th><th className="num">Days in stage</th><th className="num">Total days</th></tr></thead>
          <tbody>{q.data.oldest.map((r) => (
            <tr key={r.id}><td><Link to={`/case/${r.id}`}>{r.case_no}</Link></td><td>{r.name}<div className="muted small">{r.gpf_number}</div></td><td><StageBadge stage={r.stage} /></td>
              <td>{new Date(r.assigned_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</td><td className="num">{r.days_in_stage}</td><td className="num">{r.days_total}</td></tr>
          ))}</tbody>
        </table>
      </Container>
    </Page>
  );
}
