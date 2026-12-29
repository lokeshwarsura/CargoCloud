import { Suspense, lazy, useEffect, useRef, useState, type FormEvent } from 'react';
import { Bell, ChevronDown, House, IndianRupee, LogOut, Map as MapIcon, Package, Plus, RotateCcw, Route, Search, Truck, WifiOff } from 'lucide-react';
import { useFleet } from './store';
import { Modal } from './ui/kit';
import { PAGES, ShellProvider, useShell, type PageName } from './ui/shell';

const Driver = lazy(() => import('./views/Driver').then(m => ({ default: m.Driver })));
const DeliveryPanel = lazy(() => import('./ui/DeliveryPanel').then(m => ({ default: m.DeliveryPanel })));
const NewDelivery = lazy(() => import('./ui/DeliveryPanel').then(m => ({ default: m.NewDelivery })));
const VehiclePanel = lazy(() => import('./ui/VehiclePanel').then(m => ({ default: m.VehiclePanel })));
const Track = lazy(() => import('./views/Track').then(m => ({ default: m.Track })));
const VIEWS = {
  overview: { name: 'Overview', icon: House, view: lazy(() => import('./views/Overview').then(m => ({ default: m.Overview }))) },
  map: { name: 'Map', icon: MapIcon, view: lazy(() => import('./views/Live').then(m => ({ default: m.Live }))) },
  deliveries: { name: 'Deliveries', icon: Package, view: lazy(() => import('./views/Deliveries').then(m => ({ default: m.Deliveries }))) },
  planner: { name: 'Planner', icon: Route, view: lazy(() => import('./views/Planner').then(m => ({ default: m.Planner }))) },
  fleet: { name: 'Fleet', icon: Truck, view: lazy(() => import('./views/Fleet').then(m => ({ default: m.Fleet }))) },
  costs: { name: 'Costs', icon: IndianRupee, view: lazy(() => import('./views/Records').then(m => ({ default: m.Records }))) },
};
const PACES = [[1, 'Real time'], [10, '10× faster'], [60, '60× faster']] as const;
const Loading = () => <p role="status" className="p-8 text-soft">Loading…</p>;
const Brand = () => <span className="text-[22px] leading-none font-extrabold tracking-tight">CargoCloud</span>;

function SignIn() {
  const { login } = useFleet();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError(await login(String(form.get('email')), String(form.get('password'))));
    setBusy(false);
  };
  return (
    <main className="flex min-h-dvh flex-col">
      <header className="px-6 py-5 md:px-10"><Brand /></header>
      <form onSubmit={submit} className="mx-auto my-auto w-full max-w-md space-y-5 px-6 pb-24">
        <h1 className="text-4xl leading-[1.05] font-bold md:text-5xl">Sign in to your fleet</h1>
        <p className="text-lg text-soft">Office staff see every truck. Drivers see their own trip.</p>
        <label className="block pt-2 font-semibold">Email<input name="email" type="email" required autoComplete="username" className="mt-1.5 !py-3.5 !text-base font-normal" /></label>
        <label className="block font-semibold">Password<input name="password" type="password" required autoComplete="current-password" className="mt-1.5 !py-3.5 !text-base font-normal" /></label>
        {error && <p role="alert" className="font-semibold text-stop">{error}</p>}
        <button className="btn w-full !py-4 !text-base" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </main>
  );
}

