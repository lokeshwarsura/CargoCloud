import { useState } from 'react';
import { Download, Plus } from 'lucide-react';
import type { ServiceRecord } from '../data/types';
import { monthlySpend, serviceByType } from '../domain/stats';
import { day } from '../domain/day';
import { useFleet } from '../store';
import { useShell } from '../ui/shell';
import { MonthlyChart, RankedBars } from '../ui/charts';
import { FormModal, Page, Tabs, Tag, downloadCsv, niceDate, rupees } from '../ui/kit';


export function Records() {
  const { vehicles, fuelRecords, serviceRecords, send } = useFleet();
  const { show, toast } = useShell();
  const [form, setForm] = useState<'fuel' | 'service' | ServiceRecord | null>(null);
  const reg = (id: string) => vehicles.find(v => v.id === id)?.registrationNumber ?? id;
  const trucks = vehicles.map(v => ({ value: v.id, label: v.registrationNumber }));
  const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0);
  const close = () => setForm(null);
  const [log, setLog] = useState<'service' | 'fuel'>('service');
  const plate = (id: string) => <button className="link" onClick={() => show({ kind: 'vehicle', id })}>{reg(id)}</button>;
  const say = (refusal: string | null, done: string) => { if (!refusal) toast(done); return refusal; };
  const fuel = sum(fuelRecords.map(r => r.totalCost));
  const service = sum(serviceRecords.filter(r => r.status === 'Completed').map(r => r.cost));
  const booked = sum(serviceRecords.filter(r => r.status === 'Scheduled').map(r => r.cost));

  return (
    <Page title="Costs" action={<>
      <button className="btn-quiet" onClick={() => setForm('service')}><Plus size={15} /> Book service</button>
      <button className="btn" onClick={() => setForm('fuel')}><Plus size={15} /> Add fuel</button>
    </>}>
      <ul className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        {[['Total spent', fuel + service, 'Fuel and completed service'], ['Fuel', fuel, `${fuelRecords.length} fill-ups`], ['Service', service, `${serviceRecords.filter(r => r.status === 'Completed').length} jobs done`], ['Booked', booked, 'Estimated, not spent yet']].map(([name, n, detail], i) => (
          <li key={String(name)} className={`rounded-2xl p-4 md:p-6 ${i ? 'bg-mist' : 'bg-ink text-white'}`}><p className={`text-[15px] font-medium ${i ? 'text-soft' : 'text-white/80'}`}>{name}</p><p className="mt-2 text-2xl leading-none font-bold tracking-tight md:text-3xl">{rupees(Math.round(Number(n)))}</p><p className={`mt-2 text-sm ${i ? 'text-soft' : 'text-white/80'}`}>{detail}</p></li>
        ))}
      </ul>
      <section className="card p-5 md:p-7"><h2 className="mb-3 text-2xl font-bold">Spend by month</h2><MonthlyChart data={monthlySpend(fuelRecords, serviceRecords)} /></section>
      <div className="grid gap-6 md:grid-cols-2">
        <section className="card p-5 md:p-7">
          <h2 className="mb-4 text-2xl font-bold">Fuel by truck</h2>
          <RankedBars empty="No fuel recorded yet." data={vehicles.map(v => ({ label: v.registrationNumber, value: sum(fuelRecords.filter(r => r.vehicleId === v.id).map(r => r.totalCost)) })).sort((a, b) => b.value - a.value)} />
        </section>
        <section className="card p-5 md:p-7">
          <h2 className="mb-4 text-2xl font-bold">Service by type of work</h2>
          <RankedBars empty="No completed service yet." data={serviceByType(serviceRecords)} />
        </section>
      </div>

      <section aria-label="Records">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <Tabs name="Record type" value={log} onChange={setLog} options={[['service', 'Service', serviceRecords.length], ['fuel', 'Fuel log', fuelRecords.length]]} />
          <button className="btn-quiet" onClick={() => (log === 'fuel' ? downloadCsv('fuel', fuelRecords) : downloadCsv('service', serviceRecords))}><Download size={15} /> Export {log}</button>
        </div>
        <div className="card relative overflow-x-auto">
          {log === 'service' ? (
            <table className="data-table">
              <thead><tr><th>Truck</th><th>Work</th><th>Date</th><th className="text-right">Cost</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>{[...serviceRecords].sort((a, b) => b.serviceDate.localeCompare(a.serviceDate)).map(r => (
                <tr key={r.id}>
                  <td>{plate(r.vehicleId)}</td><td className="!whitespace-normal"><div className="font-bold md:min-w-48">{r.serviceType}<div className="font-normal text-soft">{r.description}</div></div></td>
                  <td data-label="Date">{niceDate(r.serviceDate)}</td><td data-label="Cost" className="text-right font-bold">{rupees(r.cost)}</td><td data-label="Status"><Tag>{r.status}</Tag></td>
                  <td className="text-right">{r.status === 'Scheduled' && <button className="btn-quiet" onClick={() => setForm(r)}>Complete</button>}</td>
                </tr>
              ))}</tbody>
            </table>
          ) : (
            <table className="data-table">
              <thead><tr><th>Truck</th><th>Date</th><th className="text-right">Quantity</th><th className="text-right">Rate</th><th className="text-right">Total</th><th className="text-right">Odometer</th></tr></thead>
              <tbody>{[...fuelRecords].sort((a, b) => b.date.localeCompare(a.date)).map(r => (
                <tr key={r.id}><td>{plate(r.vehicleId)}</td><td data-label="Date">{niceDate(r.date)}</td><td data-label="Quantity" className="text-right">{r.fuelQuantity}</td><td data-label="Rate" className="text-right">{rupees(r.costPerUnit)}</td><td data-label="Total" className="text-right font-bold">{rupees(r.totalCost)}</td><td data-label="Odometer" className="text-right">{r.odometerReading.toLocaleString('en-IN')} km</td></tr>
              ))}</tbody>
            </table>
          )}
        </div>
      </section>

      {form === 'fuel' && <FormModal title="Add fuel" save="Save fuel entry" onClose={close}
        fields={[
          { name: 'vehicleId', label: 'Truck', options: trucks },
          { name: 'date', label: 'Date', type: 'date', value: day() },
          { name: 'fuelQuantity', label: 'Quantity (litres, kg or kWh)', type: 'number' },
          { name: 'costPerUnit', label: 'Rate (₹)', type: 'number' },
          { name: 'odometerReading', label: 'Odometer (km)', type: 'number' },
          { name: 'fullTank', label: 'Tank filled to the top?', options: [{ value: '1', label: 'Yes, full tank' }, { value: '0', label: 'No, topped up' }], value: '1' },
        ]}
        onSave={v => say(send({ type: 'addFuel', data: { vehicleId: v.vehicleId, date: v.date, fuelQuantity: Number(v.fuelQuantity), costPerUnit: Number(v.costPerUnit), totalCost: Math.round(Number(v.fuelQuantity) * Number(v.costPerUnit) * 100) / 100, odometerReading: Number(v.odometerReading), fullTank: v.fullTank === '1' ? 1 : 0 } }), 'Fuel entry saved.')} />}
      {form === 'service' && <FormModal title="Book service" save="Book service" onClose={close}
        fields={[
          { name: 'vehicleId', label: 'Truck', options: trucks },
          { name: 'serviceType', label: 'Work', options: ['Routine Service', 'Engine Repair', 'Brake Replacement', 'Tire Rotation', 'Pollution/Insurance Inspection'] },
          { name: 'serviceDate', label: 'Date', type: 'date', value: day() },
          { name: 'cost', label: 'Estimated cost (₹)', type: 'number' },
          { name: 'description', label: 'Notes' },
        ]}
        onSave={v => say(send({ type: 'scheduleService', data: { vehicleId: v.vehicleId, serviceType: v.serviceType, serviceDate: v.serviceDate, description: v.description, cost: Number(v.cost) } }), 'Service booked.')} />}
      {form && typeof form === 'object' && <FormModal title={`Complete service for ${reg(form.vehicleId)}`} save="Mark complete" onClose={close}
        fields={[{ name: 'cost', label: 'Final cost (₹)', type: 'number', value: form.cost }]}
        onSave={v => say(send({ type: 'completeService', id: form.id, cost: Number(v.cost) }), 'Service completed.')} />}
    </Page>
  );
}
