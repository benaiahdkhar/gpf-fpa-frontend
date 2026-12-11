import type { ReactNode } from 'react';
import { PaginatedSearchSelect, type Option, type Page } from './PaginatedSearchSelect';

interface Base {
  label: string; name: string; errorMsg?: string; hint?: string; required?: boolean; readOnly?: boolean; disabled?: boolean; className?: string;
}
interface Plain extends Base { inputType?: 'text' | 'number' | 'date' | 'password'; value: string | number | null | undefined; onChange: (v: string) => void; step?: string; maxLength?: number; inputMode?: 'numeric' | 'decimal' | 'text' }
interface Area extends Base { inputType: 'textarea'; value: string | null | undefined; onChange: (v: string) => void; rows?: number }
interface Sel extends Base { inputType: 'select'; value: string | null | undefined; onChange: (v: string) => void; options: Option[]; placeholder?: string }
interface SS<T = unknown> extends Base {
  inputType: 'search-select'; value: string | null; selectedLabel?: string; onChange: (v: string, o: Option) => void;
  queryKey: unknown[]; fetchPage: (search: string, page: number) => Promise<Page<T>>; toOption: (i: T) => Option; placeholder?: string;
}
export type FormFieldProps = Plain | Area | Sel | SS<any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/**
 * Decides WHICH control to render and wires label / error / hint consistently.
 * Generic only: module-specific rules (e.g. "amount ≤ closing balance") stay in their feature.
 */
export function FormField(props: FormFieldProps): ReactNode {
  const id = `f-${props.name}`;
  const err = props.errorMsg;
  let control: ReactNode;

  switch (props.inputType) {
    case 'textarea':
      control = <textarea id={id} name={props.name} className="textarea" rows={props.rows ?? 3} value={props.value ?? ''} readOnly={props.readOnly} disabled={props.disabled} onChange={(e) => props.onChange(e.target.value)} aria-invalid={!!err} />;
      break;
    case 'select':
      control = (
        <select id={id} name={props.name} className="select" value={props.value ?? ''} disabled={props.disabled || props.readOnly} onChange={(e) => props.onChange(e.target.value)} aria-invalid={!!err}>
          <option value="">{props.placeholder ?? 'Select…'}</option>
          {props.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      );
      break;
    case 'search-select':
      control = <PaginatedSearchSelect queryKey={props.queryKey} fetchPage={props.fetchPage} toOption={props.toOption} value={props.value} selectedLabel={props.selectedLabel}
        onChange={props.onChange} placeholder={props.placeholder} disabled={props.disabled || props.readOnly} invalid={!!err} />;
      break;
    default:
      control = <input id={id} name={props.name} className="input" type={props.inputType ?? 'text'} step={props.step} inputMode={props.inputMode} maxLength={props.maxLength}
        value={props.value ?? ''} readOnly={props.readOnly} disabled={props.disabled} onChange={(e) => props.onChange(e.target.value)} aria-invalid={!!err} aria-describedby={err ? `${id}-e` : undefined} />;
  }

  return (
    <div className={`field ${err ? 'field--error' : ''} ${props.className ?? ''}`}>
      <label className="field__label" htmlFor={id}>{props.label}{props.required && <span className="req" aria-hidden>*</span>}</label>
      {control}
      {err ? <span className="field__error" id={`${id}-e`} role="alert">{err}</span> : props.hint ? <span className="field__hint">{props.hint}</span> : null}
    </div>
  );
}
