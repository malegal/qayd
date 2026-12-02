import { describe, it, expect } from 'vitest';
import { addDaysToDate } from './deadlinesEngine';

describe('deadlinesEngine.addDaysToDate', () => {
  it('يضيف 40 يومًا (استئناف مدني) عبر حدود الشهور', () => {
    expect(addDaysToDate('2026-01-05', 40)).toBe('2026-02-14');
  });
  it('يضيف 60 يومًا (نقض) عبر حدود السنة', () => {
    expect(addDaysToDate('2026-11-19', 60)).toBe('2027-01-18');
  });
  it('لا يتأثر بتغيير التوقيت الصيفي', () => {
    expect(addDaysToDate('2026-04-20', 10)).toBe('2026-04-30');
    expect(addDaysToDate('2026-10-20', 10)).toBe('2026-10-30');
  });
  it('يقبل تاريخًا بصيغة ISO كاملة', () => {
    expect(addDaysToDate('2026-03-01T22:00:00.000Z', 1)).toBe('2026-03-02');
  });
});
