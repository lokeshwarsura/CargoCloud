import { useState } from 'react';
import { etaMinutes, stageOf, travelledKm } from '../domain/fleet';
import { formatDuration } from '../domain/routing';
import { useFleet } from '../store';
import { FleetMap } from '../ui/FleetMap';
import { Progress, Tabs, Tag, useNow } from '../ui/kit';
import { useShell } from '../ui/shell';

export function Live() {
  const { state, deliveries, vehicles, drivers } = useFleet();
  const { show, run } = useShell();
  const now = useNow();
  const [selected, setSelected] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'moving' | 'parked'>('all');
  const rows = vehicles.map(v => ({ v, trip: deliveries.find(d => d.assignedVehicleId === v.id && d.status === 'In Transit') })).sort((a, b) => Number(!!b.trip) - Number(!!a.trip));
  const moving = rows.filter(r => r.trip), parked = rows.filter(r => !r.trip);
  const shown = filter === 'moving' ? moving : filter === 'parked' ? parked : rows;

  return (
    <div className="grid h-full grid-rows-[45%_1fr] lg:grid-cols-[26rem_1fr] lg:grid-rows-1">
      <section aria-label="Trucks" className="order-2 flex min-h-0 flex-col lg:order-1 lg:border-r lg:border-line">
        <div className="space-y-3 p-4 lg:p-6 lg:pb-4">
          <h1 className="hidden text-3xl font-bold lg:block">Live map</h1>
          <Tabs name="Show" value={filter} onChange={setFilter} options={[['all', 'All', rows.length], ['moving', 'On a trip', moving.length], ['parked', 'Parked', parked.length]]} />
        </div>
        <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto border-t border-line">
          {shown.map(({ v, trip }) => {
            const stage = trip && stageOf(state, trip, now), stopped = stage === 'Stopped', on = selected === v.id;
            return (
              <li key={v.id} className={on ? 'bg-mist' : ''}>
                <button className="block w-full px-4 py-4 text-left hover:bg-mist lg:px-6" aria-pressed={on} onClick={() => setSelected(on ? null : v.id)}>
                  <span className="flex items-center justify-between gap-3"><b className="text-lg leading-tight">{v.registrationNumber}</b>{trip && stage === 'In Transit' ? <b className="text-lg leading-tight">{formatDuration(etaMinutes(state, trip, now))}</b> : <Tag>{stage ?? v.status}</Tag>}</span>
                  {trip ? <>
                    <span className="mt-1 mb-2.5 block text-soft">to {trip.to.name}, {drivers.find(d => d.id === trip.assignedDriverId)?.name}</span>
                    <Progress done={travelledKm(state, trip, now)} total={trip.km} stopped={stopped} />
                    <span className="mt-1.5 flex justify-between text-sm text-soft"><span>{travelledKm(state, trip, now).toFixed(1)} of {trip.km} km</span>{trip.gps && <span className="font-semibold text-accent">Live GPS</span>}</span>
                  </> : <span className="mt-1 block text-soft">{v.type}, at {v.location.name}</span>}
                </button>
                {on && <div className="flex gap-2 px-4 pb-4 lg:px-6">
                  <button className="btn-quiet flex-1 !bg-white" onClick={() => show(trip ? { kind: 'delivery', id: trip.id } : { kind: 'vehicle', id: v.id })}>{trip ? 'Trip details' : 'Truck details'}</button>
                  {stopped && <button className="btn flex-1" onClick={() => run({ type: 'resume', deliveryId: trip!.id }, `${trip!.id} is moving again.`)}>Resume trip</button>}
                </div>}
              </li>
            );
          })}
          {!shown.length && <li className="p-6 text-soft">No trucks here right now.</li>}
        </ul>
      </section>
      <FleetMap selected={selected} onSelect={id => setSelected(id)} className="order-1 h-full w-full lg:order-2" />
    </div>
  );
}
