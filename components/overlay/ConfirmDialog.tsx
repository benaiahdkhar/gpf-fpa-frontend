import type { ReactNode } from 'react';
import { Button } from '../actions/Button';
import { Modal } from './Modal';

interface Props {
  show: boolean; title: string; confirmLabel?: string; variant?: 'primary' | 'success' | 'danger';
  loading?: boolean; disabled?: boolean; onConfirm: () => void; onCancel: () => void; children: ReactNode;
}

export function ConfirmDialog({ show, title, confirmLabel = 'Confirm', variant = 'primary', loading, disabled, onConfirm, onCancel, children }: Props) {
  return (
    <Modal show={show} onClose={onCancel} title={title} size="md" closeOnBackdrop={false}
      footer={<><Button onClick={onCancel}>Cancel</Button><Button variant={variant} loading={loading} disabled={disabled} onClick={onConfirm}>{confirmLabel}</Button></>}>
      {children}
    </Modal>
  );
}
