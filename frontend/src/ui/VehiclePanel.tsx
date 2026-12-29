/* eslint-disable react-refresh/only-export-components */
import { useState } from 'react';
import { PLACES } from '../data/places';
import type { Vehicle } from '../data/types';
import { vehicleDocuments } from '../domain/advice';
import { day } from '../domain/day';
import { stageOf } from '../domain/fleet';
import { useFleet } from '../store';
import { Drawer, Fact, FormModal, Tag, niceDate, rupees, type FieldSpec, useNow } from './kit';
import { useShell } from './shell';

export const paperState = (date: string) => (date < day() ? 'Expired' : date <= day(Date.now() + 30 * 86_400_000) ? 'Renew soon' : 'Valid');

const fields = (v?: Vehicle): FieldSpec[] => [
  { name: 'registrationNumber', label: 'Registration number', value: v?.registrationNumber },
  { name: 'type', label: 'Type', options: ['Heavy Truck', 'Medium Truck', 'Light Cargo Van', 'Electric Delivery Van'], value: v?.type },
  { name: 'capacity', label: 'Capacity (tonnes)', type: 'number', value: v?.capacity },
  { name: 'fuelType', label: 'Fuel', options: ['Diesel', 'Petrol', 'CNG', 'Electric'], value: v?.fuelType },
  { name: 'status', label: 'Status', options: [{ value: 'Available', label: 'Free' }, ...(v?.status === 'Active' ? [{ value: 'Active', label: 'On a trip' }] : []), { value: 'Maintenance', label: 'In service' }, 'Out of Service'], value: v?.status },
  { name: 'mileage', label: 'Km per litre or charge', type: 'number', value: v?.mileage },
  { name: 'place', label: 'Parked at', options: [...new Set([...(v ? [v.location.name] : []), ...PLACES.map(p => p.name)])], value: v?.location.name, wide: true },
  { name: 'insuranceExpiry', label: 'Insurance expires', type: 'date', value: v?.insuranceExpiry },
  { name: 'pollutionCertificateExpiry', label: 'Pollution certificate expires', type: 'date', value: v?.pollutionCertificateExpiry },
];

export function VehicleForm({ vehicle, onClose }: { vehicle?: Vehicle; onClose: () => void }) {
  const { send } = useFleet();
  const { toast } = useShell();
  return (
    <FormModal title={vehicle ? `Edit ${vehicle.registrationNumber}` : 'Add truck'} save="Save truck" onClose={onClose} fields={fields(vehicle)}
      onSave={({ place: parked, capacity, mileage, ...rest }) => {
        const found = PLACES.find(p => p.name === parked);
        const location = found ? { name: found.name, lat: found.lat, lng: found.lng } : vehicle!.location;
        const refusal = send({ type: 'saveVehicle', id: vehicle?.id, data: { ...rest, location, capacity: Number(capacity), mileage: Number(mileage) } as unknown as Omit<Vehicle, 'id'> });
        if (!refusal) toast('Truck saved.');
        return refusal;
      }} />
  );
}

export function VehiclePanel({ id }: { id: string }) {
  const { state, vehicles, drivers, deliveries, fuelRecords, serviceRecords, send } = useFleet();
  const now = useNow();
  const { show, ask, toast } = useShell();
  const [editing, setEditing] = useState(false);
  const v = vehicles.find(x => x.id === id);
  const close = () => show(null);
  if (!v) return <Drawer title={id} onClose={close}><p>This truck no longer exists.</p></Drawer>;
  const trip = deliveries.find(d => d.assignedVehicleId === id && d.status !== 'Delivered');
  const fuel = fuelRecords.filter(r => r.vehicleId === id), work = serviceRecords.filter(r => r.vehicleId === id);
  const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0);
  return (
    <Drawer title={v.id} onClose={close}>
      <header><Tag>{v.status}</Tag><h3 className="mt-3 text-3xl leading-tight font-bold">{v.registrationNumber}</h3><p className="mt-1 text-lg text-soft">{v.type}, carries {v.capacity} tonnes</p></header>
      {trip && (
        <button className="w-full rounded-2xl bg-mist p-5 text-left hover:bg-line" onClick={() => show({ kind: 'delivery', id: trip.id })}>
          <span className="flex items-start justify-between gap-3"><b className="text-lg">{trip.to.name}</b><Tag>{stageOf(state, trip, now)}</Tag></span>
          <span className="text-soft">{trip.id}, driven by {drivers.find(d => d.id === trip.assignedDriverId)?.name}</span>
        </button>
      )}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-5">
        <Fact name="Fuel">{v.fuelType}</Fact><Fact name="Efficiency">{v.mileage} km per {v.fuelType === 'Electric' ? 'charge' : v.fuelType === 'CNG' ? 'kg' : 'litre'}</Fact>
        <Fact name="Where">{v.status === 'Active' ? 'On a trip' : v.location.name}</Fact><Fact name="Spent on fuel">{rupees(Math.round(sum(fuel.map(r => r.totalCost))))}</Fact>
      </dl>
      <section>
        <h3 className="mb-2 text-lg font-bold">Papers</h3>
        <ul className="divide-y divide-line">{vehicleDocuments(v).map(([kind, date]) => <li key={kind} className="flex items-center justify-between py-3"><span><span className="font-semibold first-letter:uppercase">{kind[0].toUpperCase() + kind.slice(1)}</span><span className="block text-sm text-soft">{niceDate(date)}</span></span><Tag>{paperState(date)}</Tag></li>)}</ul>
      </section>
      <section>
        <h3 className="mb-2 text-lg font-bold">Service history</h3>
        {work.length ? <ul className="divide-y divide-line">{[...work].sort((a, b) => b.serviceDate.localeCompare(a.serviceDate)).map(r => <li key={r.id} className="flex items-center justify-between gap-3 py-3"><span><span className="font-semibold">{r.serviceType}</span><span className="block text-sm text-soft">{niceDate(r.serviceDate)}, {rupees(r.cost)}</span></span><Tag>{r.status}</Tag></li>)}</ul> : <p className="text-soft">No service recorded for this truck.</p>}
      </section>
      <div className="grid grid-cols-2 gap-2">
        <button className="btn" onClick={() => setEditing(true)}>Edit truck</button>
        <button className="btn-quiet !text-stop" onClick={() => ask({ title: `Delete ${v.registrationNumber}?`, body: 'The truck is removed from the fleet. This cannot be undone.', yes: 'Delete truck', danger: true, onYes: () => { const no = send({ type: 'deleteVehicle', id }); toast(no ?? 'Truck deleted.'); if (!no) close(); } })}>Delete</button>
      </div>
      {editing && <VehicleForm vehicle={v} onClose={() => setEditing(false)} />}
    </Drawer>
  );
}
