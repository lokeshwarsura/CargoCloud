import type { Delivery, Driver, FuelRecord, Notification, Point, ServiceRecord, Vehicle, VehicleType } from '../data/types';
import { paperProblem } from './advice';
import { day } from './day';
import { distance, kmAlong, pointAt } from './geo';

export interface FleetState {
  pace: number; // how many times faster than real time the simulation runs
  vehicles: Vehicle[];
  drivers: Driver[];
  deliveries: Delivery[];
  fuelRecords: FuelRecord[];
  serviceRecords: ServiceRecord[];
  notifications: Notification[];
}

export type NewDelivery = Pick<Delivery, 'from' | 'to' | 'path' | 'km' | 'packageWeight' | 'priority' | 'deliveryDate'>;

export type Action =
  | { type: 'saveVehicle'; id?: string; data: Omit<Vehicle, 'id'> }
  | { type: 'deleteVehicle'; id: string }
  | { type: 'saveDriver'; id?: string; data: Pick<Driver, 'name' | 'phone' | 'email' | 'licenseNumber' | 'licenseExpiry' | 'status'> }
  | { type: 'deleteDriver'; id: string }
  | { type: 'createDelivery'; data: NewDelivery }
  | { type: 'assign'; deliveryId: string; driverId: string; vehicleId: string }
  | { type: 'start'; deliveryId: string; minutes?: number } // the server supplies the learned driving time
  | { type: 'resume' | 'cancelDelivery' | 'gpsOff'; deliveryId: string }
  | { type: 'deliver'; deliveryId: string; receivedBy?: string }
  | { type: 'gps'; deliveryId: string; lat: number; lng: number }
  | { type: 'incident'; deliveryId: string; text: string; driverName: string }
  | { type: 'addFuel'; data: Omit<FuelRecord, 'id'> }
  | { type: 'scheduleService'; data: Omit<ServiceRecord, 'id' | 'status'> }
  | { type: 'completeService'; id: string; cost: number }
  | { type: 'setPace'; pace: number }
  | { type: 'readNotifications' }
  | { type: 'tick' };

/** `token` is the secret for a new delivery's tracking link; the server supplies it. */
export interface Meta { at: string; token: string }

/** Average speed on NCR roads, km/h. */
export const SPEED: Record<VehicleType, number> = {
  'Heavy Truck': 32, 'Medium Truck': 36, 'Light Cargo Van': 40, 'Electric Delivery Van': 38,
};

export const nextId = (prefix: string, base: number, items: { id: string }[]) =>
  prefix + (items.reduce((max, i) => Math.max(max, Number(i.id.slice(prefix.length)) || 0), base) + 1);

/** Ids that records still mention, so a new truck or driver never inherits a deleted one's history. */
const past = (ids: (string | null)[]) => ids.filter(id => id !== null).map(id => ({ id }));

/** Fast enough to arrive in the learned time, or the usual speed for the truck. */
export const speedOf = (s: FleetState, d: Delivery) =>
  d.log?.plannedMinutes ? d.km / (d.log.plannedMinutes / 60) : SPEED[s.vehicles.find(v => v.id === d.assignedVehicleId)?.type ?? 'Medium Truck'];

export function travelledKm(s: FleetState, d: Delivery, now: number) {
  const moving = d.departedAt !== null && !d.gps;
  const hours = moving ? Math.max(0, now - d.departedAt!) / 3_600_000 : 0;
  return Math.min(d.km, d.travelledKm + hours * speedOf(s, d) * s.pace);
}

/** Road minutes still to drive. */
export const etaMinutes = (s: FleetState, d: Delivery, now: number) =>
  Math.ceil(((d.km - travelledKm(s, d, now)) / speedOf(s, d)) * 60);

const near = (a: Point, b: Point, km: number) => distance([a.lat, a.lng], [b.lat, b.lng]) < km;

