import { useEffect, useState, type FormEvent } from 'react';
import { ArrowUp, LocateFixed, PackagePlus, Search, Shuffle, Trash2 } from 'lucide-react';
import type { VehicleType } from '../data/types';
import { estimateTrip, type Estimate, type Trip } from '../domain/estimate';
import { day } from '../domain/day';
import { SPEED } from '../domain/fleet';
import { bestOrder, fetchRoute, formatDuration, searchPlaces, type LiveRoute, type Pin, type Point } from '../domain/routing';
import { drivenTrips, fuelUse } from '../domain/trips';
import { serverNow, useFleet } from '../store';
import { FormModal } from '../ui/kit';
import { useShell } from '../ui/shell';
import { PinMap, pinLetter } from '../ui/PinMap';

const MAX_PINS = 10;
const coords = (p: Point) => `${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}`;
type Result = { key: string; route?: LiveRoute; error?: string };

export function Planner() {
  const [pins, setPins] = useState<Pin[]>([]);
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<Pin[]>([]);
  const [note, setNote] = useState('');
  const [traffic, setTraffic] = useState<Trip['traffic']>('Moderate');
  const [vehicleType, setVehicleType] = useState<VehicleType>('Heavy Truck');
  const [loadKg, setLoadKg] = useState(1000);
  const [result, setResult] = useState<Result | null>(null);
  const [estimate, setEstimate] = useState<(Estimate & { key: string }) | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [creating, setCreating] = useState(false);
  const { send, vehicles, state } = useFleet();
  const { go, toast } = useShell();
  // The most the chosen kind of truck can carry, going by the trucks in the fleet.
  const sameType = vehicles.filter(v => v.type === vehicleType);
  const maxLoad = Math.max(0, ...(sameType.length ? sameType : vehicles).map(v => v.capacity)) * 1000;
  const badLoad = loadKg < 0 ? 'Load cannot be less than 0 kg.'
    : maxLoad && loadKg > maxLoad ? `A ${vehicleType} carries up to ${maxLoad.toLocaleString('en-US')} kg. Lower the load or choose a bigger truck.` : null;

  const routeKey = `${attempt}|${pins.map(p => `${p.lat},${p.lng}`).join(';')}`;
  const current = result?.key === routeKey ? result : null;
  const route = current?.route;
  // A delivery runs between the first and last pins the route actually uses.
  const stops = route ? pins.filter((_, i) => !route.skipped.includes(i)) : pins;
  const loading = pins.length > 1 && !current;
  const tripKey = `${routeKey}|${traffic}|${vehicleType}|${loadKg}`;
  const trip = estimate?.key === tripKey && !badLoad ? estimate : null;

  // Recalculate as soon as the pins change; an answer for old pins is thrown away.
  useEffect(() => {
    if (pins.length < 2) return;
    const abort = new AbortController();
    const timer = setTimeout(() => {
      fetchRoute(pins, fetch, abort.signal)
        .then(route => { if (!abort.signal.aborted) setResult({ key: routeKey, route }); })
        .catch((e: Error) => { if (!abort.signal.aborted) setResult({ key: routeKey, error: e.message }); });
    }, 300);
    return () => { clearTimeout(timer); abort.abort(); };
  }, [routeKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!route || badLoad) return;
    let stale = false;
    const timer = setTimeout(() => {
      estimateTrip({ distanceKm: route.km, traffic, vehicleType, loadKg }, { trips: drivenTrips(state), fills: fuelUse(state) }, serverNow()).then(e => { if (!stale) setEstimate({ ...e, key: tripKey }); });
    }, 300);
    return () => { stale = true; clearTimeout(timer); };
  }, [tripKey, route]); // eslint-disable-line react-hooks/exhaustive-deps

  const add = (pin: Pin) => {
    if (pins.length >= MAX_PINS) return setNote(`A route can have up to ${MAX_PINS} pins.`);
    setNote('');
    setPins(p => [...p, pin]);
  };
  const move = (i: number, at: Point) => setPins(p => p.map((pin, n) => (n === i ? { ...at, name: coords(at) } : pin)));

  const search = async (e: FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setNote('Searching…');
    try {
      const places = await searchPlaces(query.trim());
      setFound(places);
      setNote(places.length ? '' : 'Nothing found. Try another name, or click the map.');
    } catch (err) {
      setNote((err as Error).message);
    }
  };

  const optimise = async () => {
    setNote('Finding the best order…');
    try {
      const ordered = await bestOrder(pins);
      const same = ordered.every((p, i) => p === pins[i]);
      // Pins moved while waiting win over an answer for the old ones.
      setPins(now => (now === pins ? ordered : now));
      setNote(same ? 'The stops are already in the best order.' : 'Stops reordered for a shorter drive.');
    } catch (err) {
      setNote((err as Error).message);
    }
  };

  const locate = () => {
    setNote('Finding your location…');
    navigator.geolocation.getCurrentPosition(
      ({ coords: c }) => add({ lat: +c.latitude.toFixed(5), lng: +c.longitude.toFixed(5), name: 'My location' }),
      () => setNote('Your location is not available. Allow location access, or click the map.'),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  return (
    <div className="flex min-h-full flex-col lg:grid lg:h-full lg:min-h-0 lg:grid-cols-[26rem_1fr]">
      <PinMap pins={pins} path={route?.path ?? []} onAdd={at => add({ ...at, name: coords(at) })} onMove={move} className="h-[48dvh] w-full flex-none lg:order-2 lg:h-full" />

      <section aria-label="Route" className="space-y-6 p-4 lg:order-1 lg:overflow-y-auto lg:border-r lg:border-line lg:p-6">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold">Plan a route</h1>
          {pins.length > 0 && <button className="btn-quiet" onClick={() => { setPins([]); setNote(''); }}>Clear all</button>}
        </div>
        <div className="space-y-2">
          <form onSubmit={search} className="flex gap-2">
            <input aria-label="Search for a place" placeholder="Search for a place" value={query} onChange={e => setQuery(e.target.value)} />
            <button className="btn" aria-label="Search"><Search size={17} /></button>
            <button type="button" className="btn-quiet" aria-label="Use my location" title="Use my location" onClick={locate}><LocateFixed size={17} /></button>
          </form>
          {found.length > 0 && (
            <ul className="card divide-y divide-line overflow-hidden text-sm">
              {found.map(p => <li key={`${p.lat},${p.lng}`}><button className="w-full px-3 py-2.5 text-left font-semibold hover:bg-mist" onClick={() => { add(p); setFound([]); setQuery(''); }}>{p.name}</button></li>)}
            </ul>
          )}
          {note && <p role="status" className="text-sm text-soft">{note}</p>}
        </div>

        {pins.length ? (
          <ol className="relative space-y-3 before:absolute before:top-4 before:bottom-4 before:left-[15px] before:w-0.5 before:bg-ink">
            {pins.map((pin, i) => (
              <li key={i} className="relative flex items-center gap-3">
                <span className="grid h-8 w-8 flex-none place-items-center rounded-full bg-ink text-sm font-bold text-white ring-4 ring-white">{pinLetter(i)}</span>
                <span className="min-w-0 flex-1 truncate font-semibold" title={pin.name}>{pin.name}</span>
                <button className="btn-icon -my-1" aria-label={`Move pin ${pinLetter(i)} up`} disabled={i === 0} onClick={() => setPins(p => p.map((x, n) => (n === i - 1 ? p[i] : n === i ? p[i - 1] : x)))}><ArrowUp size={17} /></button>
                <button className="btn-icon -my-1 -ml-3 hover:!text-stop" aria-label={`Remove pin ${pinLetter(i)}`} onClick={() => setPins(p => p.filter((_, n) => n !== i))}><Trash2 size={17} /></button>
              </li>
            ))}
          </ol>
        ) : <p className="text-soft">Tap the map to drop your start pin, then tap again for each stop. Drag a pin to move it.</p>}

        {pins.length > 0 && (
          <div role="status" className="rounded-2xl bg-mist p-5">
            {route ? (
              <dl className="grid grid-cols-3 gap-3">
                {[['Distance', `${route.km.toLocaleString('en-IN')} km`], ['Driving time', trip ? formatDuration(trip.etaMinutes) : '–'], [vehicleType === 'Electric Delivery Van' ? 'Energy' : 'Fuel', trip ? `${trip.fuel.toLocaleString('en-IN', { maximumFractionDigits: 1 })} ${vehicleType === 'Electric Delivery Van' ? 'kWh' : 'L'}` : '–']].map(([name, value]) => (
                  <div key={name}><dt className="text-sm text-soft">{name}</dt><dd className="mt-0.5 text-xl leading-tight font-bold">{value}</dd></div>
                ))}
              </dl>
            ) : <p className="font-medium">{loading ? 'Finding the road route…' : current?.error ? 'No route yet' : 'Drop a second pin to get a route.'}</p>}
          </div>
        )}
        {route?.offRoad.map(o => (
          <p key={o.pin} role="alert" className="text-sm font-bold text-stop">Pin {pinLetter(o.pin)} is {o.km} km from the nearest road the route can use. It goes as close as that road allows.</p>
        ))}
        {route?.skipped.map(i => (
          <p key={i} role="alert" className="text-sm font-bold text-stop">Pin {pinLetter(i)} cannot be reached by road from the others, so the route leaves it out.</p>
        ))}
        {current?.error && <p role="alert" className="text-sm font-bold text-stop">{current.error} <button className="underline" onClick={() => setAttempt(a => a + 1)}>Try again</button></p>}
        {pins.length > 3 && <button className="btn-quiet w-full" onClick={optimise}><Shuffle size={16} /> Best stop order</button>}

        <div className="grid grid-cols-2 gap-3 border-t border-line pt-5">
          <label className="col-span-2 text-sm font-bold">Truck type
            <select value={vehicleType} onChange={e => setVehicleType(e.target.value as VehicleType)} className="mt-1 font-normal">
              {Object.keys(SPEED).map(t => <option key={t}>{t}</option>)}
            </select>
          </label>
          <label className="text-sm font-bold">Traffic
            <select value={traffic} onChange={e => setTraffic(e.target.value as Trip['traffic'])} className="mt-1 font-normal">
              <option>Light</option><option>Moderate</option><option>Heavy</option>
            </select>
          </label>
          <label className="text-sm font-bold">Load (kg)
            <input type="number" min={0} max={maxLoad || undefined} aria-invalid={!!badLoad} value={loadKg} onChange={e => setLoadKg(Number(e.target.value))} className="mt-1 font-normal" />
          </label>
          {badLoad && <p role="alert" className="col-span-2 text-sm font-bold text-stop">{badLoad}</p>}
        </div>
        {pins.length > 1 && <button className="btn w-full !py-3" disabled={!route || !!badLoad} onClick={() => setCreating(true)}><PackagePlus size={17} /> Create delivery from this route</button>}
        {trip && <p className="text-sm text-soft">{trip.source === 'learned' ? `Driving time is learned from your last ${trip.trips} tracked trips, and is usually within ${Math.max(1, Math.round(trip.errorMinutes!))} min. It assumes you leave now.`
          : trip.source === 'estimate' ? 'The AI service did not answer, so time and fuel are a rough built-in estimate.'
            : trip.trips < trip.needed ? `Driving time is a formula for now. The AI has ${trip.trips} of the ${trip.needed} tracked trips it needs to learn from. A trip counts when the driver shares their location from pickup to drop-off.`
              : `Driving time is a formula, because it still beats what the AI learned from ${trip.trips} tracked trips.`}</p>}
        {trip && trip.fuelSource !== 'estimate' && <p className="text-sm text-soft">{trip.fuelSource === 'learned' ? `Fuel is learned from ${trip.fills} full-tank fill-ups, and is usually within ${Math.max(1, Math.round(trip.fuelErrorPercent!))}%.`
          : trip.fills < trip.fillsNeeded ? `Fuel is a formula for now. The AI has ${trip.fills} of the ${trip.fillsNeeded} measurements it needs. Each one is a truck filled to the top twice in a row, with the odometer logged both times.`
            : `Fuel is a formula, because it still beats what the AI learned from ${trip.fills} fill-ups.`}</p>}
      </section>
      {creating && route && <FormModal title="Create delivery" save="Create delivery" onClose={() => setCreating(false)}
        fields={[
          { name: 'from', label: 'Pickup name', value: stops[0].name, wide: true },
          { name: 'to', label: 'Destination name', value: stops[stops.length - 1].name, wide: true },
          { name: 'packageWeight', label: 'Weight (kg)', type: 'number', value: loadKg },
          { name: 'priority', label: 'Priority', options: ['Low', 'Medium', 'High', 'Critical'], value: 'Medium' },
          { name: 'deliveryDate', label: 'Due date', type: 'date', value: day(), wide: true },
        ]}
        onSave={v => {
          const refusal = send({ type: 'createDelivery', data: {
            from: { ...stops[0], name: v.from }, to: { ...stops[stops.length - 1], name: v.to }, path: route.path, km: route.km,
            packageWeight: Number(v.packageWeight), priority: v.priority as 'Low', deliveryDate: v.deliveryDate,
          } });
          if (!refusal) { toast('Delivery created. It now needs a truck.'); go('deliveries'); }
          return refusal;
        }} />}
    </div>
  );
}
