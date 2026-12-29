import { describe, expect, it } from 'vitest';
import { estimateTrip } from './estimate';

const trip = { distanceKm: 100, traffic: 'Heavy', vehicleType: 'Heavy Truck', loadKg: 5000 } as const;
const past = [{ distance_km: 10, minutes: 25, vehicle_type: 'Heavy Truck', load_kg: 100, hour: 9, weekday: 1 }];
const now = Date.parse('2026-12-29T03:00:00Z');
const answers = (time: object) => ((url: string) => Promise.resolve(new Response(JSON.stringify(url.endsWith('/trip') ? time : { expected_fuel_consumption: 25 })))) as typeof fetch;

describe('estimateTrip', () => {
  it('uses the time learned from past trips', async () => {
    const fake = answers({ minutes: 200, source: 'learned', trips: 34, needed: 20, error_minutes: 6, formula_error_minutes: 14 });
    expect(await estimateTrip(trip, past, now, fake)).toEqual({ etaMinutes: 200, fuel: 25, source: 'learned', trips: 34, needed: 20, errorMinutes: 6 });
  });
  it('sends the trip, the time of day and the past trips through this site', async () => {
    const asked: [string, unknown][] = [];
    await estimateTrip(trip, past, now, ((url: string, init: RequestInit) => { asked.push([url, JSON.parse(init.body as string)]); return Promise.resolve(new Response('{}')); }) as typeof fetch);
    expect(asked[0]).toEqual(['/ai/predict/trip', { trip: { distance_km: 100, traffic: 'Heavy', vehicle_type: 'Heavy Truck', load_kg: 5000, hour: 8, weekday: 1 }, history: past }]);
    expect(asked[1][0]).toBe('/ai/predict/fuel');
  });
  it('falls back to a labelled estimate when the service is off', async () => {
    const r = await estimateTrip(trip, past, now, (() => Promise.reject(new Error('offline'))) as typeof fetch);
    expect(r.source).toBe('estimate');
    expect(r.etaMinutes).toBeGreaterThan(100);
    expect(r.fuel).toBeGreaterThan(0);
  });
});
