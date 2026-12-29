import { describe, expect, it } from 'vitest';
import { seed } from '../data/seed';
import { reduce, stageOf, type Action, type FleetState } from './fleet';
import { check, etaMinutes, travelledKm } from './fleet';
import { clock, driveMinutes, drivenTrips, fuelUse } from './trips';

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

describe('learned arrival times', () => {
  const learned = () => run(run(seed(T0), { type: 'assign', deliveryId: 'DEL-304', driverId: 'D-203', vehicleId: 'V-105' }, T0), { type: 'start', deliveryId: 'DEL-304', minutes: 90 }, T0);
  it('counts down from the predicted time, and the truck keeps pace with it', () => {
    const s = { ...learned(), pace: 1 };
    expect(etaMinutes(s, find(s), T0)).toBe(90);
    expect(etaMinutes(s, find(s), T0 + 30 * MIN)).toBe(60);
    expect(travelledKm(s, find(s), T0 + 45 * MIN)).toBeCloseTo(find(s).km / 2);
  });
  it('uses the usual speed when nothing was learned', () => {
    expect(find(start()).log!.plannedMinutes).toBeNull();
    expect(etaMinutes(start(), find(start()), T0)).toBe(Math.ceil((find(start()).km / 32) * 60));
  });
});

describe('fuelUse', () => {
  const fill = (s: FleetState, date: string, odometerReading: number, fuelQuantity: number, fullTank: 0 | 1 = 1) =>
    run(s, { type: 'addFuel', data: { vehicleId: 'V-101', date, odometerReading, fuelQuantity, costPerUnit: 95, totalCost: 95 * fuelQuantity, fullTank } }, T0);
  it('measures fuel from one full tank to the next, adding top-ups between', () => {
    let s = fill(seed(T0), '2026-12-01', 50_000, 100);
    s = fill(s, '2026-12-05', 50_300, 40, 0);
    s = fill(s, '2026-12-09', 50_600, 110);
    expect(fuelUse(s)).toEqual([{ vehicle_id: 'V-101', vehicle_type: 'Heavy Truck', distance_km: 600, used: 150, load_kg: 7500 }]);
  });
  it('ignores the sample fuel log and impossible readings', () => {
    expect(fuelUse(seed(T0))).toEqual([]);
    expect(fuelUse(fill(fill(seed(T0), '2026-12-01', 50_000, 100), '2026-12-09', 59_000, 10))).toEqual([]);
  });
  it('refuses an odometer that goes backwards', () => {
    const s = fill(seed(T0), '2026-12-01', 50_000, 100);
    expect(check(s, { type: 'addFuel', data: { vehicleId: 'V-101', date: '2026-12-09', odometerReading: 49_000, fuelQuantity: 100, costPerUnit: 95, totalCost: 9500, fullTank: 1 } }, T0)).toMatch(/odometer/i);
  });
});

it('does not take a breakdown after arriving off the driving time', () => {
  let s = gps(start(), find(start()).from, T0 + MIN);
  s = gps(s, find(s).to, T0 + 50 * MIN);
  s = run(s, { type: 'incident', deliveryId: 'DEL-304', text: 'Flat tyre', driverName: 'V' }, T0 + 52 * MIN);
  s = run(s, { type: 'resume', deliveryId: 'DEL-304' }, T0 + 72 * MIN);
  expect(driveMinutes(find(deliver(s, T0 + 73 * MIN)))).toBe(50);
});

it('leaves out readings the AI service would refuse, so one typing mistake cannot stop every prediction', () => {
  const fill = (odometerReading: number, date: string, fuelQuantity: number): Action => ({ type: 'addFuel', data: { vehicleId: 'V-105', date, fuelQuantity, costPerUnit: 96, totalCost: 1, odometerReading, fullTank: 1 } });
  const s = run(run(seed(T0), fill(1000, '2026-12-20', 50), T0), fill(31000, '2026-12-21', 900), T0);
  expect(fuelUse(s)).toEqual([]);
});
