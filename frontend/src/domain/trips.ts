import type { Delivery } from '../data/types';
import type { FleetState } from './fleet';

/** One finished trip, in the shape the AI service learns from. */
export interface DrivenTrip { distance_km: number; minutes: number; vehicle_type: string; load_kg: number; hour: number; weekday: number }

/** The hour and weekday (Monday is 0) in India, which is 5 h 30 min ahead of UTC all year. */
export function clock(at: number) {
  const india = new Date(at + 19_800_000);
  return { hour: india.getUTCHours(), weekday: (india.getUTCDay() + 6) % 7 };
}

/** Measured minutes from leaving to arriving, without breakdowns. Null unless the driver's phone was at both ends. */
export function driveMinutes({ log, km }: Delivery) {
  if (!log?.atPickup || log.arrivedAt === null) return null;
  const minutes = Math.round((log.arrivedAt - log.startedAt - log.stoppedMs) / 60_000);
  const speed = km / (minutes / 60);
  return minutes >= 2 && speed > 3 && speed < 110 ? minutes : null;
}

/** The newest real trips. Simulated ones are left out: they would only teach the AI our own simulator. */
export const drivenTrips = (s: FleetState): DrivenTrip[] =>
  s.deliveries.filter(d => d.status === 'Delivered').flatMap(d => {
    const minutes = driveMinutes(d);
    return minutes === null ? [] : [{ distance_km: d.km, minutes, vehicle_type: d.log!.vehicleType, load_kg: d.packageWeight, ...clock(d.log!.startedAt) }];
  }).slice(-1000);
