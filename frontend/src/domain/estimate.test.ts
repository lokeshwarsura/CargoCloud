import { describe, expect, it } from 'vitest';
import { estimateTrip } from './estimate';

const trip = { distanceKm: 100, traffic: 'Heavy', vehicleType: 'Heavy Truck', loadKg: 5000 } as const;
const ok = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body)));

describe('estimateTrip', () => {
  it('uses the AI service when it answers', async () => {
    const fake = ((url: string) => url.endsWith('/eta')
      ? ok({ predicted_arrival_time_minutes: 200 })
      : ok({ expected_fuel_consumption: 25 })) as typeof fetch;
    expect(await estimateTrip(trip, fake)).toEqual({ etaMinutes: 200, fuel: 25, source: 'service' });
  });
  it('falls back to a labelled estimate when the service is off', async () => {
    const fake = (() => Promise.reject(new Error('offline'))) as typeof fetch;
    const r = await estimateTrip(trip, fake);
    expect(r.source).toBe('estimate');
    expect(r.etaMinutes).toBeGreaterThan(100);
    expect(r.fuel).toBeGreaterThan(0);
  });
});
