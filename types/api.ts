export type RoleKey = 'deo' | 'table' | 'aao' | 'sao' | 'go' | 'admin';
export type StageKey = 'deo' | 'table' | 'aao' | 'sao' | 'go';
export type QueueKey = 'fresh' | 'resubmit' | 'forward' | 'return' | 'approve';
export type ListType = 'gazetted' | 'non_gazetted' | 'family' | 'all';

export interface User {
  id: number; name: string; username: string; role: RoleKey; role_label: string; stage: StageKey | null;
  sections: { id: number; name: string }[]; can_forward: boolean; can_approve: boolean; can_return: boolean; can_assign: boolean;
}

export interface CaseRow {
  id: number; case_no: string; gpf_series: string; gpf_acc_no: number; gpf_number: string; name: string;
  category: 'ga' | 'ng' | 'la'; list_type: ListType; section: string; current_stage: StageKey; stage_label: string;
  status: 'open' | 'returned' | 'approved'; held_by: string | null; held_by_id: number | null; egpf_application_no: string | null;
  imported_at: string | null; imported_today: boolean; assigned_at: string | null; pushed_ahead: boolean; stage_entered_at: string;
  days_in_stage: number; days_total: number; ageing_level: 'ok' | 'warn' | 'critical' | 'done';
  return_count: number; resubmitted: boolean; returned_by_stage: StageKey | null; revision: number; final_amount: string | null;
}

export interface Paged<T> { data: T[]; meta: { total: number; per_page: number; current_page: number; last_page: number }; }

export interface Recipient { id: number; name: string; open_cases: number }
export interface ExceptionInfo { id: number; status: 'pending' | 'approved' | 'rejected'; reason: string; decision_reason: string | null }
export interface Preflight {
  allowed: boolean; blockers: { code: string; message: string }[]; warnings: { code: string; message: string }[];
  older_pending: { id: number; case_no: string; name: string; gpf_number: string; assigned_at: string | null; days_in_stage: number }[];
  older_pending_total: number;
  /** Table / AAO / GO: warn, then proceed by acknowledging */
  requires_ack: boolean;
  /** SAO: cannot proceed alone – needs GO's approval */
  requires_exception: boolean; can_request_exception: boolean; exception: ExceptionInfo | null;
  recipients: Recipient[]; recipient_required: boolean; next_stage: StageKey | null;
}

export interface DashboardData {
  counts: Record<string, number>;
  ageing: { pending_total: number; ok: number; warn: number; critical: number; imported_today: number; warn_days: number; critical_days: number };
  oldest_pending: CaseRow[]; exceptions_pending: number; server_time: string;
}

export interface Visit {
  id: number; stage: StageKey; user: string | null; user_id: number | null; revision: number;
  received_at: string; forwarded_at: string | null; outcome: string | null; days: number; is_current: boolean; remarks: string | null;
  pushed_ahead: boolean; skipped_count: number; skipped_cases: string[];
  reasons: { id: number; kind: string; by: string | null; at: string; body: string }[]; reason_missing: boolean;
}
export interface ExceptionRow {
  id: number; status: 'pending' | 'approved' | 'rejected'; reason: string; requested_by: string | null; requested_at: string;
  older_pending_total: number; older_pending: Preflight['older_pending']; decided_by: string | null; decided_at: string | null; decision_reason: string | null; revision: number;
}

export interface TimelineData {
  case: { id: number; case_no: string; status: string; current_stage: StageKey; revision: number; imported_at: string | null; assigned_at: string | null; approved_at: string | null; pushed_ahead_count: number };
  ageing: {
    total_days: number; current_stage_days: number;
    by_stage: Record<StageKey, { days: number; seconds: number }>;
    segments: { stage: StageKey; entered_at: string; left_at: string | null; days: number; is_current: boolean }[];
  };
  visits: Visit[]; exceptions: ExceptionRow[];
  events: { id: number; action: string; from_stage: StageKey | null; to_stage: StageKey | null; by: string | null; to_user: string | null; at: string; days_in_from_stage: number | null; revision: number; remarks: string | null; override_reason: string | null; meta: Record<string, unknown> | null }[];
  documents: { revision: number; fp_number: string; outward_numbers: string[]; generated_at: string; signed_at: string | null; superseded: boolean; sha256: string }[];
}

export interface WsRow { year: number; month: number; name: string; sub: number; refund: number; other: number; withdrawal: number; progressive: number; running: number; rate?: number; earns_interest: boolean; has_entry: boolean }
export interface WsYear {
  fy_start: number; label: string; opening: number; rows: WsRow[]; credits: number; debits: number; progressive_total: number;
  rate: number | null; rate_overridden: boolean; rate_segments?: { from_month: number; rate: number }[]; interest_upto_month: number; interest: number; closing: number; is_final: boolean; warnings: string[];
}
export interface Worksheet {
  ready: boolean; complete: boolean; closing: number | null; errors: string[]; warnings?: string[]; years: WsYear[]; editable?: boolean;
  meta: { category: string; dor: string | null; dod: string | null; ref_date?: string; last_interest_date?: string; applied_year?: number; applied_month?: number; first_fy?: number; final_fy?: number; final_fy_label?: string; opening_seed?: number; years_count?: number };
  rate_overrides?: { fy_start: number; rate_hundredths: number; reason: string }[];
}

export interface FpaDetails {
  phone_no: string | null; nominee: string | null; reference_no: string | null; reference_date: string | null; treasury_code: string | null; ddo_code: string | null;
  address: string | null; gender: 'M' | 'F' | 'L' | null; payment_mode: '0' | '1'; payment_type: 'en' | 'av' | 're' | null;
  final_amount: string | null; amount_to_be_paid: string | null; remark: string | null;
}

export interface CaseDetail {
  case: CaseRow; employee: { id: number; gpf_series: string; gpf_acc_no: number; name: string; mobile: string | null; dor: string | null; dod: string | null };
  details: FpaDetails | null; lookups: { treasury: string | null; ddo: string | null }; applied: { ref_date: string | null; year: number | null; month: number | null }; permissions: { can_edit: boolean; holds: boolean };
}

export interface ApiErrorBody { code?: string; message: string; errors?: Record<string, string[]>; older_pending?: Preflight['older_pending']; older_pending_total?: number; requires_ack?: boolean; blockers?: Preflight['blockers']; recipients?: Recipient[]; can_request_exception?: boolean }
