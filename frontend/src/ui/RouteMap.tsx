import * as L from 'leaflet';
import { useEffect, useRef } from 'react';
import type { Point } from '../data/types';
import { TRUCK } from './truckIcon';

/** One delivery's road route, with the truck on it when there is one. */
export function RouteMap({ path, truck, className = '' }: { path: [number, number][]; truck?: Point | null; className?: string }) {
  const el = useRef<HTMLDivElement>(null);
  const view = useRef<{ map: L.Map; marker: L.Marker } | null>(null);

  useEffect(() => {
    const map = L.map(el.current!, { zoomControl: false, center: [28.56, 77.18], zoom: 10 });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
    const marker = L.marker([0, 0], { icon: L.divIcon({ className: '', iconSize: [32, 32], html: `<div class="map-dot live">${TRUCK}</div>` }), title: 'The truck', zIndexOffset: 1000 });
    view.current = { map, marker };
    const resize = new ResizeObserver(() => map.invalidateSize());
    resize.observe(el.current!);
    return () => { resize.disconnect(); map.remove(); view.current = null; };
  }, []);

  // Compared as text because each poll brings an identical but new array.
  const key = JSON.stringify(path);
  useEffect(() => {
    const map = view.current!.map, points: [number, number][] = JSON.parse(key);
    if (points.length < 2) return;
    const end = (at: [number, number], fill: string) => L.circleMarker(at, { radius: 7, color: '#0c0d0f', weight: 3, fillColor: fill, fillOpacity: 1 });
    const line = L.polyline(points, { color: '#175cd3', weight: 5 });
    const group = L.featureGroup([line, end(points[0], '#fff'), end(points[points.length - 1], '#0c0d0f')]).addTo(map);
    map.fitBounds(line.getBounds(), { padding: [28, 28], animate: false });
    return () => { group.remove(); };
  }, [key]);

  const lat = truck?.lat, lng = truck?.lng;
  useEffect(() => {
    const { map, marker } = view.current!;
    if (lat === undefined || lng === undefined) { marker.remove(); return; }
    marker.setLatLng([lat, lng]).addTo(map);
    // A truck off the planned road must still be on screen.
    if (!map.getBounds().contains([lat, lng])) map.fitBounds(map.getBounds().extend([lat, lng]), { padding: [20, 20] });
  }, [lat, lng]);

  return <div ref={el} className={`isolate ${className}`} />;
}
