import type { ReactNode } from 'react';

export function Alert({ tone = 'info', title, children }: { tone?: 'info' | 'warn' | 'crit' | 'ok'; title?: string; children?: ReactNode }) {
  return (
    <div className={`alert alert--${tone}`} role={tone === 'crit' ? 'alert' : 'status'}>
      <div>{title && <div className="strong">{title}</div>}{children}</div>
    </div>
  );
}

export const Loader = ({ label = 'Loading…' }: { label?: string }) => <div className="muted" style={{ padding: 24 }}><span className="spinner" /> {label}</div>;
