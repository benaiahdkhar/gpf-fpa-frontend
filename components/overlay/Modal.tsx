import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '../actions/Button';

interface ModalProps {
  show: boolean; onClose: () => void; title: ReactNode; size?: 'sm' | 'md' | 'lg';
  footer?: ReactNode; closeOnBackdrop?: boolean; children: ReactNode;
}

/** Portal + scroll lock + Esc + focus return + role=dialog. */
export function Modal({ show, onClose, title, size = 'md', footer, closeOnBackdrop = true, children }: ModalProps) {
  const titleId = useId();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!show) return;
    const prev = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = overflow; prev?.focus(); };
  }, [show, onClose]);

  if (!show) return null;
  return createPortal(
    <div className="modal__scrim" onMouseDown={(e) => { if (closeOnBackdrop && e.target === e.currentTarget) onClose(); }}>
      <div className={`modal modal--${size}`} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} ref={ref}>
        <div className="modal__head"><h2 id={titleId}>{title}</h2><Button variant="ghost" size="sm" onClick={onClose} aria-label="Close">✕</Button></div>
        <div className="modal__body">{children}</div>
        {footer && <div className="modal__foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
