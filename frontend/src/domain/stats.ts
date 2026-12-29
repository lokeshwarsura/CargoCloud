interface Fuel { date: string; totalCost: number }
interface Service { serviceDate: string; cost: number; status: string; serviceType: string }

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const index = (date: string) => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1;
const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0);

/** Money actually spent per month (bookings are not spend yet), with gaps shown as zero. */
export function monthlySpend(fuel: Fuel[], service: Service[]) {
  const done = service.filter(s => s.status === 'Completed');
  const all = [...fuel.map(f => index(f.date)), ...done.map(s => index(s.serviceDate))];
  if (!all.length) return [];
  const first = Math.min(...all), last = Math.max(...all);
  return Array.from({ length: last - first + 1 }, (_, i) => {
    const m = first + i;
    return {
      month: `${MONTHS[m % 12]} ${Math.floor(m / 12)}`,
      fuel: sum(fuel.filter(f => index(f.date) === m).map(f => f.totalCost)),
      service: sum(done.filter(s => index(s.serviceDate) === m).map(s => s.cost)),
    };
  }).slice(-12);
}

export function serviceByType(service: Service[]) {
  const totals = new Map<string, number>();
  for (const s of service) if (s.status === 'Completed') totals.set(s.serviceType, (totals.get(s.serviceType) ?? 0) + s.cost);
  return [...totals].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
}
