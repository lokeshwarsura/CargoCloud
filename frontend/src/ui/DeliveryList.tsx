import { useState } from 'react';
import type { Delivery } from '../data/types';
import { etaMinutes, stageOf, travelledKm } from '../domain/fleet';
import { formatDuration } from '../domain/routing';
import { useFleet } from '../store';
import { Progress, Tag, shortDate, useNow } from './kit';
import { useShell } from './shell';

const GRID = 'lg:grid-cols-[6.5rem_minmax(0,1.6fr)_minmax(0,1.1fr)_minmax(0,1fr)_8.5rem_8.5rem]';

const PAGE = 50;

/** Deliveries as rows; a row opens its details and its button does the next step. */
export function DeliveryList({ items, empty }: { items: Delivery[]; empty: string }) {
  const { state, vehicles, drivers } = useFleet();
  const { show, run } = useShell();
  const now = useNow();
  const [limit, setLimit] = useState(PAGE); // the list redraws every second, so it must not grow without end
  if (!items.length) return <p className="card p-8 text-center text-soft">{empty}</p>;
  return (
    <div className="card overflow-hidden">
      <div aria-hidden="true" className={`hidden gap-4 border-b border-line px-5 py-3 text-sm font-medium text-soft lg:grid ${GRID}`}>
        <span>Delivery</span><span>Route</span><span>Truck and driver</span><span>Arrival</span><span>Status</span><span />
      </div>
      <ul className="divide-y divide-line">
        {items.slice(0, limit).map(d => {
          const vehicle = vehicles.find(v => v.id === d.assignedVehicleId);
          const stage = stageOf(state, d, now), stopped = stage === 'Stopped';
          const open = () => show({ kind: 'delivery', id: d.id });
          return (
            <li key={d.id} className={`relative grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-5 py-4 hover:bg-mist ${GRID}`}>
              <button onClick={open} className="text-left font-semibold after:absolute after:inset-0" aria-label={`Open ${d.id}, ${d.from.name} to ${d.to.name}`}>{d.id}
                {(d.priority === 'Critical' || d.priority === 'High') && <span className={`block text-sm font-medium ${d.priority === 'Critical' ? 'text-stop' : 'text-warn'}`}>{d.priority}</span>}
              </button>
              <div className="order-3 col-span-2 min-w-0 lg:order-none lg:col-span-1"><p className="truncate font-semibold">{d.to.name}</p><p className="truncate text-sm text-soft">from {d.from.name}</p></div>
              <div className="order-4 min-w-0 lg:order-none">{vehicle ? <><p className="truncate font-medium">{vehicle.registrationNumber}</p><p className="truncate text-sm text-soft">{drivers.find(x => x.id === d.assignedDriverId)?.name}</p></> : <p className="text-soft">Not assigned</p>}</div>
              <div className="order-5 text-right lg:order-none lg:text-left">
                {d.status === 'In Transit' ? <><p className="font-medium">{stopped ? 'On hold' : stage === 'Arrived' ? 'Now' : formatDuration(etaMinutes(state, d, now))}</p><div className="mt-1.5 max-lg:w-24 lg:mr-4"><Progress done={travelledKm(state, d, now)} total={d.km} stopped={stopped} /></div></>
                  : <p className="font-medium">{d.status === 'Delivered' ? (d.deliveredAt ? shortDate(d.deliveredAt) : 'Done') : `Due ${shortDate(d.deliveryDate)}`}</p>}
              </div>
              <div className="order-2 lg:order-none"><Tag>{stage}</Tag></div>
              <div className="relative order-6 col-span-2 lg:order-none lg:col-span-1 lg:text-right">
                {d.status === 'Pending' && <button className="btn w-full !py-2" onClick={open}>Assign</button>}
                {d.status === 'Assigned' && <button className="btn w-full !py-2" onClick={() => run({ type: 'start', deliveryId: d.id }, `${d.id} is on its way.`)}>Start trip</button>}
                {stopped && <button className="btn w-full !py-2" onClick={() => run({ type: 'resume', deliveryId: d.id }, `${d.id} is moving again.`)}>Resume</button>}
              </div>
            </li>
          );
        })}
      </ul>
      {items.length > limit && <button className="w-full border-t border-line py-4 font-semibold text-accent hover:bg-mist" onClick={() => setLimit(limit + PAGE)}>Show more ({items.length - limit} left)</button>}
    </div>
  );
}
