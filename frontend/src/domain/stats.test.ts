import { describe, expect, it } from 'vitest';
import { monthlySpend, serviceByType } from './stats';

const fuel = [{ date: '2026-12-02', totalCost: 100 }, { date: '2026-12-20', totalCost: 50 }, { date: '2026-10-05', totalCost: 70 }];
const service = [
  { serviceDate: '2026-12-01', cost: 30, status: 'Completed', serviceType: 'Tire Rotation' },
  { serviceDate: '2026-11-10', cost: 500, status: 'Completed', serviceType: 'Engine Repair' },
  { serviceDate: '2027-01-08', cost: 999, status: 'Scheduled', serviceType: 'Engine Repair' },
];

describe('cost statistics', () => {
  it('totals fuel and completed service by month, keeping empty months', () => {
    expect(monthlySpend(fuel, service)).toEqual([
      { month: 'Oct 2026', fuel: 70, service: 0 },
      { month: 'Nov 2026', fuel: 0, service: 500 },
      { month: 'Dec 2026', fuel: 150, service: 30 },
    ]);
  });
  it('ranks completed service cost by type and ignores bookings', () => {
    expect(serviceByType(service)).toEqual([{ label: 'Engine Repair', value: 500 }, { label: 'Tire Rotation', value: 30 }]);
  });
  it('handles no records', () => expect(monthlySpend([], [])).toEqual([]));
});