/** Where a delivery stands. An arrived truck stays on its trip until the delivery is confirmed. */
export function stageOf(s: FleetState, d: Delivery, now: number): Delivery['status'] | 'Stopped' | 'Arrived' {
  if (d.status !== 'In Transit') return d.status;
  if (d.departedAt === null) return 'Stopped';
  // A phone has to be at the door; being level with the end of the route is not enough.
  return (d.gps ? near(d.gps, d.to, 0.4) : d.km - travelledKm(s, d, now) < 0.1) ? 'Arrived' : 'In Transit';
}

const onARun = (d: Delivery) => d.status === 'Assigned' || d.status === 'In Transit';
const isPoint = (p: Partial<Point> | undefined) => Number.isFinite(p?.lat) && Number.isFinite(p?.lng) && Math.abs(p!.lat!) <= 90 && Math.abs(p!.lng!) <= 180;
const plate = (registration: string) => registration.replace(/\s/g, '').toUpperCase();

/** Why an action can't be done, in words for the user, or null if it can. */
export function check(s: FleetState, a: Action, now = Date.now()): string | null {
  if (a.type === 'createDelivery') {
    const { from, to, path, km, packageWeight } = a.data;
    if (!isPoint(from) || !isPoint(to) || !Array.isArray(path) || path.length < 2 || path.length > 3000 || !path.every(p => isPoint({ lat: p?.[0], lng: p?.[1] })) || !(km > 0))
      return 'Pickup and destination need a road route between two different places.';
    if (!(packageWeight > 0)) return 'Weight must be more than 0 kg.';
    const largest = Math.max(0, ...s.vehicles.map(v => v.capacity)) * 1000;
    if (largest && packageWeight > largest) return `No truck in the fleet carries more than ${largest.toLocaleString('en-US')} kg. Split the load into smaller deliveries.`;
  }
  if (a.type === 'assign') {
    const delivery = s.deliveries.find(d => d.id === a.deliveryId);
    const driver = s.drivers.find(d => d.id === a.driverId);
    const vehicle = s.vehicles.find(v => v.id === a.vehicleId);
    if (delivery?.status !== 'Pending') return 'This delivery is no longer pending.';
    if (driver?.status !== 'Idle') return 'That driver is not free.';
    if (vehicle?.status !== 'Available') return 'That vehicle is not available.';
    const max = vehicle.capacity * 1000;
    if (delivery.packageWeight > max)
      return `${vehicle.registrationNumber} carries up to ${max.toLocaleString('en-US')} kg. This load is ${delivery.packageWeight.toLocaleString('en-US')} kg.`;
    return paperProblem(vehicle, driver, now);
  }
  if (a.type === 'saveVehicle' || a.type === 'saveDriver') {
    const truck = a.type === 'saveVehicle';
    const saved = (truck ? s.vehicles : s.drivers).find(x => x.id === a.id);
    if (a.id && !saved) return `${a.id} no longer exists.`;
    const trip = s.deliveries.find(d => onARun(d) && a.id && (truck ? d.assignedVehicleId : d.assignedDriverId) === a.id);
    if (trip && saved && a.data.status !== saved.status) return `The status cannot change during delivery ${trip.id}.`;
    if (!trip && a.data.status === 'Active') return 'Assign a delivery to put this on a trip.';
  }
  if (a.type === 'saveVehicle') {
    if (!(a.data.capacity > 0) || !(a.data.mileage > 0)) return 'Capacity and mileage must be more than 0.';
    if (s.vehicles.some(v => v.id !== a.id && plate(v.registrationNumber) === plate(a.data.registrationNumber))) return `${a.data.registrationNumber} is already in the fleet.`;
  }
  if (a.type === 'start' || a.type === 'deliver' || a.type === 'resume' || a.type === 'incident' || a.type === 'cancelDelivery') {
    const d = s.deliveries.find(x => x.id === a.deliveryId);
    if (!d) return 'This delivery no longer exists.';
    if (a.type === 'cancelDelivery') return d.status === 'Delivered' ? `${d.id} is already delivered.` : null;
    if (a.type === 'start') {
      if (d.status === 'Pending') return 'Assign a truck and driver first.';
      if (d.status !== 'Assigned') return `${d.id} has already started.`;
      const vehicle = s.vehicles.find(v => v.id === d.assignedVehicleId);
      return vehicle ? paperProblem(vehicle, s.drivers.find(x => x.id === d.assignedDriverId), now) : 'The truck no longer exists.';
    }
    if (d.status !== 'In Transit') return `${d.id} is not on the road.`;
    if (a.type === 'incident' && d.departedAt === null) return `${d.id} is already stopped.`;
    if (a.type === 'resume' && d.departedAt !== null) return `${d.id} is already moving.`;
  }
  if (a.type === 'addFuel') {
    if (!(a.data.fuelQuantity > 0) || !(a.data.costPerUnit > 0)) return 'Quantity and rate must be more than 0.';
    if (a.data.date > day(now)) return 'The date cannot be in the future.';
    if (!(a.data.odometerReading > 0)) return 'The odometer must be more than 0.';
    const backwards = a.data.fullTank && s.fuelRecords.find(r => r.fullTank && r.vehicleId === a.data.vehicleId && (r.date < a.data.date ? r.odometerReading > a.data.odometerReading : r.date > a.data.date && r.odometerReading < a.data.odometerReading));
    if (backwards) return `The odometer does not fit the ${backwards.odometerReading.toLocaleString('en-IN')} km logged on ${backwards.date}.`;
  }
  if (a.type === 'scheduleService' && !(a.data.cost >= 0)) return 'Cost cannot be less than 0.';
  if (a.type === 'completeService') {
    if (s.serviceRecords.find(r => r.id === a.id)?.status !== 'Scheduled') return 'This service is already completed.';
    if (!(a.cost >= 0)) return 'Cost cannot be less than 0.';
  }
  if (a.type === 'setPace' && !(a.pace > 0 && a.pace <= 1000)) return 'That speed is not available.';
  if (a.type === 'gps' && !isPoint(a)) return 'That location is not valid.';
  if (a.type === 'deleteDriver' || a.type === 'deleteVehicle') {
    const busy = s.deliveries.find(d => onARun(d) && (a.type === 'deleteDriver' ? d.assignedDriverId : d.assignedVehicleId) === a.id);
    if (busy) return `${a.id} is on delivery ${busy.id}. Complete or cancel it first.`;
  }
  return null;
}

