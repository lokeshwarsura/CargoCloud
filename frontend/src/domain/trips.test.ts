import { describe, expect, it } from 'vitest';
import { seed } from '../data/seed';
import { reduce, stageOf, type Action, type FleetState } from './fleet';
import { clock, driveMinutes, drivenTrips } from './trips';

const T0 = Date.parse('2026-12-29T03:00:00.000Z'), MIN = 60_000; // 8:30 in India, a Tuesday
const run = (s: FleetState, a: Action, at: number) => reduce(s, a, { at: new Date(at).toISOString(), token: 't' });
const find = (s: FleetState) => s.deliveries.find(d => d.id === 'DEL-304')!;
const start = () => {
  const s = run(seed(T0), { type: 'assign', deliveryId: 'DEL-304', driverId: 'D-203', vehicleId: 'V-105' }, T0);
  return run(s, { type: 'start', deliveryId: 'DEL-304' }, T0);
};
const gps = (s: FleetState, at: { lat: number; lng: number }, time: number) => run(s, { type: 'gps', deliveryId: 'DEL-304', lat: at.lat, lng: at.lng }, time);
const deliver = (s: FleetState, time: number) => run(s, { type: 'deliver', deliveryId: 'DEL-304', receivedBy: 'Ravi' }, time);

describe('drivenTrips', () => {
  it('records the time from leaving to arriving, not to the signature', () => {
    let s = gps(start(), find(start()).from, T0 + MIN);
    s = deliver(gps(s, find(s).to, T0 + 50 * MIN), T0 + 65 * MIN);
    expect(driveMinutes(find(s))).toBe(50);
    expect(drivenTrips(s)).toEqual([{ distance_km: find(s).km, minutes: 50, vehicle_type: 'Heavy Truck', load_kg: 1200, hour: 8, weekday: 1 }]);
  });
  it('leaves out the time spent broken down', () => {
    let s = gps(start(), find(start()).from, T0 + MIN);
    s = run(s, { type: 'incident', deliveryId: 'DEL-304', text: 'Flat tyre', driverName: 'V' }, T0 + 10 * MIN);
    s = run(s, { type: 'resume', deliveryId: 'DEL-304' }, T0 + 40 * MIN);
    s = deliver(gps(s, find(s).to, T0 + 80 * MIN), T0 + 81 * MIN);
    expect(drivenTrips(s)[0].minutes).toBe(50);
  });
  it('ignores simulated trips and phones that were never at the pickup', () => {
    expect(drivenTrips(deliver(start(), T0 + 50 * MIN))).toEqual([]);
    expect(drivenTrips(deliver(gps(start(), find(start()).to, T0 + 50 * MIN), T0 + 51 * MIN))).toEqual([]);
  });
  it('ignores impossible speeds', () => {
    const s = gps(start(), find(start()).from, T0);
    expect(drivenTrips(deliver(gps(s, find(s).to, T0 + 3 * MIN), T0 + 4 * MIN))).toEqual([]);
  });
  it('does not call a phone in another city arrived', () => {
    const s = gps(start(), { lat: 28.6, lng: 60 }, T0 + MIN);
    expect(stageOf(s, find(s), T0 + MIN)).toBe('In Transit');
  });
});

it('tells the hour and weekday in India', () => {
  expect(clock(T0)).toEqual({ hour: 8, weekday: 1 });
  expect(clock(Date.parse('2026-12-27T20:00:00Z'))).toEqual({ hour: 1, weekday: 0 });
});
