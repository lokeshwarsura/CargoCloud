// Rebuilds src/data/routes.json: the driving route between every pair of places (OpenStreetMap data via OSRM).
import { readFileSync, writeFileSync } from 'node:fs';

const places = [...readFileSync('src/data/places.ts', 'utf8').matchAll(/id: '(\w+)'.*?lat: ([\d.]+), lng: ([\d.]+)/g)]
  .map(([, id, lat, lng]) => ({ id, lat: +lat, lng: +lng }));

// Douglas-Peucker: drop points that do not change the shape by more than about 25 m.
function simplify(points, tolerance = 0.00025) {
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

const routes = {};
for (let i = 0; i < places.length; i++) {
  for (let j = i + 1; j < places.length; j++) {
    const [a, b] = [places[i], places[j]];
    const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${a.lng},${a.lat};${b.lng},${b.lat}?overview=full&geometries=geojson`,
      { headers: { 'User-Agent': 'fleet-demo-route-builder' } });
    const route = (await res.json()).routes?.[0];
    if (!route) throw new Error(`No route ${a.id} to ${b.id} (${res.status})`);
    routes[`${a.id}-${b.id}`] = {
      km: Math.round(route.distance / 100) / 10,
      path: simplify(route.geometry.coordinates.map(([lng, lat]) => [+lat.toFixed(5), +lng.toFixed(5)])),
    };
    await new Promise(r => setTimeout(r, 1100));
  }
}
writeFileSync('src/data/routes.json', JSON.stringify(routes));
console.log(Object.keys(routes).length, 'routes');