const patch = <T extends { id: string }>(items: T[], id: string | null | undefined, data: Partial<T>) =>
  items.map(i => (i.id === id ? { ...i, ...data } : i));

const notify = (s: FleetState, at: string, type: Notification['type'], message: string): FleetState => ({
  ...s,
  notifications: [{ id: nextId('N-', 600, s.notifications), type, message, timestamp: at, status: 'Unread' as const }, ...s.notifications].slice(0, 30),
});

/** Frees the driver and vehicle. A broken or in-service vehicle stays that way. */
const release = (s: FleetState, d: Delivery): FleetState => ({
  ...s,
  drivers: patch(s.drivers, d.assignedDriverId, { status: 'Idle', assignedVehicleId: null }),
  vehicles: s.vehicles.map(v => (v.id === d.assignedVehicleId && v.status === 'Active' ? { ...v, status: 'Available' } : v)),
});

function complete(s: FleetState, d: Delivery, at: string, receivedBy: string | null): FleetState {
  const next = release(s, d);
  return notify({
    ...next,
    deliveries: patch(next.deliveries, d.id, { status: 'Delivered', travelledKm: d.km, departedAt: null, gps: null, deliveredAt: at, receivedBy }),
    vehicles: patch(next.vehicles, d.assignedVehicleId, { location: d.to }),
    drivers: next.drivers.map(x => (x.id === d.assignedDriverId ? { ...x, performanceScore: Math.min(100, x.performanceScore + 1) } : x)),
  }, at, 'delivery', `${d.id} delivered to ${d.to.name}${receivedBy ? `, received by ${receivedBy}` : ''}.`);
}

