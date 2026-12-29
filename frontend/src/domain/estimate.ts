import { clock, type DrivenTrip } from './trips';

export interface Trip {
  distanceKm: number;
  traffic: 'Light' | 'Moderate' | 'Heavy';
  vehicleType: string;
  loadKg: number;
}
/** `learned` from past trips, the service's own `formula`, or a rough local `estimate` when it is unreachable. */
export interface Estimate { etaMinutes: number; fuel: number; source: 'learned' | 'formula' | 'estimate'; trips: number; needed: number; errorMinutes: number | null }

/** This site passes /ai on to the AI service: vite.config.ts does it locally, scripts/build-vercel.mjs online. */
const SERVICE = '/ai';
const MINUTES_PER_KM = { Light: 1.65, Moderate: 2.1, Heavy: 2.85 };
const FUEL_PER_KM: Record<string, number> = {
  'Heavy Truck': 0.22, 'Medium Truck': 0.15, 'Light Cargo Van': 0.08, 'Electric Delivery Van': 0.24,
};

export async function estimateTrip(trip: Trip, history: DrivenTrip[], now: number, request: typeof fetch = fetch): Promise<Estimate> {
  const post = async (path: string, body: unknown) => {
    const res = await request(SERVICE + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body), signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`${path} returned ${res.status}`);
    return res.json();
  };
  const about = { distance_km: trip.distanceKm, vehicle_type: trip.vehicleType };
  try {
    const [time, fuel] = await Promise.all([
      post('/predict/trip', { trip: { ...about, traffic: trip.traffic, load_kg: trip.loadKg, ...clock(now) }, history }),
      post('/predict/fuel', { ...about, load_weight_kg: trip.loadKg }),
    ]);
    return { etaMinutes: time.minutes, fuel: fuel.expected_fuel_consumption, source: time.source, trips: time.trips, needed: time.needed, errorMinutes: time.error_minutes };
  } catch {
    const perKm = (FUEL_PER_KM[trip.vehicleType] ?? 0.15) * (1 + (trip.loadKg / 1000) * 0.05);
    return {
      etaMinutes: Math.round(trip.distanceKm * MINUTES_PER_KM[trip.traffic]),
      fuel: Math.round(trip.distanceKm * perKm * 10) / 10,
      source: 'estimate', trips: history.length, needed: 0, errorMinutes: null,
    };
  }
}
