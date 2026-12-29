import { describe, expect, it } from 'vitest';
import { seed } from '../data/seed';
import { check, etaMinutes, nextId, reduce, stageOf, travelledKm, type Action, type FleetState } from './fleet';

const T0 = Date.parse('2026-12-29T06:00:00.000Z');
const HOUR = 3_600_000;
const base = (): FleetState => ({ ...seed(T0), pace: 1 });
const run = (s: FleetState, a: Action, at = T0) => reduce(s, a, { at: new Date(at).toISOString(), token: 'tok' });
const vehicle = (s: FleetState, id: string) => s.vehicles.find(v => v.id === id)!;
const driver = (s: FleetState, id: string) => s.drivers.find(d => d.id === id)!;
const delivery = (s: FleetState, id: string) => s.deliveries.find(d => d.id === id)!;
const km = (s: FleetState, id: string, at: number) => travelledKm(s, delivery(s, id), at);
const incident: Action = { type: 'incident', deliveryId: 'DEL-301', text: 'Engine overheating', driverName: 'Rajesh' };
const assign = (driverId: string, vehicleId: string, deliveryId = 'DEL-303'): Action => ({ type: 'assign', deliveryId, driverId, vehicleId });
const newDelivery = { from: { name: 'A', lat: 28.4, lng: 77 }, to: { name: 'B', lat: 28.6, lng: 77.2 }, path: [[28.4, 77], [28.6, 77.2]] as [number, number][], km: 30, packageWeight: 100, priority: 'Low' as const, deliveryDate: '2026-12-30' };

describe('movement', () => {
  it('advances with time at truck speed', () => {
    const s = base();
    expect(km(s, 'DEL-301', T0 + HOUR / 60) - km(s, 'DEL-301', T0)).toBeCloseTo(32 / 60);
  });
  it('waits at the destination until someone confirms the delivery', () => {
    const s = base(), later = T0 + 5 * HOUR;
    expect(stageOf(s, delivery(s, 'DEL-301'), T0)).toBe('In Transit');
    const there = run(s, { type: 'tick' }, later);
    expect(delivery(there, 'DEL-301').status).toBe('In Transit');
    expect(stageOf(there, delivery(there, 'DEL-301'), later)).toBe('Arrived');
    expect(driver(there, 'D-201').status).toBe('Active');
    const done = run(there, { type: 'deliver', deliveryId: 'DEL-301', receivedBy: 'Ravi' }, later);
    expect(stageOf(done, delivery(done, 'DEL-301'), later)).toBe('Delivered');
    expect(vehicle(done, 'V-101').location.name).toBe(delivery(done, 'DEL-301').to.name);
    expect(driver(done, 'D-201').status).toBe('Idle');
  });
  it('counts a phone at the door as arrived, and a broken-down truck as stopped', () => {
    const s = base(), { lat, lng } = delivery(s, 'DEL-301').to;
    const there = run(s, { type: 'gps', deliveryId: 'DEL-301', lat, lng });
    expect(stageOf(there, delivery(there, 'DEL-301'), T0)).toBe('Arrived');
    const broken = run(s, incident);
    expect(stageOf(broken, delivery(broken, 'DEL-301'), T0 + 5 * HOUR)).toBe('Stopped');
  });
  it('changes speed without the truck jumping', () => {
    const at = T0 + HOUR / 60, s = base(), fast = run(s, { type: 'setPace', pace: 60 }, at);
    expect(km(fast, 'DEL-301', at)).toBeCloseTo(km(s, 'DEL-301', at));
  });
});

describe('live GPS', () => {
  const fix = (s: FleetState, at = T0) => {
    const [lat, lng] = delivery(s, 'DEL-301').path[Math.floor(delivery(s, 'DEL-301').path.length / 2)];
    return run(s, { type: 'gps', deliveryId: 'DEL-301', lat, lng }, at);
  };
  it('uses the real position instead of the simulation', () => {
    const s = fix(base());
    expect(delivery(s, 'DEL-301').gps).toMatchObject({ at: T0 });
    expect(km(s, 'DEL-301', T0 + HOUR)).toBeCloseTo(km(s, 'DEL-301', T0));
    expect(km(s, 'DEL-301', T0)).toBeGreaterThan(8);
  });
  it('never auto-delivers a tracked truck', () => {
    expect(delivery(run(fix(base()), { type: 'tick' }, T0 + 9 * HOUR), 'DEL-301').status).toBe('In Transit');
  });
  it('falls back to simulating if the phone goes quiet for two minutes', () => {
    const s = run(fix(base()), { type: 'tick' }, T0 + 121_000);
    expect(delivery(s, 'DEL-301').gps).toBeNull();
    expect(km(s, 'DEL-301', T0 + HOUR)).toBeGreaterThan(km(s, 'DEL-301', T0 + 121_000));
  });
  it('goes back to simulating when sharing stops', () => {
    const s = run(fix(base()), { type: 'gpsOff', deliveryId: 'DEL-301' }, T0);
    expect(km(s, 'DEL-301', T0 + HOUR / 60)).toBeGreaterThan(km(s, 'DEL-301', T0));
  });
});