function SearchBox() {
  const { deliveries, vehicles, drivers } = useFleet();
  const { show, go } = useShell();
  const [text, setText] = useState('');
  const q = text.trim().toLowerCase();
  const has = (...parts: string[]) => parts.join(' ').toLowerCase().includes(q);
  const hits = q ? [
    ...deliveries.filter(d => has(d.id, d.from.name, d.to.name)).map(d => ({ key: d.id, title: d.id, detail: `${d.from.name} to ${d.to.name}`, open: () => show({ kind: 'delivery', id: d.id }) })),
    ...vehicles.filter(v => has(v.id, v.registrationNumber, v.registrationNumber.replace(/\s/g, ''), v.type)).map(v => ({ key: v.id, title: v.registrationNumber, detail: v.type, open: () => show({ kind: 'vehicle', id: v.id }) })),
    ...drivers.filter(d => has(d.name, d.phone)).map(d => {
      const trip = deliveries.find(x => x.assignedDriverId === d.id && x.status !== 'Delivered');
      return { key: d.id, title: d.name, detail: trip ? `Driving ${trip.id}` : 'Driver, no trip', open: () => { if (trip) show({ kind: 'delivery', id: trip.id }); else go('fleet', 'drivers'); } };
    }),
  ].slice(0, 7) : [];
  const pick = (hit?: { open: () => void }) => { if (hit) { hit.open(); setText(''); } };
  return (
    <form role="search" className="relative hidden w-56 sm:block xl:w-72" onSubmit={e => { e.preventDefault(); pick(hits[0]); }}>
      <Search size={17} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-soft" />
      <input aria-label="Search deliveries, trucks and drivers" placeholder="Search" value={text} onChange={e => setText(e.target.value)} onKeyDown={e => e.key === 'Escape' && setText('')} className="!border-transparent !bg-mist !pl-10" />
      {q && (
        <ul className="card absolute top-full right-0 z-10 mt-2 w-80 overflow-hidden py-1 shadow-xl">
          {hits.map(h => <li key={h.key}><button type="button" className="w-full px-4 py-2.5 text-left hover:bg-mist" onClick={() => pick(h)}><b className="font-semibold">{h.title}</b><span className="block truncate text-sm text-soft">{h.detail}</span></button></li>)}
          {!hits.length && <li className="px-4 py-3 text-soft">Nothing matches “{text}”.</li>}
        </ul>
      )}
    </form>
  );
}

