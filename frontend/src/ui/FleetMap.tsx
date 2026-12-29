import * as L from 'leaflet';
import { useEffect, useRef } from 'react';
import { travelledKm } from '../domain/fleet';
import { pointAt } from '../domain/geo';
import { serverNow, useFleet } from '../store';
import { TRUCK } from './truckIcon';

interface Props {
  selected?: string | null; // delivery or vehicle id to highlight and follow
  only?: string; // show just this vehicle
  onSelect?: (vehicleId: string) => void;
  className?: string;
}

export function FleetMap({ selected, only, onSelect, className = '' }: Props) {
  const fleet = useFleet();
  const latest = useRef({ fleet, selected, only, onSelect });
  useEffect(() => { latest.current = { fleet, selected, only, onSelect }; });
  const el = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const map = L.map(el.current!, { center: [28.56, 77.18], zoom: 11, zoomControl: false });
    L.control.zoom({ position: 'topright' }).addTo(map);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
    const lines = L.layerGroup().addTo(map);
    const markers = new globalThis.Map<string, L.Marker>();
    let framed = false, drawn = '', followed: string | null | undefined, frame = 0;

    // Positions come from the clock, so trucks move smoothly without re-rendering React.
    const draw = () => {
      const { fleet, selected, only } = latest.current;
      const now = serverNow();
      const runs = fleet.deliveries.filter(d => (d.status === 'In Transit' || d.status === 'Assigned') && (!only || d.assignedVehicleId === only));
      const isSelected = (vehicleId: string, deliveryId?: string) => vehicleId === selected || (!!deliveryId && deliveryId === selected);

      const signature = runs.map(d => `${d.id}${isSelected(d.assignedVehicleId!, d.id) ? '*' : ''}`).join();
      if (signature !== drawn) {
        drawn = signature;
        lines.clearLayers();
        for (const d of runs) {
          const strong = isSelected(d.assignedVehicleId!, d.id);
          L.polyline(d.path, { color: '#175cd3', weight: strong ? 6 : 4, opacity: strong ? 1 : 0.55 }).addTo(lines);
        }
      }

      const seen = new Set<string>();
      for (const v of fleet.vehicles) {
        if (only && v.id !== only) continue;
        seen.add(v.id);
        const run = runs.find(d => d.assignedVehicleId === v.id && d.status === 'In Transit');
        const at = run ? run.gps ?? pointAt(run.path, run.km, travelledKm(fleet.state, run, now)) : v.location;
        const picked = isSelected(v.id, run?.id);
        const look = `${v.registrationNumber}, ${v.status}${picked ? ', selected' : ''}${run?.gps ? ', live GPS' : ''}${run && run.departedAt === null ? ', stopped' : ''}`;
        let marker = markers.get(v.id);
        if (!marker) {
          marker = L.marker([at.lat, at.lng], { icon: L.divIcon({ className: '', html: '' }) }).addTo(map); // drawn below; without one Leaflet loads its default picture
          marker.on('click', () => latest.current.onSelect?.(v.id));
          markers.set(v.id, marker);
        }
        if (!marker.getLatLng().equals([at.lat, at.lng], 1e-7)) marker.setLatLng([at.lat, at.lng]);
        if (marker.options.title !== look) {
          marker.options.title = look;
          const tone = !run ? 'parked' : run.departedAt === null ? 'halted' : run.gps ? 'live' : '';
          const dot = document.createElement('div');
          dot.className = `map-dot ${tone}${picked ? ' selected' : ''}`;
          dot.innerHTML = TRUCK;
          const name = dot.appendChild(document.createElement('span'));
          name.className = 'name';
          name.textContent = v.registrationNumber;
          marker.setIcon(L.divIcon({ className: '', iconSize: [32, 32], html: dot }));
          marker.setZIndexOffset(picked ? 1000 : run ? 500 : 0);
        }
        if (picked) {
          if (followed !== selected) { map.setView([at.lat, at.lng], 13); followed = selected; }
          else if (run && !map.getBounds().pad(-0.2).contains([at.lat, at.lng])) map.panTo([at.lat, at.lng]);
        }
      }
      if (!framed && markers.size) {
        framed = true;
        if (!selected) map.fitBounds(L.latLngBounds([...markers.values()].map(m => m.getLatLng())), { padding: [50, 50], maxZoom: 12, animate: false });
      }
      markers.forEach((marker, id) => { if (!seen.has(id)) { marker.remove(); markers.delete(id); } });
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    const resize = new ResizeObserver(() => map.invalidateSize());
    resize.observe(el.current!);
    return () => { cancelAnimationFrame(frame); resize.disconnect(); map.remove(); };
  }, []);

  return <div ref={el} className={`isolate ${className}`} />;
}
