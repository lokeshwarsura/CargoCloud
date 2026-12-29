import { useState } from 'react';

// Checked for colour-blind separation and contrast on white.
const FUEL = '#175cd3', SERVICE = '#eb6834';
const rupees = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const short = (n: number) => (n >= 100_000 ? `₹${n / 100_000}L` : n >= 1000 ? `₹${n / 1000}k` : `₹${n}`);

/** A round number at or above the largest value, so the gridlines read cleanly. */
function ceiling(max: number) {
  const step = 10 ** Math.floor(Math.log10(max || 1));
  return [1, 2, 4, 5, 10].map(m => m * step).find(c => c >= max)!;
}

export function MonthlyChart({ data }: { data: { month: string; fuel: number; service: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  if (!data.length) return <p className="text-sm text-soft">No spend recorded yet.</p>;
  const top = ceiling(Math.max(...data.map(d => d.fuel + d.service)));
  const pct = (n: number) => `${(n / top) * 100}%`;
  return (
    <figure>
      <figcaption className="mb-3 flex gap-4 text-xs text-soft">
        {[['Fuel', FUEL], ['Service', SERVICE]].map(([name, color]) => (
          <span key={name} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: color }} />{name}</span>
        ))}
      </figcaption>
      <div className="flex gap-2">
        <div className="flex h-56 flex-col justify-between text-right text-xs text-soft">{[top, top / 2, 0].map(t => <span key={t} className="leading-none">{short(t)}</span>)}</div>
        <div className="flex-1">
          <div className="relative flex h-56 items-end justify-around border-b border-soft/40" onMouseLeave={() => setHover(null)}>
            <div className="absolute inset-x-0 top-0 border-t border-line" /><div className="absolute inset-x-0 top-1/2 border-t border-line" />
            {data.map((d, i) => (
              <button key={d.month} type="button" onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}
                aria-label={`${d.month}: fuel ${rupees(d.fuel)}, service ${rupees(d.service)}`} className="relative flex h-full flex-1 cursor-default flex-col items-center justify-end">
                <span className="flex w-full max-w-10 flex-col justify-end gap-0.5" style={{ height: pct(d.fuel + d.service), opacity: hover === null || hover === i ? 1 : 0.45 }}>
                  {d.service > 0 && <span className="rounded-t" style={{ flex: d.service, background: SERVICE }} />}
                  {d.fuel > 0 && <span className={d.service ? '' : 'rounded-t'} style={{ flex: d.fuel, background: FUEL }} />}
                </span>
                {hover === i && (
                  <span className="pointer-events-none absolute top-0 z-10 whitespace-nowrap rounded-xl border border-line bg-white shadow-lg px-2.5 py-1.5 text-left text-xs">
                    <b>{d.month}</b><br />Fuel {rupees(d.fuel)}<br />Service {rupees(d.service)}<br />Total {rupees(d.fuel + d.service)}
                  </span>
                )}
              </button>
            ))}
          </div>
          <div className="mt-1 flex justify-around text-xs text-soft">{data.map(d => <span key={d.month} className="flex-1 text-center">{data.length > 6 ? d.month.slice(0, 3) : d.month}</span>)}</div>
        </div>
      </div>
    </figure>
  );
}

/** Ranked horizontal bars, one colour, each labelled with its value. */
export function RankedBars({ data, empty }: { data: { label: string; value: number }[]; empty: string }) {
  if (!data.some(d => d.value > 0)) return <p className="text-sm text-soft">{empty}</p>;
  const most = Math.max(...data.map(d => d.value));
  return (
    <ul className="space-y-2.5">
      {data.map(d => (
        <li key={d.label} className="text-sm" title={`${d.label}: ${rupees(d.value)}`}>
          <div className="flex justify-between gap-3"><span>{d.label}</span><span className="font-semibold">{rupees(d.value)}</span></div>
          <div className="mt-1 h-2"><div className="h-full rounded-r" style={{ width: `${(d.value / most) * 100}%`, background: FUEL }} /></div>
        </li>
      ))}
    </ul>
  );
}
