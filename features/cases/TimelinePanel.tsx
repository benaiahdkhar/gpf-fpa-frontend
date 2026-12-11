import type { TimelineData } from '../../types/api';
import { STAGE_COLOR, STAGE_LABEL } from '../../components/data-display/Badges';
import { fmtDateTime } from '../../utils/format';

const TEXT: Record<string, string> = {
  imported: 'Imported from EGPF', assigned: 'Assigned to Table', reassigned: 'Reassigned', forwarded: 'Forwarded', returned: 'Returned', approved: 'Final approval',
  revised: 'Re-opened for revision', worksheet_saved: 'Worksheet saved', fpa_saved: 'FPA details saved', fpa_generated: 'FPA generated', fpa_signed: 'Signed FPA uploaded', note_added: 'Reason / note added', exception_requested: 'SAO asked GO to approve moving ahead', exception_approved: 'GO allowed moving ahead', exception_rejected: 'GO did not allow moving ahead',
};

export function TimelinePanel({ t }: { t: TimelineData }) {
  const when = (iso: string) => fmtDateTime(iso);
  // worksheet saves are noisy: show them collapsed into the item they belong to
  const events = t.events;

  return (
    <ol className="tl" aria-label="Case history">
      {events.map((e) => {
        const stage = e.to_stage ?? e.from_stage;
        return (
          <li key={e.id} className="tl__item" style={{ ['--c' as string]: stage ? STAGE_COLOR[stage] : 'var(--muted)' }}>
            <div>
              <span className="strong">{TEXT[e.action] ?? e.action}</span>
              {e.from_stage && e.to_stage && e.from_stage !== e.to_stage && <> · {STAGE_LABEL[e.from_stage]} → {STAGE_LABEL[e.to_stage]}</>}
              {e.to_user && e.action !== 'approved' && <span className="muted"> ({e.to_user})</span>}
            </div>
            <div className="small muted">
              {when(e.at)}{e.by && <> · by {e.by}</>}
              {e.days_in_from_stage !== null && e.from_stage && ['forwarded', 'returned'].includes(e.action) && <> · {e.days_in_from_stage}d at {STAGE_LABEL[e.from_stage]}</>}
              {e.revision > 1 && <> · revision {e.revision}</>}
            </div>
            {e.action === 'worksheet_saved' && e.meta && <div className="small muted">Closing balance ₹{Number(e.meta.closing ?? 0).toLocaleString('en-IN')}{e.meta.complete === false && ' (incomplete)'}</div>}
            {e.action === 'fpa_generated' && e.meta && <div className="small muted">FP-{String(e.meta.fp_number)}</div>}
            {e.remarks && <div className="tl__quote">{e.remarks}</div>}
            {typeof e.meta?.skipped_count === 'number' && (
              <div className="tl__quote" style={{ borderLeftColor: 'var(--warn)', background: 'var(--warn-bg)' }}>
                <span className="strong">Pushed ahead of {String(e.meta.skipped_count)} older case(s).</span>{e.override_reason ? <> Reason: {e.override_reason}</> : ' Reason not given at the time.'}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
