import { describe, expect, it } from 'vitest';
import { routeBetween } from '../data/roads';
import { pointAt } from './geo';

describe('routes', () => {
  it('follows roads, so a route has many points and is longer than a straight line', () => {
    const r = routeBetween('gsec45', 'cp');
    expect(r.path.length).toBeGreaterThan(20);
    expect(r.km).toBeGreaterThan(22);
  });
  it('runs the other way when asked', () => {
    const there = routeBetween('gsec45', 'cp'), back = routeBetween('cp', 'gsec45');
    expect(back.path[0]).toEqual(there.path[there.path.length - 1]);
  });
  it('places a vehicle part way along the path', () => {
    const path: [number, number][] = [[28, 77], [28, 77.1], [28, 77.2]];
    expect(pointAt(path, 20, 0).lng).toBeCloseTo(77);
    expect(pointAt(path, 20, 5).lng).toBeCloseTo(77.05);
    expect(pointAt(path, 20, 99).lng).toBeCloseTo(77.2);
  });
});
