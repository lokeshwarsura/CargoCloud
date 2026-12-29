import { expect, it } from 'vitest';
import { day } from './day';

it('uses the date in India, which is ahead of UTC until 5:30 am', () => {
  expect(day(Date.parse('2026-12-29T20:00:00Z'))).toBe('2026-12-30');
  expect(day(Date.parse('2026-12-29T06:00:00Z'))).toBe('2026-12-29');
});
