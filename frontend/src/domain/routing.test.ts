import { describe, expect, it } from 'vitest';
import { bestOrder, fetchRoute, formatDuration, searchPlaces } from './routing';

const reply = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }));
const pins = [{ lat: 28.4, lng: 77.0 }, { lat: 28.5, lng: 77.1 }, { lat: 28.6, lng: 77.2 }];

describe('fetchRoute', () => {
  it('asks for a road route through every pin in order and reads it back as lat/lng', async () => {
    let asked = '';
    const fake = ((url: string) => {
      asked = url;
      return reply({ code: 'Ok', routes: [{ distance: 31240, duration: 2710, geometry: { coordinates: [[77.0, 28.4], [77.2, 28.6]] } }] });
    }) as typeof fetch;
    expect(await fetchRoute(pins, fake)).toEqual({ km: 31.2, minutes: 45, path: [[28.4, 77.0], [28.6, 77.2]], offRoad: [], skipped: [] });
    expect(asked).toContain('/77,28.4;77.1,28.5;77.2,28.6?');
  });
  it('reports pins that the road route does not reach', async () => {
    const fake = (() => reply({ code: 'Ok', waypoints: [{ distance: 40 }, { distance: 684300 }, { distance: 999 }], routes: [{ distance: 1000, duration: 60, geometry: { coordinates: [[77.0, 28.4], [77.2, 28.6]] } }] })) as typeof fetch;
    expect((await fetchRoute(pins, fake)).offRoad).toEqual([{ pin: 1, km: 684 }]);
  });
  it('leaves out a pin that no road reaches and routes the rest', async () => {
    const asked: string[] = [];
    const four = [...pins, { lat: 7.0, lng: 80.0 }];
    const fake = ((url: string) => {
      asked.push(url);
      if (url.includes('/table/')) return reply({ code: 'Ok', durations: [[0, 9, null, 9], [9, 0, null, 9], [null, null, 0, null], [9, 9, null, 0]] });
      if (url.includes('77.2,28.6')) return reply({ code: 'NoRoute' }, 400);
      return reply({ code: 'Ok', waypoints: [{ distance: 5 }, { distance: 5 }, { distance: 5000 }], routes: [{ distance: 1000, duration: 60, geometry: { coordinates: [[77.0, 28.4], [80.0, 7.0]] } }] });
    }) as typeof fetch;
    const route = await fetchRoute(four, fake);
    expect(route.skipped).toEqual([2]);
    expect(route.offRoad).toEqual([{ pin: 3, km: 5 }]);
    expect(asked[2]).toContain('/77,28.4;77.1,28.5;80,7?');
  });
  it('keeps the line for a very long route small enough to save', async () => {
    const coordinates = Array.from({ length: 30000 }, (_, i) => [70 + i / 3000, 20 + Math.sin(i / 8) / 100]);
    const fake = (() => reply({ code: 'Ok', routes: [{ distance: 3_000_000, duration: 100, geometry: { coordinates } }] })) as typeof fetch;
    expect((await fetchRoute(pins, fake)).path.length).toBeLessThanOrEqual(2000);
  });
  it('explains when there is no road between the pins', async () => {
    const fake = (() => reply({ code: 'NoRoute' }, 400)) as typeof fetch;
    await expect(fetchRoute(pins, fake)).rejects.toThrow('No road route');
  });
  it('explains when the routing service cannot be reached', async () => {
    const fake = (() => Promise.reject(new TypeError('offline'))) as typeof fetch;
    await expect(fetchRoute(pins, fake)).rejects.toThrow('routing service');
  });
});

describe('searchPlaces', () => {
  it('returns named points', async () => {
    const fake = (() => reply([{ display_name: 'Cyber Hub, DLF Phase 2, Gurugram, Haryana, India', lat: '28.495', lon: '77.089' }])) as typeof fetch;
    expect(await searchPlaces('cyber hub', fake)).toEqual([{ name: 'Cyber Hub, DLF Phase 2, Gurugram', lat: 28.495, lng: 77.089 }]);
  });
});

describe('bestOrder', () => {
  it('keeps the first and last pin and reorders the stops', async () => {
    const fake = (() => reply({ code: 'Ok', waypoints: [{ waypoint_index: 0 }, { waypoint_index: 2 }, { waypoint_index: 1 }, { waypoint_index: 3 }] })) as typeof fetch;
    expect(await bestOrder(['a', 'b', 'c', 'd'].map((name, i) => ({ name, lat: i, lng: i })), fake)).toMatchObject([{ name: 'a' }, { name: 'c' }, { name: 'b' }, { name: 'd' }]);
  });
});

describe('formatDuration', () => {
  it('uses the largest sensible units', () => {
    expect([45, 60, 147, 1440, 39961].map(formatDuration)).toEqual(['45 min', '1 h', '2 h 27 min', '1 d', '27 d 18 h']);
  });
});