export function reduce(s: FleetState, a: Action, meta: Meta): FleetState {
  const now = Date.parse(meta.at);
  if (check(s, a, now)) return s;
  const find = (id: string) => s.deliveries.find(d => d.id === id);

  switch (a.type) {
    case 'tick': {
      // A phone that has gone quiet must not leave its truck frozen on the map.
      const quiet = s.deliveries.some(d => d.gps && now - d.gps.at > 120_000);
      return quiet
        ? { ...s, deliveries: s.deliveries.map(d => (d.gps && now - d.gps.at > 120_000 ? { ...d, gps: null, departedAt: d.departedAt === null ? null : d.gps.at + 120_000 } : d)) }
        : s;
    }
    case 'setPace':
      // Bank the distance driven so far, so changing speed never moves a truck.
      return {
        ...s,
        pace: a.pace,
        deliveries: s.deliveries.map(d => (d.departedAt === null ? d : { ...d, travelledKm: travelledKm(s, d, now), departedAt: now })),
      };
    case 'saveVehicle':
      return { ...s, vehicles: a.id ? patch(s.vehicles, a.id, a.data) : [...s.vehicles, { ...a.data, id: nextId('V-', 100, [...s.vehicles, ...past(s.deliveries.map(d => d.assignedVehicleId)), ...past(s.fuelRecords.map(r => r.vehicleId)), ...past(s.serviceRecords.map(r => r.vehicleId))]) }] };
    case 'deleteVehicle':
      return {
        ...s,
        vehicles: s.vehicles.filter(v => v.id !== a.id),
        drivers: s.drivers.map(d => (d.assignedVehicleId === a.id ? { ...d, assignedVehicleId: null } : d)),
      };
    case 'saveDriver':
      return {
        ...s,
        drivers: a.id ? patch(s.drivers, a.id, a.data)
          : [...s.drivers, { ...a.data, id: nextId('D-', 200, [...s.drivers, ...past(s.deliveries.map(d => d.assignedDriverId))]), assignedVehicleId: null, performanceScore: 85 }],
      };
    case 'deleteDriver':
      return { ...s, drivers: s.drivers.filter(d => d.id !== a.id) };
    case 'createDelivery': {
      const delivery: Delivery = {
        ...a.data, id: nextId('DEL-', 300, s.deliveries), status: 'Pending', assignedDriverId: null, assignedVehicleId: null,
        travelledKm: 0, departedAt: null, gps: null, log: null, trackToken: meta.token, receivedBy: null, deliveredAt: null,
      };
      return { ...s, deliveries: [...s.deliveries, delivery] };
    }
    case 'assign':
      return {
        ...s,
        deliveries: patch(s.deliveries, a.deliveryId, { status: 'Assigned', assignedDriverId: a.driverId, assignedVehicleId: a.vehicleId }),
        drivers: patch(s.drivers, a.driverId, { status: 'Active', assignedVehicleId: a.vehicleId }),
        vehicles: patch(s.vehicles, a.vehicleId, { status: 'Active' }),
      };
    case 'start': {
      const d = find(a.deliveryId);
      if (d?.status !== 'Assigned') return s;
      return {
        ...s,
        deliveries: patch(s.deliveries, d.id, {
          status: 'In Transit', travelledKm: 0, departedAt: now,
          log: { startedAt: now, vehicleType: s.vehicles.find(v => v.id === d.assignedVehicleId)!.type, plannedMinutes: a.minutes ?? null, atPickup: false, arrivedAt: null, stoppedAt: null, stoppedMs: 0 },
        }),
        vehicles: patch(s.vehicles, d.assignedVehicleId, { location: d.from }),
      };
    }
    case 'deliver': {
      const d = find(a.deliveryId);
      return d?.status === 'In Transit' ? complete(s, d, meta.at, a.receivedBy ?? null) : s;
    }
    case 'gps': {
      const d = find(a.deliveryId);
      if (d?.status !== 'In Transit' || d.departedAt === null) return s;
      const log = d.log && { ...d.log, atPickup: d.log.atPickup || near(a, d.from, 2), arrivedAt: d.log.arrivedAt ?? (near(a, d.to, 0.4) ? now : null) };
      return { ...s, deliveries: patch(s.deliveries, d.id, { gps: { lat: a.lat, lng: a.lng, at: now }, travelledKm: kmAlong(d.path, d.km, a), log }) };
    }
    case 'gpsOff': {
      const d = find(a.deliveryId);
      if (!d?.gps) return s;
      return { ...s, deliveries: patch(s.deliveries, d.id, { gps: null, departedAt: d.departedAt === null ? null : now }) };
    }
    case 'resume': {
      const d = find(a.deliveryId);
      if (d?.status !== 'In Transit' || d.departedAt !== null) return s;
      return {
        ...s,
        deliveries: patch(s.deliveries, d.id, { departedAt: now, log: d.log && { ...d.log, stoppedAt: null, stoppedMs: d.log.stoppedMs + (d.log.stoppedAt === null || d.log.arrivedAt !== null ? 0 : now - d.log.stoppedAt) } }),
        vehicles: patch(s.vehicles, d.assignedVehicleId, { status: 'Active' }),
      };
    }
    case 'cancelDelivery': {
      const d = find(a.deliveryId);
      if (!d) return s;
      const freed = onARun(d) ? release(s, d) : s;
      const at = d.status === 'In Transit' ? d.gps ?? pointAt(d.path, d.km, travelledKm(s, d, now)) : null;
      return {
        ...freed,
        deliveries: freed.deliveries.filter(x => x.id !== d.id),
        vehicles: at ? patch(freed.vehicles, d.assignedVehicleId, { location: { name: `Roadside, towards ${d.to.name}`, lat: at.lat, lng: at.lng } }) : freed.vehicles,
      };
    }
    case 'incident': {
      const d = find(a.deliveryId);
      if (!d?.assignedVehicleId) return s;
      return notify({
        ...s,
        vehicles: patch(s.vehicles, d.assignedVehicleId, { status: 'Out of Service' }),
        deliveries: patch(s.deliveries, d.id, { travelledKm: travelledKm(s, d, now), departedAt: null, gps: null, log: d.log && { ...d.log, stoppedAt: now } }),
      }, meta.at, 'alert', `${a.driverName} reported a problem on ${d.id}: "${a.text}"`);
    }
    case 'addFuel':
      return { ...s, fuelRecords: [...s.fuelRecords, { ...a.data, id: nextId('F-', 400, s.fuelRecords) }] };
    case 'scheduleService':
      return {
        ...s,
        serviceRecords: [...s.serviceRecords, { ...a.data, id: nextId('M-', 500, s.serviceRecords), status: 'Scheduled' }],
        // A free truck comes off the road on the day of the service, not when it is booked.
        vehicles: s.vehicles.map(v => (v.id === a.data.vehicleId && v.status === 'Available' && a.data.serviceDate <= day(now) ? { ...v, status: 'Maintenance' } : v)),
      };
    case 'completeService': {
      const record = s.serviceRecords.find(r => r.id === a.id);
      if (!record) return s;
      return {
        ...s,
        serviceRecords: patch(s.serviceRecords, a.id, { status: 'Completed', cost: a.cost }),
        vehicles: s.deliveries.some(d => onARun(d) && d.assignedVehicleId === record.vehicleId) ? s.vehicles : patch(s.vehicles, record.vehicleId, { status: 'Available' }),
      };
    }
    case 'readNotifications':
      return { ...s, notifications: s.notifications.map(n => ({ ...n, status: 'Read' })) };
  }
}
