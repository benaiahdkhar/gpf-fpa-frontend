import type { ReactNode } from 'react';
import { Button } from '../actions/Button';

export interface Column<T> { key: string; header: ReactNode; render: (row: T) => ReactNode; className?: string; width?: number | string }

interface Props<T> {
  columns: Column<T>[]; data: T[]; rowKey: (row: T) => string | number;
  isLoading?: boolean; isError?: boolean; onRetry?: () => void;
  /** pagination + search are CONTROLLED by the parent (server-side) – the table never fetches itself */
  total: number; page: number; pageSize: number; pageSizeOptions?: number[];
  onPage: (p: number) => void; onPageSize: (n: number) => void;
  search?: string; onSearch?: (s: string) => void; filters?: ReactNode;
  onRowClick?: (row: T) => void; empty?: ReactNode; rowClass?: (row: T) => string | undefined;
}

export function DataTable<T>({ columns, data, rowKey, isLoading, isError, onRetry, total, page, pageSize, pageSizeOptions = [10, 20, 50], onPage, onPageSize, search, onSearch, filters, onRowClick, empty, rowClass }: Props<T>) {
  const last = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);

  return (
    <div>
      {(onSearch || filters) && (
        <div className="dt-filter">
          {onSearch && (
            <div className="field" style={{ minWidth: 260, flex: '1 1 260px' }}>
              <label className="field__label" htmlFor="dt-search">Search</label>
              <input id="dt-search" className="input" placeholder="GPF no., name, case no., EGPF app no." value={search ?? ''} onChange={(e) => onSearch(e.target.value)} />
            </div>
          )}
          {filters}
        </div>
      )}
      <div className="dt-wrap">
        <table className="dt">
          <thead><tr>{columns.map((c) => <th key={c.key} style={{ width: c.width }}>{c.header}</th>)}</tr></thead>
          <tbody aria-busy={isLoading}>
            {isError && <tr><td colSpan={columns.length}><div className="dt__empty">Could not load the list. <Button size="sm" onClick={onRetry}>Retry</Button></div></td></tr>}
            {!isError && isLoading && <tr><td colSpan={columns.length}><div className="dt__empty">Loading…</div></td></tr>}
            {!isError && !isLoading && data.length === 0 && <tr><td colSpan={columns.length}><div className="dt__empty">{empty ?? 'Nothing here.'}</div></td></tr>}
            {!isError && data.map((r) => (
              <tr key={rowKey(r)} className={[onRowClick && 'clickable', rowClass?.(r)].filter(Boolean).join(' ')} onClick={() => onRowClick?.(r)}>
                {columns.map((c) => <td key={c.key} className={c.className}>{c.render(r)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="dt-foot">
        <span className="muted small">{total === 0 ? 'No records' : `${from}–${to} of ${total}`}</span>
        <div className="flex" style={{ gap: 8, alignItems: 'center' }}>
          <select className="select" style={{ width: 'auto' }} value={pageSize} onChange={(e) => onPageSize(Number(e.target.value))} aria-label="Rows per page">
            {pageSizeOptions.map((n) => <option key={n} value={n}>{n} / page</option>)}
          </select>
          <Button size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Prev</Button>
          <span className="small">Page {page} of {last}</span>
          <Button size="sm" disabled={page >= last} onClick={() => onPage(page + 1)}>Next</Button>
        </div>
      </div>
    </div>
  );
}
