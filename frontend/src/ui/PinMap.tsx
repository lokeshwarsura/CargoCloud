import * as L from 'leaflet';
import { useEffect, useRef } from 'react';
import type { LatLng } from '../domain/geo';
import type { Pin, Point } from '../domain/routing';

// eslint-disable-next-line react-refresh/only-export-components
export const pinLetter = (i: number) => String.fromCharCode(65 + i);

interface Props {
  pins: Pin[];
  path: LatLng[];
  onAdd: (at: Point) => void;
  onMove: (index: number, at: Point) => void;
  className?: string;
}

// The world repeats sideways; wrap() turns a click on a copy (longitude 437) back into the real place (77).
const round = (at: L.LatLng): Point => ({ lat: +at.lat.toFixed(5), lng: +at.wrap().lng.toFixed(5) });

/** A map where clicking drops a pin and dragging moves it. */
export function PinMap({ pins, path, onAdd, onMove, className = '' }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layer = useRef(L.layerGroup());
  const handlers = useRef({ onAdd, onMove });
  useEffect(() => { handlers.current = { onAdd, onMove }; });

  useEffect(() => {
    const map = L.map(el.current!, { center: [28.56, 77.18], zoom: 11, zoomControl: false, worldCopyJump: true });
    L.control.zoom({ position: 'topright' }).addTo(map);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
    layer.current.addTo(map);
    map.on('click', e => handlers.current.onAdd(round(e.latlng)));
    mapRef.current = map;
    const resize = new ResizeObserver(() => map.invalidateSize());
    resize.observe(el.current!);
    return () => { resize.disconnect(); map.remove(); mapRef.current = null; };
  }, []);

  useEffect(() => {
    const group = layer.current;
    group.clearLayers();
    if (path.length) L.polyline(path, { color: '#175cd3', weight: 6, opacity: 1 }).addTo(group);
    pins.forEach((pin, i) => {
      const icon = L.divIcon({ className: '', iconSize: [30, 30], iconAnchor: [15, 36], html: `<div class="map-pin"><span>${pinLetter(i)}</span></div>` });
      const marker = L.marker([pin.lat, pin.lng], { icon, draggable: true, title: `Pin ${pinLetter(i)}` }).addTo(group);
      marker.on('dragend', () => handlers.current.onMove(i, round(marker.getLatLng())));
    });
    // Only move the view when something would otherwise be off screen.
    const map = mapRef.current!;
    const all: LatLng[] = [...pins.map(p => [p.lat, p.lng] as LatLng), ...path];
    if (all.length > 1 && !map.getBounds().contains(L.latLngBounds(all))) map.fitBounds(L.latLngBounds(all), { padding: [40, 40] });
    else if (all.length === 1 && !map.getBounds().contains(all[0])) map.panTo(all[0]);
  }, [pins, path]);

  return <div ref={el} className={`isolate cursor-crosshair ${className}`} />;
}
