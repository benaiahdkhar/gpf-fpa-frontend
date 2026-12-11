import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Page } from '../../components/layout/AppShell';
import { Container, Grid } from '../../components/layout/Layout';
import { Loader, Alert } from '../../components/feedback/Feedback';
import { AgeingBadge, PushedBadge, StageBadge, StatusBadge } from '../../components/data-display/Badges';
import { get } from '../../services/api';
import type { CaseDetail, TimelineData } from '../../types/api';
import { ActionPanel } from './ActionPanel';
import { AssignPanel } from './AssignPanel';
import { StageLadder } from './StageLadder';
import { StagePipeline } from './StagePipeline';
import { TimelinePanel } from './TimelinePanel';
import { WorksheetPage } from '../worksheet/WorksheetPage';
import { FpaForm } from '../fpa/FpaForm';
import { FpaDocuments } from '../fpa/FpaDocuments';
import { useAuth } from '../../hooks/useAuth';

type Tab = 'overview' | 'worksheet' | 'fpa' | 'history';

export function CaseDetailPage() {
  const id = Number(useParams().id);
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>('overview');
  const d = useQuery({ queryKey: ['case', id], queryFn: () => get<CaseDetail>(`/cases/${id}`) });
  const t = useQuery({ queryKey: ['timeline', id], queryFn: () => get<TimelineData>(`/cases/${id}/timeline`) });

  if (d.isLoading || t.isLoading) return <Page title="Case"><Loader /></Page>;
  if (d.isError || !d.data) return <Page title="Case"><Alert tone="crit">{(d.error as Error)?.message ?? 'Could not load this case.'}</Alert></Page>;
  const c = d.data.case;
  const tabs: [Tab, string][] = [['overview', 'Overview'], ['worksheet', 'Worksheet'], ['fpa', 'FPA details'], ['history', 'Stage ladder & history']];

  return (
    <Page title={c.name} subtitle={`${c.gpf_number} · ${c.case_no} · ${c.section}`} actions={<><AssignPanel detail={d.data} /><ActionPanel detail={d.data} /></>}>
      <Container>
        <div className="flex" style={{ gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 14 }}>
          <StageBadge stage={c.current_stage} /><StatusBadge status={c.status} returned={c.return_count} />
          {c.status !== 'approved' && <AgeingBadge days={c.days_in_stage} level={c.ageing_level} />}
          {c.imported_today && <span className="badge badge--info">imported today</span>}
          {c.pushed_ahead && <PushedBadge />}
          {c.revision > 1 && <span className="badge badge--neutral">revision {c.revision}</span>}
          {c.held_by && <span className="muted small">with {c.held_by}</span>}
        </div>
        {t.data && <StagePipeline t={t.data} />}
      </Container>

      <div className="tabs" role="tablist">
        {tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={`tab ${tab === k ? 'tab--on' : ''}`} onClick={() => setTab(k)}>{l}</button>)}
      </div>

      {tab === 'overview' && (
        <Grid columns="minmax(0,1fr) minmax(0,1fr)" gap={20}>
          <Container title="Subscriber">
            <dl className="kv">
              <dt>Name</dt><dd>{d.data.employee.name}</dd>
              <dt>GPF account</dt><dd>{c.gpf_number}</dd>
              <dt>Category</dt><dd>{{ ga: 'Gazetted', ng: 'Non-Gazetted', la: 'Legal heir / family' }[c.category]}</dd>
              <dt>Date of retirement</dt><dd>{d.data.employee.dor ?? '—'}</dd>
              <dt>Date of death</dt><dd>{d.data.employee.dod ?? '—'}</dd>
              <dt>EGPF application</dt><dd>{c.egpf_application_no ?? '—'}</dd>
              <dt>Computed closing</dt><dd>{c.final_amount ? `₹ ${Number(c.final_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : 'not yet calculated'}</dd>
            </dl>
          </Container>
          <Container title="Latest activity">{t.data && <TimelinePanel t={{ ...t.data, events: t.data.events.slice(-4) }} />}</Container>
          {c.status === 'approved' && (user?.role === 'go' || user?.role === 'admin') && t.data && <div style={{ gridColumn: '1 / -1' }}><FpaDocuments detail={d.data} timeline={t.data} /></div>}
        </Grid>
      )}
      {tab === 'worksheet' && <WorksheetPage caseId={id} canEdit={d.data.permissions.can_edit} />}
      {tab === 'fpa' && <FpaForm detail={d.data} />}
      {tab === 'history' && t.data && (<><Container title="Who held it, and for how long" padded={false}><StageLadder t={t.data} caseId={id} /></Container><Container title="Complete event log"><TimelinePanel t={t.data} /></Container></>)}
    </Page>
  );
}
