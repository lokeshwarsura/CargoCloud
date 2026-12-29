/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { Action } from '../domain/fleet';
import { useFleet } from '../store';
import { Modal } from './kit';

export const PAGES = ['overview', 'map', 'deliveries', 'planner', 'fleet', 'costs'] as const;
export type PageName = (typeof PAGES)[number];

interface Question { title: string; body: string; yes: string; danger?: boolean; onYes: () => void }
export type Panel = { kind: 'delivery' | 'vehicle'; id: string } | { kind: 'new-delivery' } | null;
interface Shell {
  page: PageName; sub: string; go: (page: PageName, sub?: string) => void;
  panel: Panel; show: (panel: Panel) => void;
  ask: (q: Question) => void;
  toast: (text: string) => void;
  /** Sends an action and says what happened. */
  run: (action: Action, done: string) => boolean;
}
const Context = createContext<Shell | null>(null);
export const useShell = () => useContext(Context)!;

// The page lives in the address, so refresh and the back button work.
const subscribe = (f: () => void) => { window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); };
const current = () => location.hash.slice(1);

export function ShellProvider({ children }: { children: ReactNode }) {
  const { send } = useFleet();
  const [first, sub = ''] = useSyncExternalStore(subscribe, current).split('/');
  const page = PAGES.find(p => p === first) ?? 'overview';
  const [panel, show] = useState<Panel>(null);
  const [question, ask] = useState<Question | null>(null);
  const [message, setMessage] = useState<{ text: string; id: number } | null>(null);
  const toast = useCallback((text: string) => {
    const id = Date.now();
    setMessage({ text, id });
    setTimeout(() => setMessage(m => (m?.id === id ? null : m)), 4000);
  }, []);
  const value = useMemo<Shell>(() => ({
    page, sub, panel, show, ask, toast,
    go: (p, part) => { location.hash = part ? `${p}/${part}` : p; show(null); },
    run: (action, done) => { const refusal = send(action); toast(refusal ?? done); return !refusal; },
  }), [page, sub, panel, toast, send]);
  return (
    <Context.Provider value={value}>
      {children}
      {question && (
        <Modal title={question.title} onClose={() => ask(null)}>
          <p className="text-soft">{question.body}</p>
          <div className="mt-6 flex justify-end gap-2">
            <button className="btn-quiet" onClick={() => ask(null)}>Go back</button>
            <button className={question.danger ? 'btn-stop' : 'btn'} onClick={() => { ask(null); question.onYes(); }}>{question.yes}</button>
          </div>
        </Modal>
      )}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-20 z-[1300] flex justify-center lg:bottom-6">
        {message && <p className="rounded-xl bg-ink px-5 py-3 font-medium text-white shadow-xl">{message.text}</p>}
      </div>
    </Context.Provider>
  );
}
