import { describe, expect, it } from 'vitest';
import { estimateTrip } from './estimate';

const trip = { distanceKm: 100, traffic: 'Heavy', vehicleType: 'Heavy Truck', loadKg: 5000 } as const;
const past = [{ distance_km: 10, minutes: 25, vehicle_type: 'Heavy Truck', load_kg: 100, hour: 9, weekday: 1 }];
const fills = [{ vehicle_id: 'V-101', vehicle_type: 'Heavy Truck', distance_km: 600, used: 150, load_kg: 0 }];
const now = Date.parse('2026-12-29T03:00:00Z');
const answers = (time: object) => ((url: string) => Promise.resolve(new Response(JSON.stringify(url.endsWith('/trip') ? time : { used: 25, source: 'formula', trips: 3, needed: 10, error_percent: null })))) as typeof fetch;

describe('estimateTrip', () => {
  it('uses the time learned from past trips', async () => {
    const fake = answers({ minutes: 200, source: 'learned', trips: 34, needed: 20, error_minutes: 6, formula_error_minutes: 14 });
    expect(await estimateTrip(trip, { trips: past, fills }, now, fake)).toEqual({ etaMinutes: 200, fuel: 25, source: 'learned', trips: 34, needed: 20, errorMinutes: 6, fuelSource: 'formula', fills: 3, fillsNeeded: 10, fuelErrorPercent: null });
  });
  it('sends the trip, the time of day and the past trips through this site', async () => {
    const asked: [string, unknown][] = [];
    await estimateTrip(trip, { trips: past, fills }, now, ((url: string, init: RequestInit) => { asked.push([url, JSON.parse(init.body as string)]); return Promise.resolve(new Response('{}')); }) as typeof fetch);
    expect(asked[0]).toEqual(['/ai/predict/trip', { trip: { distance_km: 100, traffic: 'Heavy', vehicle_type: 'Heavy Truck', load_kg: 5000, hour: 8, weekday: 1 }, history: past }]);
    expect(asked[1]).toEqual(['/ai/predict/fuel-use', { trip: { distance_km: 100, vehicle_type: 'Heavy Truck', vehicle_id: null, load_kg: 5000 }, history: fills }]);
  });
  it('falls back to a labelled estimate when the service is off', async () => {
    const r = await estimateTrip(trip, { trips: past, fills }, now, (() => Promise.reject(new Error('offline'))) as typeof fetch);
    expect(r.source).toBe('estimate');
    expect(r.etaMinutes).toBeGreaterThan(100);
    expect(r.fuel).toBeGreaterThan(0);
  });
});