function Office() {
  const { user, role, pace, send, notifications, logout, reset, online } = useFleet();
  const { page, go, panel, show, ask } = useShell();
  const [alerts, setAlerts] = useState(false);
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const outside = (e: Event) => { if (menu.current && !menu.current.contains(e.target as Node)) menu.current.open = false; };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('focusin', outside); };
  }, []);
  const isDriver = role === 'DRIVER';
  const unread = notifications.filter(n => n.status === 'Unread').length;
  const View = isDriver ? Driver : VIEWS[page].view;
  const closeAlerts = () => { if (unread) send({ type: 'readNotifications' }); setAlerts(false); };

  return (
    <div className="flex h-dvh flex-col">
      <header className="relative z-[1000] flex h-[72px] flex-none items-center gap-2 border-b border-line bg-white px-4 md:px-8">
        <Brand />
        {!isDriver && (
          <nav aria-label="Pages" className="ml-8 hidden gap-1 lg:flex">
            {PAGES.map(p => <button key={p} onClick={() => go(p)} aria-current={page === p ? 'page' : undefined} className={`rounded-xl px-3.5 py-2 text-[15px] font-semibold ${page === p ? 'bg-ink text-white' : 'text-soft hover:bg-mist hover:text-ink'}`}>{VIEWS[p].name}</button>)}
          </nav>
        )}
        <div className="ml-auto flex items-center gap-1.5">
          {!online && <span role="status" className="flex items-center gap-1.5 text-sm font-semibold text-warn"><WifiOff size={16} /> Reconnecting</span>}
          {!isDriver && <>
            <SearchBox />
            <button className="btn !px-3 xl:!px-4" onClick={() => show({ kind: 'new-delivery' })} aria-label="New delivery"><Plus size={18} /><span className="hidden xl:inline">New delivery</span></button>
            <button className="btn-icon relative" aria-label={`Activity, ${unread} unread`} onClick={() => setAlerts(true)}><Bell size={20} />{unread > 0 && <span className="absolute top-1 right-1 min-w-4.5 rounded-full bg-stop px-1 text-xs leading-[18px] font-bold text-white">{unread}</span>}</button>
          </>}
          <details ref={menu} className="relative" onClick={e => { if ((e.target as Element).closest('div button')) e.currentTarget.open = false; }}>
            <summary className="flex h-10 items-center gap-1 rounded-xl px-1.5 hover:bg-mist" aria-label="Account">
              <span aria-hidden="true" className="grid h-8 w-8 place-items-center rounded-full bg-line text-sm font-bold">{user!.name.split(' ').map(w => w[0]).slice(0, 2).join('')}</span><ChevronDown size={16} className="text-soft" />
            </summary>
            <div className="card absolute right-0 mt-2 w-64 p-2 shadow-xl">
              <p className="px-3 py-2"><b className="font-semibold">{user!.name}</b><span className="block truncate text-sm text-soft">{user!.email}</span></p>
              {!isDriver && <label className="block px-3 py-2 text-sm font-semibold">Demo speed<select value={pace} onChange={e => send({ type: 'setPace', pace: Number(e.target.value) })} className="mt-1 font-normal">{PACES.map(([v, text]) => <option key={v} value={v}>{text}</option>)}</select></label>}
              {role === 'ADMIN' && <button className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 font-medium hover:bg-mist" onClick={() => ask({ title: 'Reset to sample data?', body: 'All changes, deliveries, driver logins and the trips the AI learned from are deleted and the sample fleet comes back. This cannot be undone.', yes: 'Reset everything', danger: true, onYes: reset })}><RotateCcw size={17} /> Reset data</button>}
              <button className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 font-medium hover:bg-mist" onClick={logout}><LogOut size={17} /> Sign out</button>
            </div>
          </details>
        </div>
      </header>
      <main key={page} className="min-h-0 flex-1 overflow-y-auto"><Suspense fallback={<Loading />}><View /></Suspense></main>
      {!isDriver && (
        <nav aria-label="Pages" className="grid flex-none grid-cols-6 border-t border-line bg-white px-1 lg:hidden">
          {PAGES.map((p: PageName) => { const Icon = VIEWS[p].icon; return <button key={p} onClick={() => go(p)} aria-current={page === p ? 'page' : undefined} className={`flex flex-col items-center gap-1 py-2.5 text-xs font-semibold ${page === p ? 'text-ink' : 'text-soft'}`}><Icon size={21} strokeWidth={page === p ? 2.6 : 1.8} />{VIEWS[p].name}</button>; })}
        </nav>
      )}
      <Suspense fallback={null}>
      {panel?.kind === 'delivery' && <DeliveryPanel key={panel.id} id={panel.id} />}
      {panel?.kind === 'vehicle' && <VehiclePanel key={panel.id} id={panel.id} />}
      {panel?.kind === 'new-delivery' && <NewDelivery />}
      </Suspense>
      {alerts && (
        <Modal title="Activity" onClose={closeAlerts}>
          <ul className="divide-y divide-line">
            {notifications.map(n => <li key={n.id} className="flex gap-3 py-3"><span aria-hidden="true" className={`mt-2 h-2 w-2 flex-none rounded-full ${n.status === 'Read' ? 'bg-line' : n.type === 'alert' ? 'bg-stop' : 'bg-accent'}`} /><span><span className={n.type === 'alert' ? 'font-semibold' : ''}>{n.message}</span><span className="block text-sm text-soft">{new Date(n.timestamp).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</span></span></li>)}
            {!notifications.length && <li className="text-soft">Finished deliveries and driver reports appear here.</li>}
          </ul>
        </Modal>
      )}
    </div>
  );
}

function Toast() {
  const { error, dismissError } = useFleet();
  return error && <p role="alert" className="fixed inset-x-4 bottom-6 z-[1400] mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl bg-stop px-5 py-3 font-medium text-white shadow-xl">{error}<button className="font-bold underline" onClick={dismissError}>Close</button></p>;
}

export default function App() {
  const { ready, user, online } = useFleet();
  const track = new URLSearchParams(location.search).get('track');
  if (track) return <Suspense fallback={<Loading />}><Track token={track} /></Suspense>;
  if (!ready) return online ? <Loading /> : <p role="status" className="p-8 text-lg">Cannot reach the server. Trying again…</p>;
  return user ? <ShellProvider><Office /><Toast /></ShellProvider> : <SignIn />;
}
