import React, { useEffect, useRef, useState } from 'react';
import { useMockData } from '../context/MockDataContext';
import * as L from 'leaflet';

export const Map: React.FC = () => {
  const { vehicles, deliveries } = useMockData();
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  
  // Track active markers and polylines to clear them on update
  const markersRef = useRef<Record<string, L.Marker>>({});
  const polylinesRef = useRef<L.Polyline[]>([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    // Center coordinates over Delhi/NCR area
    const map = L.map(mapContainerRef.current, {
      center: [28.5421, 77.15],
      zoom: 11,
      zoomControl: true,
    });

    // Dark Mode Carto Tile Layer (looks extremely premium!)
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
      maxZoom: 20
    }).addTo(map);

    mapRef.current = map;

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // Update Markers & Routes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // 1. Clear existing polylines
    polylinesRef.current.forEach(p => p.remove());
    polylinesRef.current = [];

    // 2. Draw active polyline routes for In-Transit deliveries
    deliveries.forEach(delivery => {
      if (delivery.status === 'In Transit' && delivery.routeCoordinates && delivery.routeCoordinates.length > 0) {
        const points = delivery.routeCoordinates.map(c => [c.lat, c.lng] as L.LatLngTuple);
        const polyline = L.polyline(points, {
          color: '#3b5ef6',
          weight: 4,
          opacity: 0.8,
          dashArray: '5, 8'
        }).addTo(map);

        polylinesRef.current.push(polyline);
      }
    });

    // 3. Update or Add Vehicle Markers
    const currentVehicleIds = new Set(vehicles.map(v => v.id));

    // Clear removed vehicle markers
    Object.keys(markersRef.current).forEach(id => {
      if (!currentVehicleIds.has(id)) {
        markersRef.current[id].remove();
        delete markersRef.current[id];
      }
    });

    // Render markers
    vehicles.forEach(vehicle => {
      const { id, registrationNumber, status, currentLocation, type } = vehicle;
      const latlng: L.LatLngTuple = [currentLocation.lat, currentLocation.lng];

      // Custom premium HTML DivIcon
      const color = status === 'Active' ? '#3b5ef6' : status === 'Available' ? '#10b981' : status === 'Maintenance' ? '#f59e0b' : '#ef4444';
      
      const customIcon = L.divIcon({
        className: 'custom-vehicle-marker',
        html: `
          <div class="flex flex-col items-center">
            <div class="bg-slate-900 border border-slate-700 text-white font-mono text-[9px] px-1.5 py-0.2 rounded shadow-md whitespace-nowrap mb-1 font-bold">
              ${registrationNumber}
            </div>
            <div class="w-8 h-8 rounded-full border-2 border-white flex items-center justify-center shadow-lg transition-transform duration-500 transform hover:scale-125" style="background-color: ${color}; color: white;">
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/>
                <path d="M19 18h2a1 1 0 0 0 1-1v-5.14a1 1 0 0 0-.29-.71l-3.3-3.3a1 1 0 0 0-.71-.29H14"/>
                <circle cx="7.5" cy="18.5" r="2.5"/>
                <circle cx="16.5" cy="18.5" r="2.5"/>
              </svg>
            </div>
          </div>
        `,
        iconSize: [40, 48],
        iconAnchor: [20, 48]
      });

      if (markersRef.current[id]) {
        // Update marker position & icon
        markersRef.current[id].setLatLng(latlng);
        markersRef.current[id].setIcon(customIcon);
      } else {
        // Create new marker
        const marker = L.marker(latlng, { icon: customIcon }).addTo(map);
        
        // Popup Details
        const activeDelivery = deliveries.find(d => d.assignedVehicleId === id && d.status === 'In Transit');
        const popupContent = `
          <div class="p-1 font-sans text-xs">
            <h4 class="font-extrabold text-sm border-b border-slate-700 pb-1 mb-1">${registrationNumber}</h4>
            <p class="text-muted-foreground flex justify-between gap-4">Type: <strong class="text-white">${type}</strong></p>
            <p class="text-muted-foreground flex justify-between gap-4">Status: <strong style="color: ${color}">${status}</strong></p>
            ${activeDelivery ? `
              <div class="mt-2 pt-2 border-t border-slate-700">
                <span class="text-brand-400 font-bold block text-[10px] uppercase">Active Delivery</span>
                <p class="text-white font-medium truncate max-w-[150px]">To: ${activeDelivery.destination}</p>
                <p class="text-amber-400 font-bold">ETA: ${activeDelivery.etaMinutes} mins (${activeDelivery.speedKmh} km/h)</p>
              </div>
            ` : ''}
          </div>
        `;

        marker.bindPopup(popupContent);
        markersRef.current[id] = marker;
      }
    });

  }, [vehicles, deliveries]);

  const centerOnVehicle = (vehicle: typeof vehicles[0]) => {
    setSelectedVehicleId(vehicle.id);
    if (mapRef.current) {
      mapRef.current.setView([vehicle.currentLocation.lat, vehicle.currentLocation.lng], 13);
      if (markersRef.current[vehicle.id]) {
        markersRef.current[vehicle.id].openPopup();
      }
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 h-[550px] animate-accordion-down">
      
      {/* Map Element */}
      <div className="lg:col-span-3 h-full relative border border-border rounded-2xl overflow-hidden shadow-sm">
        <div ref={mapContainerRef} className="w-full h-full z-10" />
        
        {/* Float Map Stats */}
        <div className="absolute bottom-4 left-4 bg-slate-950/80 backdrop-blur-md text-white border border-slate-800 text-[11px] p-3 rounded-xl z-20 flex gap-4 shadow-xl">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            <span>Available ({vehicles.filter(v => v.status === 'Available').length})</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-brand-500" />
            <span>Active ({vehicles.filter(v => v.status === 'Active').length})</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
            <span>Service ({vehicles.filter(v => v.status === 'Maintenance').length})</span>
          </div>
        </div>
      </div>

      {/* Sidebar Selector list */}
      <div className="bg-card border border-border rounded-2xl p-4.5 flex flex-col h-full shadow-sm overflow-hidden">
        <h3 className="font-bold text-xs tracking-tight text-foreground uppercase border-b border-border pb-2.5 mb-3">
          Telemetry Registry
        </h3>

        <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
          {vehicles.map(vehicle => {
            const isSelected = selectedVehicleId === vehicle.id;
            const isTransit = deliveries.some(d => d.assignedVehicleId === vehicle.id && d.status === 'In Transit');
            
            return (
              <div
                key={vehicle.id}
                onClick={() => centerOnVehicle(vehicle)}
                className={`p-3 rounded-xl border transition-all cursor-pointer flex justify-between items-center ${
                  isSelected 
                    ? 'border-brand-500 bg-brand-500/[0.03]' 
                    : 'border-border hover:bg-muted/40'
                }`}
              >
                <div className="min-w-0">
                  <h4 className="text-xs font-extrabold text-foreground">{vehicle.registrationNumber}</h4>
                  <p className="text-[10px] text-muted-foreground truncate mt-0.5">{vehicle.currentLocation.address}</p>
                </div>

                <div className="flex flex-col items-end gap-1 flex-shrink-0">
                  <span className={`w-2 h-2 rounded-full ${
                    vehicle.status === 'Available' ? 'bg-emerald-500' :
                    vehicle.status === 'Active' ? 'bg-brand-500' :
                    vehicle.status === 'Maintenance' ? 'bg-amber-500' :
                    'bg-rose-500'
                  }`} />
                  
                  {isTransit && (
                    <span className="text-[9px] bg-brand-500/10 text-brand-600 dark:text-brand-400 font-bold px-1.5 py-0.2 rounded uppercase animate-pulse">
                      Moving
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

    </div>
  );
};
