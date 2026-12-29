import { useEffect, useState } from 'react';
import { Check, Link2, Sparkles } from 'lucide-react';
import { PLACES, place } from '../data/places';
import type { Delivery, Vehicle } from '../data/types';
import { paperProblem, suggestAssignment, tripCost } from '../domain/advice';
import { day } from '../domain/day';
import { etaMinutes, stageOf, travelledKm } from '../domain/fleet';
import { driveMinutes, fuelUse } from '../domain/trips';
import { askFuel } from '../domain/estimate';
import { pointAt } from '../domain/geo';
import { routeBetween } from '../data/roads';
import { formatDuration } from '../domain/routing';
import { api, serverNow, useFleet } from '../store';
import { Drawer, Fact, FormModal, Progress, Tag, kg, niceDate, rupees, useNow } from './kit';
import { RouteMap } from './RouteMap';
import { useShell } from './shell';

function Proof({ delivery }: { delivery: Delivery }) {
  const [result, setResult] = useState<{ image?: string; error?: string }>({});
  useEffect(() => {
    let gone = false;
    api(`/api/proof/${delivery.id}`).then(r => { if (!gone) setResult({ image: r.image }); }).catch((e: Error) => { if (!gone) setResult({ error: e.message }); });
    return () => { gone = true; };
  }, [delivery.id]);
  return (
    <section>
      <h3 className="mb-2 text-lg font-bold">Proof of delivery</h3>
      <p className="mb-3 text-soft">Received by {delivery.receivedBy}{delivery.deliveredAt && ` on ${new Date(delivery.deliveredAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}`}</p>
      {result.image ? <img src={result.image} alt="Signature or photo taken at delivery" className="card w-full" /> : <p className="text-sm text-soft">{result.error ?? 'Loading…'}</p>}
    </section>
  );
}

const NO_ROAD: [number, number][] = [];
/** The road of a delivery. A finished one arrives without it, so it is fetched when opened. */
function useRoad(d?: Delivery) {
  const [road, setRoad] = useState<{ id: string; path: [number, number][] } | null>(null);
  const missing = d && !d.path.length ? d.id : null;
  useEffect(() => {
    if (!missing) return;
    let gone = false;
    api(`/api/path/${missing}`).then(r => { if (!gone) setRoad({ id: missing, path: r.path }); }).catch(() => { /* the rest of the panel still works */ });
    return () => { gone = true; };
  }, [missing]);
  return missing ? (road?.id === missing ? road.path : NO_ROAD) : d?.path ?? NO_ROAD;
}

function Assign({ delivery }: { delivery: Delivery }) {
  const { state, vehicles, drivers } = useFleet();
  const { run } = useShell();
  const now = serverNow();
  const idea = suggestAssignment(state, delivery, now);
  const [picked, setPicked] = useState<{ driverId?: string; vehicleId?: string }>({});
  if ('problem' in idea) return <p role="alert" className="rounded-2xl bg-[#fde8e6] p-4 font-medium text-stop">{idea.problem}</p>;
  const trucks = vehicles.filter(v => v.status === 'Available' && v.capacity * 1000 >= delivery.packageWeight && !paperProblem(v, undefined, now));
  const free = drivers.filter(d => d.status === 'Idle' && d.licenseExpiry >= day(now));
  const vehicleId = trucks.some(v => v.id === picked.vehicleId) ? picked.vehicleId! : idea.vehicleId;
  const driverId = free.some(d => d.id === picked.driverId) ? picked.driverId! : idea.driverId;
  return (
    <section className="space-y-4 rounded-2xl bg-mist p-5">
      <h3 className="text-lg font-bold">Assign a truck and driver</h3>
      <p className="flex gap-2 text-[15px]"><Sparkles size={18} className="mt-0.5 flex-none text-accent" />{idea.reason}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-semibold">Truck<select className="mt-1 font-normal" value={vehicleId} onChange={e => setPicked({ ...picked, vehicleId: e.target.value })}>{trucks.map(v => <option key={v.id} value={v.id}>{v.registrationNumber}, {v.capacity} t</option>)}</select></label>
        <label className="text-sm font-semibold">Driver<select className="mt-1 font-normal" value={driverId} onChange={e => setPicked({ ...picked, driverId: e.target.value })}>{free.map(d => <option key={d.id} value={d.id}>{d.name}, score {d.performanceScore}</option>)}</select></label>
      </div>
      <button className="btn w-full !py-3" onClick={() => run({ type: 'assign', deliveryId: delivery.id, vehicleId, driverId }, `${delivery.id} is assigned.`)}>Assign to {delivery.id}</button>
    </section>
  );
}

