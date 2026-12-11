import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Page } from '../../components/layout/AppShell';
import { Container } from '../../components/layout/Layout';
import { DataTable, type Column } from '../../components/data-display/DataTable';
import { AgeingBadge, PushedBadge, StageBadge, StatusBadge } from '../../components/data-display/Badges';
import { useDebounce } from '../../hooks/useDebounce';
import { useAuth } from '../../hooks/useAuth';
import { get } from '../../services/api';
import { fmtDateTime } from '../../utils/format';
import type { CaseRow, ListType, Paged, QueueKey } from '../../types/api';

const TYPE_LABEL: Record<string, string> = { gazetted: 'Gazetted', non_gazetted: 'Non-Gazetted', family: 'Family pension / Legal heir', all: 'All' };
const QUEUE_LABEL: Record<QueueKey, string> = { fresh: 'Fresh cases', resubmit: 'Resubmitted cases', forward: 'Forwarded cases', return: 'Returned cases', approve: 'Approved cases' };

export function CaseList() {
  const { type = 'all', queue = 'fresh' } = useParams<{ type: ListType; queue: QueueKey }>();
  const nav = useNavigate();
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const dSearch = useDebounce(search, 350);
  const [ctx, setCtx] = useState(`${type}/${queue}`);
  if (ctx !== `${type}/${queue}`) { setCtx(`${type}/${queue}`); setPage(1); }   // new list ⇒ back to page 1

  const q = useQuery({
    queryKey: ['cases', type, queue, page, size, dSearch, from, to],
    queryFn: () => get<Paged<CaseRow>>(`/cases/${type}/${queue}`, { page, per_page: size, search: dSearch || undefined, from_date: from || undefined, to_date: to || undefined }),
    placeholderData: keepPreviousData,
  });

  const cols: Column<CaseRow>[] = [
    { key: 'case', header: 'Case no.', render: (r) => <span className="strong">{r.case_no}</span> },
    { key: 'gpf', header: 'GPF no.', render: (r) => r.gpf_number },
    { key: 'name', header: 'Subscriber', render: (r) => <>{r.name}{r.imported_today && <span className="badge badge--info" style={{ marginLeft: 6 }}>imported today</span>}{r.pushed_ahead && <span style={{ marginLeft: 6 }}><PushedBadge /></span>}</> },
    { key: 'stage', header: 'With', render: (r) => <><StageBadge stage={r.current_stage} /><div className="muted small">{r.held_by}</div></> },
    { key: 'imported', header: 'Imported', render: (r) => fmtDateTime(r.imported_at) },
    { key: 'assigned', header: 'Assigned to Table', render: (r) => (r.assigned_at ? fmtDateTime(r.assigned_at) : <span className="muted">not assigned</span>) },
    { key: 'days', header: 'Days here', render: (r) => <AgeingBadge days={r.days_in_stage} level={r.ageing_level} /> },
    { key: 'total', header: 'Total days', className: 'num', render: (r) => r.days_total },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} returned={r.return_count} /> },
  ];

  return (
    <Page title={QUEUE_LABEL[queue]} subtitle={`${TYPE_LABEL[type]} · ${user?.stage === 'deo' ? 'oldest import first' : 'oldest assigned first (highest priority)'}`}>
      <Container padded={false}>
        <DataTable<CaseRow>
          columns={cols} data={q.data?.data ?? []} rowKey={(r) => r.id} isLoading={q.isLoading} isError={q.isError} onRetry={() => void q.refetch()}
          total={q.data?.meta.total ?? 0} page={page} pageSize={size} onPage={setPage} onPageSize={(n) => { setSize(n); setPage(1); }}
          search={search} onSearch={(s) => { setSearch(s); setPage(1); }}
          onRowClick={(r) => nav(`/case/${r.id}`)}
          rowClass={(r) => (r.ageing_level === 'critical' ? 'crit-row' : undefined)}
          empty={user?.stage === 'deo' && queue === 'fresh' ? 'Nothing waiting to be assigned.' : queue === 'fresh' ? 'No new cases assigned to you.' : 'No cases in this list.'}
          filters={<>
            <div className="field"><label className="field__label" htmlFor="df">Assigned from</label><input id="df" type="date" className="input" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} /></div>
            <div className="field"><label className="field__label" htmlFor="dt">to</label><input id="dt" type="date" className="input" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} /></div>
          </>}
        />
      </Container>
    </Page>
  );
}