describe('incidents', () => {
  it('stops the truck and lets the manager resume from the same spot', () => {
    const at = T0 + HOUR / 4, stopped = run(base(), incident, at);
    expect(km(stopped, 'DEL-301', at + HOUR)).toBeCloseTo(km(base(), 'DEL-301', at));
    expect(vehicle(stopped, 'V-101').status).toBe('Out of Service');
    const s = run(stopped, { type: 'resume', deliveryId: 'DEL-301' }, T0 + HOUR);
    expect(vehicle(s, 'V-101').status).toBe('Active');
    expect(km(s, 'DEL-301', T0 + HOUR + HOUR / 60)).toBeGreaterThan(km(s, 'DEL-301', T0 + HOUR));
    expect(etaMinutes(s, delivery(s, 'DEL-301'), T0 + HOUR)).toBeGreaterThan(0);
  });
});

describe('rules', () => {
  it('never reuses an id', () => expect(nextId('V-', 100, [{ id: 'V-101' }, { id: 'V-103' }])).toBe('V-104'));
  it('refuses an overweight load', () => expect(check(base(), assign('D-203', 'V-103'), T0)).toMatch(/2,200 kg/));
  it('refuses a busy driver', () => expect(check(base(), assign('D-201', 'V-105', 'DEL-304'), T0)).toMatch(/not free/));
  it('refuses a driver whose licence has expired', () => expect(check(base(), assign('D-204', 'V-105'), T0)).toMatch(/licence expired/i));
  it('refuses a truck whose insurance has expired', () => expect(check(base(), assign('D-203', 'V-103', 'DEL-304'), T0)).toMatch(/insurance expired/i));
  it('gives a new delivery a tracking token', () => {
    const s = run(base(), { type: 'createDelivery', data: newDelivery });
    expect(s.deliveries.at(-1)).toMatchObject({ id: 'DEL-305', status: 'Pending', trackToken: 'tok' });
  });
  it('rejects a delivery without a usable route', () => {
    expect(check(base(), { type: 'createDelivery', data: { ...newDelivery, path: [] } }, T0)).toMatch(/route/i);
  });
  it('rejects a load no truck in the fleet can carry', () => {
    expect(check(base(), { type: 'createDelivery', data: { ...newDelivery, packageWeight: 5_000_444_578 } }, T0)).toMatch(/18,000 kg/);
    expect(check(base(), { type: 'createDelivery', data: { ...newDelivery, packageWeight: 18_000 } }, T0)).toBeNull();
  });
  it('records who received a delivery', () => {
    const s = run(base(), { type: 'deliver', deliveryId: 'DEL-301', receivedBy: 'Asha' });
    expect(delivery(s, 'DEL-301')).toMatchObject({ status: 'Delivered', receivedBy: 'Asha', deliveredAt: new Date(T0).toISOString() });
  });
  it('frees people and trucks when a run is cancelled', () => {
    const s = run(base(), { type: 'cancelDelivery', deliveryId: 'DEL-301' });
    expect(vehicle(s, 'V-101').status).toBe('Available');
    expect(driver(s, 'D-201').status).toBe('Idle');
  });
});

