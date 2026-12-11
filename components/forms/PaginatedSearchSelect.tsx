import { useEffect, useId, useRef, useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useDebounce } from '../../hooks/useDebounce';

export interface Option { value: string; label: string }
export interface Page<T> { data: T[]; total: number }

interface Props<T> {
  /** unique per data source, e.g. ['ddos', treasury] – a different key = a different list */
  queryKey: unknown[];
  fetchPage: (search: string, page: number) => Promise<Page<T>>;
  toOption: (item: T) => Option;
  value: string | null;
  /** label to show for `value` before/without it being in the loaded pages */
  selectedLabel?: string;
  onChange: (value: string, option: Option) => void;
  placeholder?: string; disabled?: boolean; invalid?: boolean;
}

/**
 * Searchable dropdown over a server-paginated list (thousands of DDOs / treasuries never load at once).
 * debounced search → useInfiniteQuery → next page when the list is scrolled to the bottom.
 * The panel is absolutely positioned (no overflow clipping inside forms).
 */
export function PaginatedSearchSelect<T>({ queryKey, fetchPage, toOption, value, selectedLabel, onChange, placeholder = 'Select…', disabled, invalid }: Props<T>) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search, 300);
  const root = useRef<HTMLDivElement>(null);
  const listId = useId();

  const q = useInfiniteQuery({
    queryKey: [...queryKey, debounced], enabled: open, initialPageParam: 1,
    queryFn: ({ pageParam }) => fetchPage(debounced, pageParam),
    getNextPageParam: (last, pages) => (pages.reduce((n, p) => n + p.data.length, 0) < last.total ? pages.length + 1 : undefined),
  });
  const options = (q.data?.pages ?? []).flatMap((p) => p.data.map(toOption));
  const label = options.find((o) => o.value === value)?.label ?? selectedLabel;

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, [open]);

  return (
    <div className="ss" ref={root} onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }}>
      <button type="button" className="ss__control" disabled={disabled} aria-haspopup="listbox" aria-expanded={open} aria-controls={listId}
        style={invalid ? { borderColor: 'var(--crit)' } : undefined} onClick={() => setOpen((o) => !o)}>
        <span className={label ? '' : 'muted'}>{label ?? placeholder}</span><span aria-hidden>▾</span>
      </button>
      {open && (
        <div className="ss__panel">
          <div className="ss__search"><input autoFocus className="input" placeholder="Type to search…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search options" /></div>
          <ul className="ss__list" id={listId} role="listbox"
            onScroll={(e) => { const el = e.currentTarget; if (el.scrollTop + el.clientHeight >= el.scrollHeight - 24 && q.hasNextPage && !q.isFetchingNextPage) void q.fetchNextPage(); }}>
            {options.map((o) => (
              <li key={o.value} role="option" aria-selected={o.value === value} className="ss__opt" onClick={() => { onChange(o.value, o); setOpen(false); setSearch(''); }}>{o.label}</li>
            ))}
            {q.isLoading && <li className="ss__note">Loading…</li>}
            {q.isFetchingNextPage && <li className="ss__note">Loading more…</li>}
            {!q.isLoading && options.length === 0 && <li className="ss__note">No matches</li>}
            {q.isError && <li className="ss__note" style={{ color: 'var(--crit)' }}>Could not load options</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
