export interface Trip {
  distanceKm: number;
  traffic: 'Light' | 'Moderate' | 'Heavy';
  vehicleType: string;
  loadKg: number;
}
export interface Estimate { etaMinutes: number; fuel: number; source: 'service' | 'estimate' }

/** This site passes /ai on to the AI service: vite.config.ts does it locally, scripts/build-vercel.mjs online. */
const SERVICE = '/ai';
const MINUTES_PER_KM = { Light: 1.2, Moderate: 1.55, Heavy: 1.9 };
const FUEL_PER_KM: Record<string, number> = {
  'Heavy Truck': 0.22, 'Medium Truck': 0.15, 'Light Cargo Van': 0.08, 'Electric Delivery Van': 0.24,
};

export async function estimateTrip(trip: Trip, request: typeof fetch = fetch): Promise<Estimate> {
  const post = async (path: string, body: unknown) => {
    const res = await request(SERVICE + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body), signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`${path} returned ${res.status}`);
    return res.json();
  };
  try {
    const [eta, fuel] = await Promise.all([
      post('/predict/eta', { distance_km: trip.distanceKm, traffic_conditions: trip.traffic }),
      post('/predict/fuel', { vehicle_type: trip.vehicleType, distance_km: trip.distanceKm, load_weight_kg: trip.loadKg }),
    ]);
    return { etaMinutes: eta.predicted_arrival_time_minutes, fuel: fuel.expected_fuel_consumption, source: 'service' };
  } catch {
    const perKm = (FUEL_PER_KM[trip.vehicleType] ?? 0.15) * (1 + (trip.loadKg / 10000) * 0.12);
    return {
      etaMinutes: Math.round(trip.distanceKm * MINUTES_PER_KM[trip.traffic]),
      fuel: Math.round(trip.distanceKm * perKm * 10) / 10,
      source: 'estimate',
    };
  }
}
