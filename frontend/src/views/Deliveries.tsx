import { useState } from 'react';
import { Download, Search } from 'lucide-react';
import type { Delivery } from '../data/types';
import { useFleet } from '../store';
import { DeliveryList } from '../ui/DeliveryList';
import { Page, Tabs, downloadCsv, label } from '../ui/kit';

const RANK = { Critical: 0, High: 1, Medium: 2, Low: 3 };
const STAGES = ['Pending', 'Assigned', 'In Transit', 'Delivered'] as const;

export function Deliveries() {
  const { deliveries } = useFleet();
  const [stage, setStage] = useState<'All' | Delivery['status']>('All');
  const [text, setText] = useState('');
  const [sort, setSort] = useState<'due' | 'priority' | 'newest'>('due');
  const q = text.trim().toLowerCase();
  const items = deliveries
    .filter(d => (stage === 'All' || d.status === stage) && [d.id, d.from.name, d.to.name].join(' ').toLowerCase().includes(q))
    .sort((a, b) => (sort === 'priority' ? RANK[a.priority] - RANK[b.priority] : sort === 'newest' ? b.id.localeCompare(a.id, 'en', { numeric: true }) : Number(a.status === 'Delivered') - Number(b.status === 'Delivered') || a.deliveryDate.localeCompare(b.deliveryDate))); // finished ones are no longer due
  return (
    <Page title="Deliveries" action={<button className="btn-quiet" onClick={() => downloadCsv('deliveries', items.map(d => ({ id: d.id, from: d.from.name, to: d.to.name, km: d.km, kg: d.packageWeight, priority: d.priority, due: d.deliveryDate, status: label(d.status), receivedBy: d.receivedBy ?? '' })))}><Download size={17} /> Export</button>}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Tabs name="Status" value={stage} onChange={setStage} options={[['All', 'All', deliveries.length], ...STAGES.map(s => [s, label(s), deliveries.filter(d => d.status === s).length] as const)]} />
          <div className="flex w-full gap-2 md:w-auto">
            <div className="relative flex-1 md:w-60"><Search size={17} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-soft" /><input aria-label="Filter deliveries" placeholder="Place or number" value={text} onChange={e => setText(e.target.value)} className="!pl-10" /></div>
            <select aria-label="Sort by" value={sort} onChange={e => setSort(e.target.value as typeof sort)} className="!w-auto"><option value="due">Due first</option><option value="priority">Priority</option><option value="newest">Newest</option></select>
          </div>
        </div>
        <DeliveryList items={items} empty={q ? `Nothing matches “${text}”.` : 'No deliveries here yet.'} />
      </div>
    </Page>
  );
}
