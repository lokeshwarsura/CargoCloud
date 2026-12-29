import type { Delivery, Driver, Vehicle, VehicleType } from '../data/types';
import { day } from './day';
import { stageOf, type FleetState } from './fleet';

const DAY = 86_400_000;

export const vehicleDocuments = (v: Vehicle) => [['insurance', v.insuranceExpiry], ['pollution certificate', v.pollutionCertificateExpiry]] as const;

/** Why a truck or driver may not be dispatched today, or null. */
export function paperProblem(vehicle: Vehicle, driver: Driver | undefined, now: number): string | null {
  const bad = vehicleDocuments(vehicle).find(([, date]) => date < day(now));
  if (bad) return `${vehicle.registrationNumber}: ${bad[0]} expired on ${bad[1]}. Renew it before dispatch.`;
  if (driver && driver.licenseExpiry < day(now)) return `${driver.name}'s licence expired on ${driver.licenseExpiry}. Renew it before dispatch.`;
  return null;
}

/** Documents that have run out or will within 30 days. */
export function documentAlerts(s: Pick<FleetState, 'vehicles' | 'drivers'>, now: number) {
  const all = [
    ...s.vehicles.flatMap(v => vehicleDocuments(v).map(([kind, date]) => ({ id: `${v.id}-${kind}`, who: v.registrationNumber, kind: kind as string, date: date as string }))),
    ...s.drivers.map(d => ({ id: `${d.id}-licence`, who: d.name, kind: 'licence', date: d.licenseExpiry })),
  ];
  return all
    .filter(a => a.date <= day(now + 30 * DAY))
    .sort((a, b) => a.date.localeCompare(b.date))
    .map(a => {
      const expired = a.date < day(now);
      return { id: a.id, expired, text: `${a.who} ${a.kind} ${expired ? 'expired' : 'expires'} on ${a.date}` };
    });
}

const PER_KM: Record<VehicleType, number> = { 'Heavy Truck': 0.22, 'Medium Truck': 0.15, 'Light Cargo Van': 0.08, 'Electric Delivery Van': 0.24 };
const PRICE = { Diesel: 96.5, Petrol: 104, CNG: 88, Electric: 8.5 };

/** Estimated fuel money for a trip, at the latest price this fleet paid. */
export function tripCost(s: Pick<FleetState, 'vehicles' | 'fuelRecords'>, vehicle: Vehicle, km: number, loadKg: number) {
  const paid = s.fuelRecords
    .filter(r => s.vehicles.find(v => v.id === r.vehicleId)?.fuelType === vehicle.fuelType)
    .sort((a, b) => a.date.localeCompare(b.date))
    .at(-1)?.costPerUnit;
  return Math.round(km * PER_KM[vehicle.type] * (1 + (loadKg / 10_000) * 0.12) * (paid ?? PRICE[vehicle.fuelType]));
}

const apart = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) =>
  Math.hypot(a.lat - b.lat, (a.lng - b.lng) * Math.cos((a.lat * Math.PI) / 180)) * 111;

export type Suggestion = { vehicleId: string; driverId: string; reason: string } | { problem: string };

/** The closest, smallest truck that can legally carry the load, and the highest-scoring free driver. */
export function suggestAssignment(s: FleetState, d: Delivery, now: number): Suggestion {
  const cost = (v: Vehicle) => apart(v.location, d.from) + v.capacity * 0.5;
  const truck = s.vehicles
    .filter(v => v.status === 'Available' && v.capacity * 1000 >= d.packageWeight && !paperProblem(v, undefined, now))
    .sort((a, b) => cost(a) - cost(b))[0];
  if (!truck) return { problem: `No free truck with valid papers can carry ${d.packageWeight.toLocaleString('en-US')} kg.` };
  const driver = s.drivers
    .filter(x => x.status === 'Idle' && x.licenseExpiry >= day(now))
    .sort((a, b) => b.performanceScore - a.performanceScore)[0];
  if (!driver) return { problem: 'No free driver with a valid licence.' };
  return {
    vehicleId: truck.id, driverId: driver.id,
    reason: `${truck.registrationNumber} is ${apart(truck.location, d.from).toFixed(0)} km from pickup and fits the load. ${driver.name} has the best score of the free drivers with a valid licence (${driver.performanceScore}).`,
  };
}

export interface Attention { id: string; urgent: boolean; title: string; detail: string; deliveryId?: string; vehicleId?: string; page?: 'fleet' | 'costs' }

/** Everything a dispatcher has to act on, most pressing first. */
export function needsAttention(s: FleetState, now: number): Attention[] {
  const reg = (id: string | null) => s.vehicles.find(v => v.id === id)?.registrationNumber ?? 'A truck';
  const items: Attention[] = [
    ...s.deliveries.filter(d => d.status === 'In Transit' && d.departedAt === null).map(d => (
      { id: d.id, urgent: true, title: `${reg(d.assignedVehicleId)} has stopped`, detail: `On the way to ${d.to.name}`, deliveryId: d.id })),
    ...s.deliveries.filter(d => d.status === 'Pending').map(d => {
      const late = d.deliveryDate < day(now);
      return { id: d.id, urgent: late || d.priority === 'Critical', title: `${d.id} needs a truck`, detail: `${d.packageWeight.toLocaleString('en-IN')} kg to ${d.to.name}${late ? ', overdue' : ''}`, deliveryId: d.id };
    }),
    ...s.deliveries.filter(d => stageOf(s, d, now) === 'Arrived').map(d => (
      { id: d.id, urgent: false, title: `${reg(d.assignedVehicleId)} has arrived`, detail: `Waiting for the driver to confirm at ${d.to.name}`, deliveryId: d.id })),
    ...documentAlerts(s, now).map(a => (
      { id: a.id, urgent: a.expired, title: a.text, detail: a.expired ? 'Cannot be dispatched until renewed' : 'Renew it soon', page: 'fleet' as const, vehicleId: s.vehicles.find(v => a.id.startsWith(`${v.id}-`))?.id })),
    ...s.serviceRecords.filter(r => r.status === 'Scheduled' && r.serviceDate <= day(now + 7 * DAY)).map(r => (
      { id: r.id, urgent: r.serviceDate < day(now), title: `${reg(r.vehicleId)} is ${r.serviceDate < day(now) ? 'late' : 'due'} for service`, detail: r.serviceType, page: 'costs' as const })),
  ];
  return [...items.filter(i => i.urgent), ...items.filter(i => !i.urgent)];
}
