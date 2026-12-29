import { useState } from 'react';
import { Download, KeyRound, Pencil, Plus, Trash2 } from 'lucide-react';
import type { Driver } from '../data/types';
import { vehicleDocuments } from '../domain/advice';
import { api, useFleet } from '../store';
import { FormModal, Page, Tabs, Tag, downloadCsv, niceDate, type FieldSpec } from '../ui/kit';
import { useShell } from '../ui/shell';
import { VehicleForm, paperState } from '../ui/VehiclePanel';

const driverFields = (d?: Driver): FieldSpec[] => [
  { name: 'name', label: 'Name', value: d?.name },
  { name: 'phone', label: 'Phone', value: d?.phone },
  { name: 'email', label: 'Email', type: 'email', value: d?.email, wide: true },
  { name: 'licenseNumber', label: 'Licence number', value: d?.licenseNumber },
  { name: 'licenseExpiry', label: 'Licence expires', type: 'date', value: d?.licenseExpiry },
  { name: 'status', label: 'Status', options: [{ value: 'Idle', label: 'Free' }, ...(d?.status === 'Active' ? [{ value: 'Active', label: 'On a trip' }] : []), 'On Leave'], value: d?.status, wide: true },
];
const WORST = ['Expired', 'Renew soon', 'Valid'];

export function Fleet() {
  const { vehicles, drivers, deliveries, send } = useFleet();
  const { show, ask, toast, sub, go } = useShell();
  const tab = sub === 'drivers' ? 'drivers' : 'trucks';
  const [addingTruck, setAddingTruck] = useState(false);
  const [driver, setDriver] = useState<Driver | 'new' | null>(null);
  const [account, setAccount] = useState<Driver | null>(null);

  return (
    <Page title="Fleet" action={<>
      <button className="btn-quiet" onClick={() => (tab === 'trucks' ? downloadCsv('trucks', vehicles.map(v => ({ ...v, location: v.location.name }))) : downloadCsv('drivers', drivers))}><Download size={17} /> Export</button>
      <button className="btn" onClick={() => (tab === 'trucks' ? setAddingTruck(true) : setDriver('new'))}><Plus size={17} /> {tab === 'trucks' ? 'Add truck' : 'Add driver'}</button>
    </>}>
      <div className="space-y-4">
        <div className="flex"><Tabs name="Show" value={tab} onChange={t => go('fleet', t)} options={[['trucks', 'Trucks', vehicles.length], ['drivers', 'Drivers', drivers.length]]} /></div>
        {tab === 'trucks' ? (
          <div className="card relative overflow-x-auto"><table className="data-table">
            <thead><tr><th>Truck</th><th className="max-md:hidden">Type</th><th className="text-right max-md:hidden">Carries</th><th className="max-md:hidden">Where</th><th>Papers</th><th>Status</th></tr></thead>
            <tbody>{vehicles.map(v => {
              const trip = deliveries.find(d => d.assignedVehicleId === v.id && d.status !== 'Delivered');
              const papers = vehicleDocuments(v).map(([, date]) => paperState(date)).sort((a, b) => WORST.indexOf(a) - WORST.indexOf(b))[0];
              return <tr key={v.id} className="cursor-pointer hover:bg-mist" onClick={() => show({ kind: 'vehicle', id: v.id })}>
                <td><button className="font-semibold max-md:min-h-9">{v.registrationNumber}</button></td><td className="max-md:hidden">{v.type}<div className="text-sm text-soft">{v.fuelType}</div></td><td className="text-right max-md:hidden">{v.capacity} t</td>
                <td className="max-md:hidden">{trip?.status === 'In Transit' ? `To ${trip.to.name}` : v.location.name}</td><td data-label="Papers"><Tag>{papers}</Tag></td><td data-label="Status"><Tag>{v.status}</Tag></td>
              </tr>;
            })}</tbody>
          </table></div>
        ) : (
          <div className="card relative overflow-x-auto"><table className="data-table">
            <thead><tr><th>Driver</th><th>Phone</th><th>Licence</th><th className="text-right">Score</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>{drivers.map(d => (
              <tr key={d.id}>
                <td><div><span className="font-semibold">{d.name}</span><div className="text-sm break-all text-soft">{d.email}</div></div></td><td data-label="Phone"><a className="link" href={`tel:${d.phone.replace(/\s/g, '')}`}>{d.phone}</a></td>
                <td data-label="Licence"><div className="flex items-center gap-3 max-md:flex-row-reverse"><span>{niceDate(d.licenseExpiry)}<span className="block text-sm text-soft">{d.licenseNumber}</span></span>{paperState(d.licenseExpiry) !== 'Valid' && <Tag>{paperState(d.licenseExpiry)}</Tag>}</div></td>
                <td data-label="Score" className="text-right font-semibold">{d.performanceScore}</td><td data-label="Status"><Tag>{d.status}</Tag></td>
                <td className="text-right max-md:-ml-2.5"><button className="btn-icon" title="Edit" aria-label={`Edit ${d.name}`} onClick={() => setDriver(d)}><Pencil size={18} /></button><button className="btn-icon" title="Set login" aria-label={`Set login for ${d.name}`} onClick={() => setAccount(d)}><KeyRound size={18} /></button>
                  <button className="btn-icon hover:!text-stop" title="Delete" aria-label={`Delete ${d.name}`} onClick={() => ask({ title: `Delete ${d.name}?`, body: 'The driver is removed from the fleet. This cannot be undone.', yes: 'Delete driver', danger: true, onYes: () => toast(send({ type: 'deleteDriver', id: d.id }) ?? 'Driver deleted.') })}><Trash2 size={18} /></button></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
      {addingTruck && <VehicleForm onClose={() => setAddingTruck(false)} />}
      {driver && <FormModal title={driver === 'new' ? 'Add driver' : `Edit ${driver.name}`} save="Save driver" onClose={() => setDriver(null)} fields={driverFields(driver === 'new' ? undefined : driver)}
        onSave={v => { const no = send({ type: 'saveDriver', id: driver === 'new' ? undefined : driver.id, data: v as unknown as Driver }); if (!no) toast('Driver saved.'); return no; }} />}
      {account && <FormModal title={`Login for ${account.name}`} save="Save login" onClose={() => setAccount(null)}
        fields={[{ name: 'email', label: 'Email', type: 'email', value: account.email, wide: true }, { name: 'password', label: 'New password (8 characters or more)', wide: true }]}
        onSave={v => {
          if (v.password.length < 8) return 'Use at least 8 characters.';
          api('/api/driver-login', { driverId: account.id, ...v }).then(() => toast(`${account.name} can now sign in.`)).catch((e: Error) => toast(e.message));
          return null;
        }} />}
    </Page>
  );
}