const STEPS = ['Pending', 'Assigned', 'In Transit', 'Delivered'] as const;
const STEP_NAMES = ['Created', 'Assigned', 'On the road', 'Delivered'];

/** Fuel money for one trip: the rough figure at once, then the learned one when the AI service has it. */
function FuelCost({ delivery: d, truck }: { delivery: Delivery; truck: Vehicle }) {
  const { state } = useFleet();
  const [learned, setLearned] = useState<{ key: string; used: number; fills: number } | null>(null);
  const fills = fuelUse(state), key = `${d.id}|${truck.id}|${fills.length}`;
  useEffect(() => {
    let stale = false;
    askFuel({ distanceKm: d.km, vehicleType: truck.type, vehicleId: truck.id, loadKg: d.packageWeight }, fills)
      .then(r => { if (!stale && r.source === 'learned') setLearned({ key, used: r.used, fills: r.trips }); })
      .catch(() => { /* the rough figure stays */ });
    return () => { stale = true; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const now = learned?.key === key ? learned : null;
  return <>{rupees(tripCost(state, truck, d.km, d.packageWeight, now?.used))}{now && <span className="block text-sm font-normal text-soft">Learned from {now.fills} fill-ups</span>}</>;
}

export function DeliveryPanel({ id }: { id: string }) {
  const { state, deliveries, vehicles, drivers, send } = useFleet();
  const { show, ask, toast, run } = useShell();
  const now = useNow();
  const d = deliveries.find(x => x.id === id);
  const road = useRoad(d);
  const close = () => show(null);
  if (!d) return <Drawer title={id} onClose={close}><p>This delivery no longer exists.</p></Drawer>;

  const stage = stageOf(state, d, now), moving = d.status === 'In Transit', stopped = stage === 'Stopped';
  const vehicle = vehicles.find(v => v.id === d.assignedVehicleId), driver = drivers.find(x => x.id === d.assignedDriverId);
  const done = travelledKm(state, d, now);
  const idea = vehicle ? null : suggestAssignment(state, d, now);
  const costTruck = vehicle ?? (idea && 'vehicleId' in idea ? vehicles.find(v => v.id === idea.vehicleId) : undefined);
  const at = STEPS.indexOf(d.status);
  const copy = async () => {
    const link = `${location.origin}/?track=${d.trackToken}`;
    try { await navigator.clipboard.writeText(link); toast('Tracking link copied.'); } catch { toast(link); }
  };

  return (
    <Drawer title={d.id} onClose={close}>
      <header>
        <Tag>{stage}</Tag>
        <h3 className="mt-3 text-3xl leading-tight font-bold">{d.to.name}</h3>
        <p className="mt-1 text-lg text-soft">from {d.from.name}</p>
      </header>
      {moving && (
        <div>
          <p className="mb-2 flex justify-between"><b>{stopped ? 'Waiting for a repair' : stage === 'Arrived' ? 'Waiting for the driver to confirm' : `${formatDuration(etaMinutes(state, d, now))} away`}</b><span className="text-soft">{(d.km - done).toFixed(1)} km left{d.gps && ', live GPS'}</span></p>
          <Progress done={done} total={d.km} stopped={stopped} />
        </div>
      )}
      <RouteMap path={road} truck={moving ? d.gps ?? pointAt(d.path, d.km, done) : null} className="h-56 w-full rounded-2xl" />
      {d.status === 'Pending' && <Assign delivery={d} />}
      <ol className="grid grid-cols-4 gap-2">
        {STEPS.map((step, i) => (
          <li key={step} aria-current={i === at ? 'step' : undefined} className={`border-t-4 pt-2 text-sm ${i <= at ? 'border-ink font-semibold' : 'border-line text-soft'}`}>{i < at && <Check size={14} className="mr-1 inline" aria-label="Done" />}{STEP_NAMES[i]}</li>
        ))}
      </ol>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-5">
        <Fact name="Truck">{vehicle ? <button className="link" onClick={() => show({ kind: 'vehicle', id: vehicle.id })}>{vehicle.registrationNumber}</button> : 'Not assigned'}</Fact>
        <Fact name="Driver">{driver ? <>{driver.name}<a className="link block text-sm" href={`tel:${driver.phone.replace(/\s/g, '')}`}>{driver.phone}</a></> : 'Not assigned'}</Fact>
        <Fact name="Load">{kg(d.packageWeight)}</Fact>
        <Fact name="Distance">{d.km} km</Fact>
        {!!d.log?.plannedMinutes && <Fact name="Predicted driving time">{formatDuration(d.log.plannedMinutes)}<span className="block text-sm font-normal text-soft">Learned from past trips</span></Fact>}
        {driveMinutes(d) !== null && <Fact name="Actual driving time">{formatDuration(driveMinutes(d)!)}</Fact>}
        <Fact name="Estimated fuel cost">{costTruck ? <FuelCost delivery={d} truck={costTruck} /> : 'Needs a truck'}</Fact>
        <Fact name="Due">{niceDate(d.deliveryDate)}, {d.priority.toLowerCase()} priority</Fact>
      </dl>
      {d.receivedBy && <Proof delivery={d} />}
      <div className="grid gap-2">
        {d.status === 'Assigned' && <button className="btn !py-3" onClick={() => run({ type: 'start', deliveryId: d.id }, `${d.id} is on its way.`)}>Start trip</button>}
        {stopped && <button className="btn !py-3" onClick={() => run({ type: 'resume', deliveryId: d.id }, `${d.id} is moving again.`)}>Truck fixed, resume trip</button>}
        <button className="btn-quiet" onClick={copy}><Link2 size={17} /> Copy customer tracking link</button>
        {moving && <button className="btn-quiet" onClick={() => ask({ title: `Mark ${d.id} delivered?`, body: 'The driver normally does this with a signature or photo. Doing it here records no proof.', yes: 'Mark delivered', onYes: () => run({ type: 'deliver', deliveryId: d.id }, `${d.id} is delivered.`) })}>Mark delivered without proof</button>}
        {d.status !== 'Delivered' && <button className="btn-quiet !bg-transparent !text-stop" onClick={() => ask({ title: `Cancel ${d.id}?`, body: `The delivery to ${d.to.name} will be removed and its truck and driver become free.`, yes: 'Cancel delivery', danger: true, onYes: () => { const no = send({ type: 'cancelDelivery', deliveryId: d.id }); toast(no ?? `${d.id} is cancelled.`); if (!no) close(); } })}>Cancel delivery</button>}
      </div>
    </Drawer>
  );
}

export function NewDelivery() {
  const { send } = useFleet();
  const { show, toast, go } = useShell();
  const places = PLACES.map(p => ({ value: p.id, label: p.name }));
  return (
    <FormModal title="New delivery" save="Create delivery" onClose={() => show(null)}
      note={<p className="text-soft">Somewhere else? <button type="button" className="link" onClick={() => go('planner')}>Drop pins in the planner</button></p>}
      fields={[
        { name: 'pickupId', label: 'Pickup', options: places, wide: true },
        { name: 'destId', label: 'Destination', options: places, value: 'cp', wide: true },
        { name: 'packageWeight', label: 'Weight (kg)', type: 'number', value: 500 },
        { name: 'priority', label: 'Priority', options: ['Low', 'Medium', 'High', 'Critical'], value: 'Medium' },
        { name: 'deliveryDate', label: 'Due date', type: 'date', value: day(), wide: true },
      ]}
      onSave={v => {
        if (v.pickupId === v.destId) return 'Pickup and destination must be different places.';
        const pin = (key: string) => { const p = place(key); return { name: p.name, lat: p.lat, lng: p.lng }; };
        const road = routeBetween(v.pickupId, v.destId);
        const refusal = send({ type: 'createDelivery', data: { from: pin(v.pickupId), to: pin(v.destId), path: road.path, km: road.km, packageWeight: Number(v.packageWeight), priority: v.priority as Delivery['priority'], deliveryDate: v.deliveryDate } });
        if (!refusal) toast('Delivery created. It now needs a truck.');
        return refusal;
      }} />
  );
}
