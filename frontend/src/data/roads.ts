import type { LatLng } from '../domain/geo';
import data from './routes.json';

export interface Road { km: number; path: LatLng[] }
const ROUTES = data as unknown as Record<string, Road>;

export function routeBetween(from: string, to: string): Road {
  const there = ROUTES[`${from}-${to}`];
  if (there) return there;
  const back = ROUTES[`${to}-${from}`];
  return back ? { km: back.km, path: [...back.path].reverse() } : { km: 0, path: [] };
}
