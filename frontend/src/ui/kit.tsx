/* eslint-disable react-refresh/only-export-components */
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { serverNow } from '../store';

export function useNow(every = 1000) {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    const timer = setInterval(() => setNow(serverNow()), every);
    return () => clearInterval(timer);
  }, [every]);
  return now;
}

const GOOD = 'bg-[#e3f5ea] text-good', BUSY = 'bg-[#e6effd] text-[#124a9e]', WAIT = 'bg-[#fdf0d9] text-warn', BAD = 'bg-[#fde8e6] text-stop';
const TONES: Record<string, string> = {
  Available: GOOD, Idle: GOOD, Delivered: GOOD, Arrived: GOOD, Completed: GOOD, 'In Transit': BUSY, Active: BUSY, Assigned: BUSY,
  Pending: WAIT, Maintenance: WAIT, Scheduled: WAIT, High: WAIT, 'Out of Service': BAD, Stopped: BAD, Critical: BAD, Expired: BAD, 'Renew soon': WAIT, Valid: GOOD,
};
const LABELS: Record<string, string> = { Active: 'On a trip', Idle: 'Free', Available: 'Free', 'In Transit': 'On the road', Pending: 'Needs a truck', Assigned: 'Ready to leave', Maintenance: 'In service', Scheduled: 'Booked', 'Out of Service': 'Out of service', 'On Leave': 'On leave' };
export const label = (status: string) => LABELS[status] ?? status;
export const Tag = ({ children }: { children: string }) => (
  <span className={`inline-block rounded-lg px-2.5 py-1 text-sm leading-tight font-semibold whitespace-nowrap ${TONES[children] ?? 'bg-mist text-soft'}`}>{label(children)}</span>
);

export const niceDate = (date: string) => new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
export const shortDate = (date: string) => new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
export const rupees = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
export const kg = (n: number) => `${n.toLocaleString('en-IN')} kg`;

export function Progress({ done, total, stopped }: { done: number; total: number; stopped?: boolean }) {
  const pct = total ? Math.min(100, (done / total) * 100) : 0;
  return (
    <span role="progressbar" aria-label="Trip progress" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} className="block h-1.5 overflow-hidden rounded-full bg-line">
      <span className={`block h-full rounded-full transition-[width] duration-1000 ease-linear ${stopped ? 'bg-stop' : 'bg-accent'}`} style={{ width: `${pct}%` }} />
    </span>
  );
}

export const Page = ({ title, sub, action, children }: { title: string; sub?: string; action?: ReactNode; children: ReactNode }) => (
  <div className="mx-auto max-w-[84rem] space-y-8 px-4 py-6 md:px-8 md:py-10">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="text-3xl leading-tight font-bold md:text-[2.75rem]">{title}</h1>{sub && <p className="mt-1 text-lg text-soft">{sub}</p>}</div>
      {action && <div className="flex flex-wrap gap-2">{action}</div>}
    </div>
    {children}
  </div>
);

/** A row of choices where one is on. */
export function Tabs<T extends string>({ name, options, value, onChange }: { name: string; options: readonly (readonly [T, string, number?])[]; value: T; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={name} className="flex max-w-full gap-1 overflow-x-auto rounded-2xl bg-mist p-1">
      {options.map(([key, text, count]) => (
        <button key={key} aria-pressed={value === key} onClick={() => onChange(key)} className={`rounded-xl px-3.5 py-2 text-[15px] font-semibold whitespace-nowrap ${value === key ? 'bg-white text-ink shadow-sm' : 'text-soft hover:text-ink'}`}>
          {text}{count !== undefined && <span className="ml-1.5 font-medium text-soft">{count}</span>}
        </button>
      ))}
    </div>
  );
}

export const Fact = ({ name, children }: { name: string; children: ReactNode }) => (
  <div><dt className="text-sm text-soft">{name}</dt><dd className="mt-0.5 font-semibold">{children}</dd></div>
);

/** Escape closes the topmost dialog; focus moves in and goes back where it was. */
function useDialog(onClose: () => void) {
  const el = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null, box = el.current!;
    box.focus();
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && [...document.querySelectorAll('[role=dialog]')].at(-1) === box) close.current(); };
    window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('keydown', esc); before?.focus?.(); };
  }, []);
  return el;
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const el = useDialog(onClose);
  return (
    <div className="fixed inset-0 z-[1200] flex items-end justify-center bg-ink/50 sm:items-center sm:p-4" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div ref={el} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-6 outline-none sm:rounded-3xl sm:p-7">
        <div className="mb-5 flex items-start justify-between gap-4">
          <h2 className="text-2xl leading-tight font-bold">{title}</h2>
          <button className="btn-icon -mt-1 -mr-2" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Drawer({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const el = useDialog(onClose);
  return (
    <div className="fixed inset-0 z-[1100] flex justify-end bg-ink/40" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div ref={el} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className="drawer h-full w-full max-w-lg overflow-y-auto bg-white outline-none">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-white px-6 py-3">
          <h2 className="font-semibold">{title}</h2>
          <button className="btn-icon -mr-2" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        <div className="space-y-7 p-6">{children}</div>
      </div>
    </div>
  );
}

export interface FieldSpec {
  name: string; label: string; type?: 'text' | 'number' | 'date' | 'email';
  options?: readonly (string | { value: string; label: string })[];
  value?: string | number; wide?: boolean;
}

/** One dialog for every add and edit form. `onSave` returns a reason to refuse, or null. */
export function FormModal({ title, fields, save, onSave, onClose, note }: {
  title: string; fields: FieldSpec[]; save: string; onClose: () => void; note?: ReactNode;
  onSave: (values: Record<string, string>) => string | null;
}) {
  const [error, setError] = useState<string | null>(null);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const refusal = onSave(Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>);
    if (refusal) setError(refusal); else onClose();
  };
  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={submit} className="grid grid-cols-2 gap-4">
        {note && <div className="col-span-2">{note}</div>}
        {fields.map(f => (
          <label key={f.name} className={`block text-sm font-semibold ${f.wide ? 'col-span-2' : 'col-span-2 sm:col-span-1'}`}>
            {f.label}
            {f.options ? (
              <select name={f.name} defaultValue={f.value} required className="mt-1 font-normal">
                {f.options.map(o => typeof o === 'string' ? <option key={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            ) : (
              <input name={f.name} type={f.type ?? 'text'} defaultValue={f.value} required step="any" min={f.type === 'number' ? 0 : undefined} className="mt-1 font-normal" />
            )}
          </label>
        ))}
        {error && <p role="alert" className="col-span-2 text-sm font-semibold text-stop">{error}</p>}
        <button className="btn col-span-2 mt-1 w-full !py-3">{save}</button>
      </form>
    </Modal>
  );
}

export function downloadCsv(name: string, rows: object[]) {
  if (!rows.length) return;
  const cell = (v: unknown) => {
    const text = String(v ?? '');
    // A leading = + - or @ would run as a formula in a spreadsheet.
    return `"${(/^[=+\-@]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
  };
  const csv = [Object.keys(rows[0]), ...rows.map(Object.values)].map(r => r.map(cell).join(',')).join('\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  link.download = `${name}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}
