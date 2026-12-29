import { AlertTriangle, ArrowRight, Clock } from 'lucide-react';
import { needsAttention } from '../domain/advice';
import { etaMinutes, stageOf } from '../domain/fleet';
import { formatDuration } from '../domain/routing';
import { monthlySpend } from '../domain/stats';
import { useFleet } from '../store';
import { MonthlyChart } from '../ui/charts';
import { DeliveryList } from '../ui/DeliveryList';
import { FleetMap } from '../ui/FleetMap';
import { Page, label, niceDate, rupees, useNow } from '../ui/kit';
import { useShell, type PageName } from '../ui/shell';

export function Overview() {
  const fleet = useFleet();
  const { state, user, deliveries, vehicles, fuelRecords, serviceRecords } = fleet;
  const { go, show } = useShell();
  const now = useNow(5000);
  const hour = new Date(now).getHours();
  const moving = deliveries.filter(d => d.status === 'In Transit' && d.departedAt !== null);
  const waiting = deliveries.filter(d => d.status === 'Pending').length;
  const next = moving.filter(d => stageOf(state, d, now) !== 'Arrived').sort((a, b) => etaMinutes(state, a, now) - etaMinutes(state, b, now))[0];
  const months = monthlySpend(fuelRecords, serviceRecords);
  const [before, latest] = [months.at(-2), months.at(-1)];
  const spend = latest ? latest.fuel + latest.service : 0;
  const change = before && before.fuel + before.service ? Math.round((spend / (before.fuel + before.service) - 1) * 100) : null;
  const todo = needsAttention(state, now);
  const open = deliveries.filter(d => d.status !== 'Delivered');

  const stats: { name: string; value: string; detail: string; page: PageName }[] = [
    { name: 'On the road', value: String(moving.length), detail: `of ${vehicles.length} trucks`, page: 'map' },
    { name: 'Need a truck', value: String(waiting), detail: `${vehicles.filter(v => v.status === 'Available').length} trucks free`, page: 'deliveries' },
    { name: 'Next arrival', value: next ? formatDuration(etaMinutes(state, next, now)) : '–', detail: next ? next.to.name : 'Nothing on the road', page: 'map' },
    { name: latest ? `Spent in ${latest.month}` : 'Spent', value: rupees(Math.round(spend)), detail: change === null ? 'Fuel and service' : change === 0 ? `Same as ${before!.month}` : `${Math.abs(change)}% ${change > 0 ? 'more' : 'less'} than ${before!.month}`, page: 'costs' },
  ];
  const statuses = ['Active', 'Available', 'Maintenance', 'Out of Service'] as const;
  const shade = { Active: 'bg-accent', Available: 'bg-ink', Maintenance: 'bg-[#eb6834]', 'Out of Service': 'bg-stop' };

  return (
    <Page title={`Good ${hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}${user!.role === 'ADMIN' ? '' : `, ${user!.name.split(' ')[0]}`}`}
      sub={todo.length ? `${todo.length} ${todo.length === 1 ? 'thing needs' : 'things need'} your attention today.` : 'Everything is running. Nothing needs your attention.'}>
      <ul className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        {stats.map(s => (
          <li key={s.name}><button onClick={() => go(s.page)} className="h-full w-full rounded-2xl bg-mist p-4 text-left hover:bg-line md:p-6">
            <span className="block text-[15px] font-medium text-soft">{s.name}</span><span className="mt-2 block text-2xl leading-none font-bold tracking-tight md:text-4xl">{s.value}</span><span className="mt-2 block text-sm text-soft">{s.detail}</span>
          </button></li>
        ))}
      </ul>

      <div className="grid gap-6 lg:grid-cols-[1.55fr_1fr]">
        <section className="relative">
          <FleetMap onSelect={id => { const trip = deliveries.find(d => d.assignedVehicleId === id && d.status === 'In Transit'); show(trip ? { kind: 'delivery', id: trip.id } : { kind: 'vehicle', id }); }} className="h-80 w-full rounded-2xl lg:h-[28rem]" />
          <button className="btn absolute bottom-4 left-4 z-10" onClick={() => go('map')}>Open map <ArrowRight size={17} /></button>
        </section>
        <section className="flex min-h-0 flex-col">
          <h2 className="mb-3 text-2xl font-bold">Needs attention</h2>
          <ul className="min-h-0 divide-y divide-line overflow-y-auto lg:max-h-[25rem]">
            {todo.map(t => (
              <li key={t.id}><button className="flex w-full items-center gap-3 py-3.5 text-left hover:bg-mist" onClick={() => (t.deliveryId ? show({ kind: 'delivery', id: t.deliveryId }) : t.vehicleId ? show({ kind: 'vehicle', id: t.vehicleId }) : go(t.page ?? 'fleet', t.page === 'fleet' ? 'drivers' : undefined))}>
                <span className={`grid h-10 w-10 flex-none place-items-center rounded-xl ${t.urgent ? 'bg-[#fde8e6] text-stop' : 'bg-[#fdf0d9] text-warn'}`}>{t.urgent ? <AlertTriangle size={18} aria-label="Urgent" /> : <Clock size={18} aria-label="Soon" />}</span>
                <span className="min-w-0 flex-1"><span className="block leading-snug font-semibold">{t.title.replace(/\d{4}-\d\d-\d\d/, niceDate)}</span><span className="block text-sm text-soft">{t.detail}</span></span>
                <ArrowRight size={17} className="flex-none text-soft" />
              </button></li>
            ))}
            {!todo.length && <li className="py-3 text-soft">Trucks to assign, expired papers and late services show up here.</li>}
          </ul>
        </section>
      </div>

      <section>
        <div className="mb-3 flex items-baseline justify-between"><h2 className="text-2xl font-bold">Open deliveries</h2><button className="link" onClick={() => go('deliveries')}>See all</button></div>
        <DeliveryList items={open.slice(0, 6)} empty="No open deliveries. Create one with New delivery." />
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.55fr_1fr]">
        <section className="card p-5 md:p-7"><h2 className="mb-3 text-2xl font-bold">Monthly spend</h2><MonthlyChart data={months} /></section>
        <section className="card p-5 md:p-7">
          <h2 className="mb-5 text-2xl font-bold">Trucks right now</h2>
          <div aria-hidden="true" className="flex h-4 gap-0.5 overflow-hidden rounded-full">{statuses.map(s => { const n = vehicles.filter(v => v.status === s).length; return n > 0 && <span key={s} className={shade[s]} style={{ flex: n }} />; })}</div>
          <dl className="mt-5 divide-y divide-line">{statuses.map(s => <div key={s} className="flex items-center justify-between py-3"><dt className="flex items-center gap-2.5"><span aria-hidden="true" className={`h-3 w-3 rounded ${shade[s]}`} />{label(s)}</dt><dd className="font-bold">{vehicles.filter(v => v.status === s).length}</dd></div>)}</dl>
        </section>
      </div>
    </Page>
  );
}
