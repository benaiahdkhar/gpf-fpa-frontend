import type { CaseRow, StageKey } from '../../types/api';

export const STAGE_COLOR: Record<StageKey, string> = { deo: 'var(--st-deo)', table: 'var(--st-table)', aao: 'var(--st-aao)', sao: 'var(--st-sao)', go: 'var(--st-go)' };
export const STAGE_LABEL: Record<StageKey, string> = { deo: 'DEO', table: 'Table', aao: 'AAO', sao: 'SAO', go: 'GO' };
export const STAGES: StageKey[] = ['deo', 'table', 'aao', 'sao', 'go'];

export function StageBadge({ stage }: { stage: StageKey }) {
  return <span className="badge badge--neutral"><span className="dot" style={{ background: STAGE_COLOR[stage] }} />{STAGE_LABEL[stage]}</span>;
}

export function PushedBadge() {
  return <span className="badge badge--warn" title="Moved ahead of an older pending case">pushed ahead</span>;
}

export function StatusBadge({ status, returned }: { status: CaseRow['status']; returned?: number }) {
  if (status === 'approved') return <span className="badge badge--ok">Approved</span>;
  if (status === 'returned') return <span className="badge badge--warn">Returned</span>;
  return <span className="badge badge--info">{returned ? `Open · resubmitted` : 'Open'}</span>;
}

/** "N days here" – colour follows the configured warn/critical thresholds. */
export function AgeingBadge({ days, level }: { days: number; level: CaseRow['ageing_level'] }) {
  if (level === 'done') return <span className="badge badge--ok">{days}d total</span>;
  const cls = level === 'critical' ? 'badge--crit' : level === 'warn' ? 'badge--warn' : 'badge--ok';
  return <span className={`badge ${cls}`} title="Calendar days in the current stage">{days} {days === 1 ? 'day' : 'days'}</span>;
}
