import type { Delivery } from '../data/types';
import type { FleetState } from './fleet';

/** Fuel used between two full tanks, in the shape the AI service learns from. */
export interface FuelUse { vehicle_id: string; vehicle_type: string; distance_km: number; used: number; load_kg: number }

/** One finished trip, in the shape the AI service learns from. */
export interface DrivenTrip { distance_km: number; minutes: number; vehicle_type: string; load_kg: number; hour: number; weekday: number }

/** The hour and weekday (Monday is 0) in India, which is 5 h 30 min ahead of UTC all year. */
export function clock(at: number) {
  const india = new Date(at + 19_800_000);
  return { hour: india.getUTCHours(), weekday: (india.getUTCDay() + 6) % 7 };
}

// The upper limits here and in fuelUse are the AI service's own: one entry past them would make it refuse the whole history.
/** Measured minutes from leaving to arriving, without breakdowns. Null unless the driver's phone was at both ends. */
export function driveMinutes({ log, km }: Delivery) {
  if (!log?.atPickup || log.arrivedAt === null) return null;
  const minutes = Math.round((log.arrivedAt - log.startedAt - log.stoppedMs) / 60_000);
  const speed = km / (minutes / 60);
  return minutes >= 2 && minutes <= 20_000 && km <= 10_000 && speed > 3 && speed < 110 ? minutes : null;
}

/** The newest real trips. Simulated ones are left out: they would only teach the AI our own simulator. */
export const drivenTrips = (s: FleetState): DrivenTrip[] =>
  s.deliveries.filter(d => d.status === 'Delivered').flatMap(d => {
    const minutes = driveMinutes(d);
    return minutes === null ? [] : [{ distance_km: d.km, minutes, vehicle_type: d.log!.vehicleType, load_kg: d.packageWeight, ...clock(d.log!.startedAt) }];
  }).slice(-1000);

/**
 * Fuel measured tank to tank: after two fill-ups to the brim, what went in since the first is what was burnt.
 * Entries not marked as a full tank only count as top-ups in between.
 */
export const fuelUse = (s: FleetState): FuelUse[] => s.vehicles.flatMap(v => {
  const log = s.fuelRecords.filter(r => r.vehicleId === v.id).sort((a, b) => a.date.localeCompare(b.date) || a.odometerReading - b.odometerReading);
  const full = log.filter(r => r.fullTank);
  return full.slice(1).flatMap((end, i) => {
    const start = full[i];
    const used = log.slice(log.indexOf(start) + 1, log.indexOf(end) + 1)
      .filter(r => r.odometerReading >= start.odometerReading && r.odometerReading <= end.odometerReading).reduce((sum, r) => sum + r.fuelQuantity, 0);
    const km = end.odometerReading - start.odometerReading, perKm = used / km;
    if (km < 20 || km > 20_000 || used > 20_000 || perKm < 0.02 || perKm > 1.5) return []; // a missed or mistyped entry
    const loads = s.deliveries.filter(d => d.assignedVehicleId === v.id && d.deliveredAt && d.deliveredAt.slice(0, 10) >= start.date && d.deliveredAt.slice(0, 10) <= end.date).map(d => d.packageWeight);
    // Without deliveries to go by, assume the truck was half full.
    return [{ vehicle_id: v.id, vehicle_type: v.type, distance_km: km, used, load_kg: loads.length ? loads.reduce((a, b) => a + b, 0) / loads.length : v.capacity * 500 }];
  });
}).slice(-300);
