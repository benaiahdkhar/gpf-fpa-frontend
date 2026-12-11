import type { StageKey, TimelineData } from '../../types/api';
import { STAGES, STAGE_COLOR, STAGE_LABEL } from '../../components/data-display/Badges';
import { fmtDateTime } from '../../utils/format';

/** "Days pending at Table / AAO / SAO / GO and overall" – the figure GO asked to see on every case. */
export function StagePipeline({ t }: { t: TimelineData }) {
  const current = t.case.status === 'approved' ? null : t.case.current_stage;
  const fmt = fmtDateTime;

  return (
    <div>
      <div className="pipe" role="list" aria-label="Days spent at each stage">
        {STAGES.map((s: StageKey) => {
          const v = t.ageing.by_stage[s];
          const seg = t.ageing.segments.filter((x) => x.stage === s);
          const isCur = current === s;
          return (
            <div key={s} role="listitem" className={`pipe__step ${isCur ? 'pipe__step--current' : ''}`} style={{ ['--c' as string]: STAGE_COLOR[s] }}>
              <div className="pipe__name">{STAGE_LABEL[s]}</div>
              <div className="pipe__days">{v.days}<span className="small muted"> {v.days === 1 ? 'day' : 'days'}</span></div>
              <div className="pipe__sub">{isCur ? 'here now' : seg.length ? `${seg.length} visit${seg.length > 1 ? 's' : ''}` : 'not reached'}</div>
            </div>
          );
        })}
      </div>
      <div className="small muted" style={{ marginTop: 8 }}>
        {t.case.imported_at && <>Imported {fmt(t.case.imported_at)} · </>}{t.case.assigned_at ? <>assigned to Table {fmt(t.case.assigned_at)} · </> : <>not yet assigned · </>}
        <b style={{ color: 'var(--ink)' }}>{t.ageing.total_days} {t.ageing.total_days === 1 ? 'day' : 'days'} overall</b>{t.case.approved_at && <> · approved {fmt(t.case.approved_at)}</>}
      </div>
    </div>
  );
}
