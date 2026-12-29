import data from '../data/routes.json';

export type LatLng = [number, number];
export interface Road { km: number; path: LatLng[] }
const ROUTES = data as unknown as Record<string, Road>;

export function routeBetween(from: string, to: string): Road {
  const there = ROUTES[`${from}-${to}`];
  if (there) return there;
  const back = ROUTES[`${to}-${from}`];
  return back ? { km: back.km, path: [...back.path].reverse() } : { km: 0, path: [] };
}

export const distance = (a: LatLng, b: LatLng) => {
  const rad = Math.PI / 180;
  return Math.hypot((b[1] - a[1]) * rad * Math.cos(((a[0] + b[0]) / 2) * rad), (b[0] - a[0]) * rad) * 6371;
};

/** Where you are after driving `km` of a path whose road length is `totalKm`. */
export function pointAt(path: LatLng[], totalKm: number, km: number) {
  const legs = path.slice(1).map((p, i) => distance(path[i], p));
  let left = legs.reduce((a, b) => a + b, 0) * Math.max(0, Math.min(1, km / totalKm));
  let i = 0;
  while (i < legs.length - 1 && left > legs[i]) left -= legs[i++];
  const [a, b = a] = [path[i], path[i + 1]];
  const t = legs[i] ? Math.min(1, left / legs[i]) : 0;
  return { lat: a[0] + (b[0] - a[0]) * t, lng: a[1] + (b[1] - a[1]) * t };
}

/** How far along the route the closest point to `at` is, in road km. */
export function kmAlong(path: LatLng[], totalKm: number, at: { lat: number; lng: number }) {
  const legs = path.slice(1).map((p, i) => distance(path[i], p));
  const length = legs.reduce((a, b) => a + b, 0);
  if (!length) return 0;
  let done = 0, best = Infinity, along = 0;
  legs.forEach((leg, i) => {
    const [a, b] = [path[i], path[i + 1]];
    const scale = Math.cos((a[0] * Math.PI) / 180);
    const dx = (b[1] - a[1]) * scale, dy = b[0] - a[0];
    const t = leg ? Math.max(0, Math.min(1, ((at.lng - a[1]) * scale * dx + (at.lat - a[0]) * dy) / (dx * dx + dy * dy))) : 0;
    const off = distance([at.lat, at.lng], [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    if (off < best) [best, along] = [off, done + leg * t];
    done += leg;
  });
  return (along / length) * totalKm;
}

/** Douglas-Peucker: drops points that change the shape by less than about 25 m. */
export function simplify(points: LatLng[], tolerance = 0.00025): LatLng[] {
  if (points.length < 3) return points;
  const [a, b] = [points[0], points[points.length - 1]];
  const dx = b[0] - a[0], dy = b[1] - a[1], len = dx * dx + dy * dy;
  let worst = 0, at = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const t = len ? Math.max(0, Math.min(1, ((points[i][0] - a[0]) * dx + (points[i][1] - a[1]) * dy) / len)) : 0;
    const d = Math.hypot(points[i][0] - a[0] - t * dx, points[i][1] - a[1] - t * dy);
    if (d > worst) [worst, at] = [d, i];
  }
  return worst <= tolerance ? [a, b]
    : [...simplify(points.slice(0, at + 1), tolerance).slice(0, -1), ...simplify(points.slice(at), tolerance)];
}
