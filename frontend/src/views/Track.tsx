import { useEffect, useState } from 'react';
import type { Pin, Point } from '../data/types';
import { formatDuration } from '../domain/routing';
import { api } from '../store';
import { Fact } from '../ui/kit';
import { RouteMap } from '../ui/RouteMap';

interface Tracking {
  id: string; status: string; stopped: boolean; arrived: boolean; live: boolean; from: Pin; to: Pin; path: [number, number][];
  vehicle: string | null; position: Point | null; etaMinutes: number | null; deliveredAt: string | null;
}

/** The public page a customer opens from a tracking link. No sign-in. */
export function Track({ token }: { token: string }) {
  const [info, setInfo] = useState<Tracking | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let done = false, timer = 0;
    const load = () => api(`/api/track/${encodeURIComponent(token)}`)
      .then(data => { if (done) return; setInfo(data); setError(null); if (data.status === 'Delivered') clearInterval(timer); })
      .catch((e: Error) => { if (!done) setError(e.message); });
    timer = window.setInterval(() => { if (!document.hidden) load(); }, 4000);
    load();
    return () => { done = true; clearInterval(timer); };
  }, [token]);

  const headline = !info ? '' : info.status === 'Delivered' ? 'Delivered' : info.stopped ? 'Delayed by a vehicle problem'
    : info.arrived ? 'The truck has arrived' : info.etaMinutes !== null ? `Arriving in ${formatDuration(info.etaMinutes)}` : 'Getting ready to leave';

  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-6 p-5 md:py-8">
      <p className="text-[22px] leading-none font-extrabold tracking-tight">CargoCloud</p>
      {error && <p role="alert" className="rounded-2xl bg-[#fde8e6] p-4 font-semibold text-stop">{error}</p>}
      {info ? <>
        <header><h1 className="text-4xl leading-[1.05] font-bold md:text-5xl">{headline}</h1><p className="mt-2 text-lg text-soft">{info.status === 'Delivered' ? 'Left at' : info.arrived ? 'At' : 'On the way to'} {info.to.name}</p></header>
        <RouteMap path={info.path} truck={info.position} className="min-h-80 w-full flex-1 rounded-2xl" />
        <dl className="grid grid-cols-2 gap-5 md:grid-cols-3"><Fact name="Delivery">{info.id}</Fact><Fact name="From">{info.from.name}</Fact>{info.vehicle && <Fact name="Truck">{info.vehicle}</Fact>}</dl>
        {info.status === 'In Transit' && !info.stopped && <p className="text-sm text-soft">{info.live ? 'Showing the driver’s live GPS position.' : 'Position is estimated from the route and departure time.'}</p>}
      </> : !error && <p role="status" className="text-soft">Finding your delivery…</p>}
    </main>
  );
}
