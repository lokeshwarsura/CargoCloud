import type { Pin, Point } from '../data/types';
import { simplify, type LatLng } from './geo';

/** Enough points to draw any road; more makes every live update heavier. */
const MAX_POINTS = 2000;
function outline(coordinates: number[][]) {
  let path = coordinates.map(([lng, lat]) => [lat, lng] as LatLng), tolerance = 0.00025;
  do { path = simplify(path, tolerance); tolerance *= 2; } while (path.length > MAX_POINTS);
  return path;
}

export type { Pin, Point };
export interface LiveRoute { km: number; minutes: number; path: LatLng[]; offRoad: { pin: number; km: number }[]; skipped: number[] }

// Public OpenStreetMap services: fine for a demo, but use your own or a paid one for real traffic volumes.
const ROUTER = import.meta.env.VITE_ROUTER_URL ?? 'https://router.project-osrm.org';
const SEARCH = 'https://nominatim.openstreetmap.org/search';

export async function fetchRoute(points: Point[], request: typeof fetch = fetch, signal?: AbortSignal): Promise<LiveRoute> {
  const ask = async (service: string, stops: Point[], query: string) => {
    const via = stops.map(p => `${p.lng},${p.lat}`).join(';');
    try {
      const res = await request(`${ROUTER}/${service}/v1/driving/${via}${query}`, { signal: AbortSignal.any([AbortSignal.timeout(10_000), ...(signal ? [signal] : [])]) });
      return await res.json();
    } catch {
      throw new Error('Could not reach the routing service. Check your connection and try again.');
    }
  };
  const drive = (stops: Point[]) => ask('route', stops, '?overview=full&geometries=geojson');

  let used = points.map((_, i) => i);
  let body = await drive(points);
  if (body.code === 'NoRoute' && points.length > 2) {
    // Some pin is cut off by sea or a closed border: keep the largest group that roads connect.
    const times: (number | null)[][] = (await ask('table', points, '')).durations ?? [];
    const groups = times.map((row, i) => used.filter(j => row[j] !== null && times[j][i] !== null));
    const largest = groups.reduce((best, group) => (group.length > best.length ? group : best), [] as number[]);
    if (largest.length > 1 && largest.length < points.length) {
      used = largest;
      body = await drive(used.map(i => points[i]));
    }
  }
  const route = body.routes?.[0];
  if (!route) throw new Error('No road route between these pins. Move a pin closer to a road.');
  return {
    km: Math.round(route.distance / 100) / 10,
    minutes: Math.round(route.duration / 60),
    path: outline(route.geometry.coordinates),
    // The router silently moves a pin to the nearest road, however far away that is.
    offRoad: (body.waypoints ?? []).flatMap((w: { distance: number }, pin: number) => (w.distance >= 1000 ? [{ pin: used[pin], km: Math.round(w.distance / 1000) }] : [])),
    skipped: points.map((_, i) => i).filter(i => !used.includes(i)),
  };
}

export async function searchPlaces(query: string, request: typeof fetch = fetch): Promise<Pin[]> {
  const res = await request(`${SEARCH}?format=json&limit=5&countrycodes=in&q=${encodeURIComponent(query)}`, { signal: AbortSignal.timeout(10_000) }).catch(() => null);
  if (!res?.ok) throw new Error('Search is not available right now. Click the map instead.');
  const found: { display_name: string; lat: string; lon: string }[] = await res.json();
  return found.map(f => ({ name: f.display_name.split(', ').slice(0, 3).join(', '), lat: Number(f.lat), lng: Number(f.lon) }));
}

/** Reorders the stops for the shortest drive, keeping the first and last pin where they are. */
export async function bestOrder(pins: Pin[], request: typeof fetch = fetch): Promise<Pin[]> {
  const via = pins.map(p => `${p.lng},${p.lat}`).join(';');
  let body;
  try {
    const res = await request(`${ROUTER}/trip/v1/driving/${via}?source=first&destination=last&roundtrip=false&overview=false`, { signal: AbortSignal.timeout(10_000) });
    body = await res.json();
  } catch {
    throw new Error('Could not reach the routing service. Check your connection and try again.');
  }
  if (body.code !== 'Ok') throw new Error('No road route through all of these pins.');
  const ordered: Pin[] = [];
  body.waypoints.forEach((w: { waypoint_index: number }, i: number) => { ordered[w.waypoint_index] = pins[i]; });
  return ordered;
}

export function formatDuration(minutes: number): string {
  const [d, h, m] = [Math.floor(minutes / 1440), Math.floor(minutes / 60) % 24, minutes % 60];
  const parts = d ? [d && `${d} d`, h && `${h} h`] : [h && `${h} h`, m && `${m} min`];
  return parts.filter(Boolean).join(' ') || '0 min';
}
