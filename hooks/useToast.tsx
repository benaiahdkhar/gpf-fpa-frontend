import { createContext, useCallback, useContext, useReducer, type ReactNode } from 'react';

type Kind = 'info' | 'success' | 'error';
interface T { id: number; kind: Kind; text: string }
type A = { type: 'add'; t: T } | { type: 'rm'; id: number };

const reducer = (s: T[], a: A): T[] => (a.type === 'add' ? [...s, a.t] : s.filter((x) => x.id !== a.id));
const Ctx = createContext<(text: string, kind?: Kind) => void>(() => undefined);
let seq = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, dispatch] = useReducer(reducer, []);
  const push = useCallback((text: string, kind: Kind = 'info') => {
    const id = ++seq;
    dispatch({ type: 'add', t: { id, kind, text } });
    setTimeout(() => dispatch({ type: 'rm', id }), kind === 'error' ? 7000 : 3500);
  }, []);

  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((t) => <div key={t.id} className={`toast toast--${t.kind}`}>{t.text}</div>)}
      </div>
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