describe('keeping trucks and drivers consistent', () => {
  const book = (vehicleId: string, serviceDate: string): Action => ({ type: 'scheduleService', data: { vehicleId, serviceDate, serviceType: 'Routine Service', description: '', cost: 100 } });
  it('does not free a truck that is on a trip when its service is completed', () => {
    const s = run(base(), book('V-101', '2026-12-29'));
    const id = s.serviceRecords.at(-1)!.id;
    expect(vehicle(run(s, { type: 'completeService', id, cost: 5 }), 'V-101').status).toBe('Active');
  });
  it('keeps a truck working until its booked service day', () => {
    expect(vehicle(run(base(), book('V-105', '2027-01-20')), 'V-105').status).toBe('Available');
    expect(vehicle(run(base(), book('V-105', '2026-12-29')), 'V-105').status).toBe('Maintenance');
    expect(vehicle(run(base(), book('V-101', '2026-12-29')), 'V-101').status).toBe('Active');
  });
  it('refuses to complete the same service twice', () => {
    expect(check(base(), { type: 'completeService', id: 'M-502', cost: 5 }, T0)).toMatch(/already/);
  });
  it('refuses a status change for a truck or driver on a trip', () => {
    const { id, ...truck } = vehicle(base(), 'V-101');
    expect(check(base(), { type: 'saveVehicle', id, data: { ...truck, status: 'Available' } }, T0)).toMatch(/DEL-301/);
    expect(check(base(), { type: 'saveVehicle', id, data: { ...truck, mileage: 5 } }, T0)).toBeNull();
    expect(check(base(), { type: 'saveDriver', id: 'D-201', data: { ...driver(base(), 'D-201'), status: 'Idle' } }, T0)).toMatch(/DEL-301/);
  });
  it('refuses two trucks with the same registration and a truck that carries nothing', () => {
    const data = { ...vehicle(base(), 'V-105'), status: 'Available' as const };
    expect(check(base(), { type: 'saveVehicle', data: { ...data, registrationNumber: 'mh02ez8812' } }, T0)).toMatch(/already/);
    expect(check(base(), { type: 'saveVehicle', data: { ...data, registrationNumber: 'KA 01 1', capacity: 0 } }, T0)).toMatch(/[Cc]apacity/);
  });
  it('only accepts a problem report while the truck is moving', () => {
    const waiting = run(base(), assign('D-203', 'V-105'));
    expect(check(waiting, { ...incident, deliveryId: 'DEL-303' } as Action, T0)).toMatch(/not on the road/);
    const done = run(base(), { type: 'deliver', deliveryId: 'DEL-301' });
    expect(vehicle(run(done, incident), 'V-101').status).toBe('Available');
  });
  it('explains why a trip cannot start, finish or be cancelled', () => {
    expect(check(base(), { type: 'start', deliveryId: 'DEL-303' }, T0)).toMatch(/truck/);
    expect(check(base(), { type: 'deliver', deliveryId: 'DEL-303' }, T0)).toMatch(/not on the road/);
    expect(check(run(base(), { type: 'deliver', deliveryId: 'DEL-301' }), { type: 'cancelDelivery', deliveryId: 'DEL-301' }, T0)).toMatch(/delivered/);
  });
  it('blocks a start if papers ran out after the truck was assigned', () => {
    const s = run(base(), assign('D-203', 'V-105'));
    vehicle(s, 'V-105').insuranceExpiry = '2026-12-28';
    expect(check(s, { type: 'start', deliveryId: 'DEL-303' }, T0)).toMatch(/insurance expired/);
  });
  it('leaves a cancelled truck where it stopped, not back at the pickup', () => {
    const s = run(base(), { type: 'cancelDelivery', deliveryId: 'DEL-301' }, T0 + HOUR / 4);
    const from = delivery(base(), 'DEL-301').from, at = vehicle(s, 'V-101').location;
    expect(Math.hypot(at.lat - from.lat, at.lng - from.lng)).toBeGreaterThan(0.02);
  });
  it('does not give a new truck or driver the history of a deleted one', () => {
    const s = run(base(), { type: 'deleteVehicle', id: 'V-105' });
    const data = { ...vehicle(base(), 'V-105'), status: 'Available' as const };
    expect(run(s, { type: 'saveVehicle', data }).vehicles.at(-1)!.id).toBe('V-106');
  });
  it('refuses amounts and speeds that make no sense', () => {
    const fuel = { vehicleId: 'V-101', date: '2026-12-29', fuelQuantity: 10, costPerUnit: 90, totalCost: 900, odometerReading: 1 };
    expect(check(base(), { type: 'addFuel', data: fuel }, T0)).toBeNull();
    expect(check(base(), { type: 'addFuel', data: { ...fuel, fuelQuantity: 0 } }, T0)).toMatch(/more than 0/);
    expect(check(base(), { type: 'addFuel', data: { ...fuel, date: '2027-03-01' } }, T0)).toMatch(/future/);
    expect(check(base(), { type: 'setPace', pace: 0 }, T0)).toMatch(/[Ss]peed/);
    expect(check(base(), { type: 'gps', deliveryId: 'DEL-301', lat: 200, lng: 77 }, T0)).toMatch(/location/);
  });
});
