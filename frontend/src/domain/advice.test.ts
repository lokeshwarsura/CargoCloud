import { describe, expect, it } from 'vitest';
import { seed } from '../data/seed';
import { needsAttention, documentAlerts, suggestAssignment, tripCost } from './advice';

const T0 = Date.parse('2026-12-29T06:00:00.000Z');

describe('document alerts', () => {
  it('lists expired documents and ones ending within 30 days', () => {
    const s = seed(T0);
    s.vehicles[0].pollutionCertificateExpiry = '2027-01-15';
    const alerts = documentAlerts(s, T0);
    expect(alerts).toContainEqual({ id: 'V-103-insurance', expired: true, text: 'DL 12CE 2241 insurance expired on 2026-12-10' });
    expect(alerts.find(a => a.id === 'V-101-pollution certificate')).toMatchObject({ expired: false });
    expect(alerts.some(a => a.id.startsWith('V-102'))).toBe(false);
  });
});

describe('suggestion', () => {
  it('picks a legal truck that can carry the load and the best free driver', () => {
    const s = seed(T0);
    expect(suggestAssignment(s, s.deliveries.find(d => d.id === 'DEL-303')!, T0)).toMatchObject({ vehicleId: 'V-105', driverId: 'D-203' });
  });
  it('says why when nothing fits', () => {
    const s = seed(T0);
    const d = { ...s.deliveries[2], packageWeight: 99_000 };
    expect(suggestAssignment(s, d, T0)).toEqual({ problem: 'No free truck with valid papers can carry 99,000 kg.' });
  });
});

describe('trip cost', () => {
  it('uses the latest price paid for that fuel', () => {
    const s = seed(T0);
    const heavy = s.vehicles.find(v => v.id === 'V-101')!;
    const diesel = [...s.fuelRecords].filter(r => s.vehicles.find(v => v.id === r.vehicleId)?.fuelType === 'Diesel').sort((a, b) => a.date.localeCompare(b.date)).at(-1)!;
    expect(tripCost(s, heavy, 100, 0)).toBe(Math.round(100 * 0.22 * diesel.costPerUnit));
    expect(tripCost(s, heavy, 100, 10_000)).toBeGreaterThan(tripCost(s, heavy, 100, 0));
  });
});

describe('needsAttention', () => {
  const now = Date.parse('2026-12-29T06:00:00Z');
  it('lists what someone has to act on, urgent first', () => {
    const s = seed(now);
    const items = needsAttention(s, now);
    expect(items.map(i => i.id)).toEqual(['DEL-303', 'D-204-licence', 'V-103-insurance', 'M-501', 'DEL-304']);
    expect(items.map(i => i.urgent)).toEqual([true, true, true, true, false]);
    expect(items[0]).toMatchObject({ title: 'DEL-303 needs a truck', deliveryId: 'DEL-303' });
  });
  it('puts a stopped truck at the top', () => {
    const s = seed(now);
    s.deliveries[1].departedAt = null;
    expect(needsAttention(s, now)[0]).toMatchObject({ id: 'DEL-302', title: 'DL 3CB 8952 has stopped', urgent: true });
  });
  it('lists a truck waiting for its driver to confirm', () => {
    const later = now + 9 * 3_600_000;
    expect(needsAttention(seed(now), later).find(i => i.id === 'DEL-301')).toMatchObject({ title: 'DL 1CA 4582 has arrived', urgent: false, deliveryId: 'DEL-301' });
  });
  it('makes an overdue delivery urgent', () => {
    const later = Date.parse('2027-01-02T06:00:00Z');
    expect(needsAttention(seed(now), later).find(i => i.id === 'DEL-304')).toMatchObject({ urgent: true });
  });
});
