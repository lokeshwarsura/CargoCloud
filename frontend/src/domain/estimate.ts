import { clock, type DrivenTrip, type FuelUse } from './trips';

export interface Trip {
  distanceKm: number;
  traffic: 'Light' | 'Moderate' | 'Heavy';
  vehicleType: string;
  loadKg: number;
}
/** What the fleet has already done, for the AI to learn from. */
export interface History { trips: DrivenTrip[]; fills: FuelUse[] }
type Learned = 'learned' | 'formula';
/** `learned` from the past, the service's own `formula`, or a rough local `estimate` when it is unreachable. */
export interface Estimate {
  etaMinutes: number; source: Learned | 'estimate'; trips: number; needed: number; errorMinutes: number | null;
  fuel: number; fuelSource: Learned | 'estimate'; fills: number; fillsNeeded: number; fuelErrorPercent: number | null;
}

/** This site passes /ai on to the AI service: vite.config.ts does it locally, scripts/build-vercel.mjs online. */
const SERVICE = '/ai';
const MINUTES_PER_KM = { Light: 1.65, Moderate: 2.1, Heavy: 2.85 };
const FUEL_PER_KM: Record<string, number> = {
  'Heavy Truck': 0.22, 'Medium Truck': 0.15, 'Light Cargo Van': 0.08, 'Electric Delivery Van': 0.24,
};
/** Rough litres, or kWh for electric vans. */
export const roughFuel = (vehicleType: string, km: number, loadKg: number) => km * (FUEL_PER_KM[vehicleType] ?? 0.15) * (1 + (loadKg / 1000) * 0.05);

async function ask(url: string, body: unknown, request: typeof fetch, patience = 8000) {
  const res = await request(url, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body), signal: AbortSignal.timeout(patience),
  });
  if (!res.ok) throw new Error(`${url} returned ${res.status}`);
  return res.json();
}

export const askTime = (trip: Trip, trips: DrivenTrip[], now: number, request: typeof fetch = fetch, service = SERVICE, patience?: number): Promise<{ minutes: number; source: Learned; trips: number; needed: number; error_minutes: number | null }> =>
  ask(`${service}/predict/trip`, { trip: { distance_km: trip.distanceKm, traffic: trip.traffic, vehicle_type: trip.vehicleType, load_kg: trip.loadKg, ...clock(now) }, history: trips }, request, patience);

/** Give `vehicleId` when the truck is known: each truck has its own appetite. */
export const askFuel = (trip: Omit<Trip, 'traffic'> & { vehicleId?: string }, fills: FuelUse[], request: typeof fetch = fetch): Promise<{ used: number; source: Learned; trips: number; needed: number; error_percent: number | null }> =>
  ask(`${SERVICE}/predict/fuel-use`, { trip: { distance_km: trip.distanceKm, vehicle_type: trip.vehicleType, vehicle_id: trip.vehicleId ?? null, load_kg: trip.loadKg }, history: fills }, request);

export async function estimateTrip(trip: Trip, past: History, now: number, request: typeof fetch = fetch): Promise<Estimate> {
  try {
    const [time, fuel] = await Promise.all([askTime(trip, past.trips, now, request), askFuel(trip, past.fills, request)]);
    return {
      etaMinutes: time.minutes, source: time.source, trips: time.trips, needed: time.needed, errorMinutes: time.error_minutes,
      fuel: fuel.used, fuelSource: fuel.source, fills: fuel.trips, fillsNeeded: fuel.needed, fuelErrorPercent: fuel.error_percent,
    };
  } catch {
    return {
      etaMinutes: Math.round(trip.distanceKm * MINUTES_PER_KM[trip.traffic]), source: 'estimate', trips: past.trips.length, needed: 0, errorMinutes: null,
      fuel: Math.round(roughFuel(trip.vehicleType, trip.distanceKm, trip.loadKg) * 10) / 10, fuelSource: 'estimate', fills: past.fills.length, fillsNeeded: 0, fuelErrorPercent: null,
    };
  }
}
