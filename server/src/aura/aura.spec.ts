import { describe, expect, it } from 'vitest';
import { className, dots, rank, weightClass } from './aura.js';

describe('aura rules', () => {
  it('scores strength with DOTS', () => {
    expect(dots(200, 83, 'MEN')).toBe(135);
    expect(dots(100, 60, 'WOMEN')).toBeGreaterThan(dots(100, 60, 'MEN'));
    expect(dots(100, null, 'MEN')).toBe(0);
    expect(dots(100, 80, null)).toBe(0);
    expect(dots(100, 300, 'MEN')).toBe(dots(100, 210, 'MEN')); // clamped
  });

  it('puts people in weight classes', () => {
    expect(weightClass(83, 'MEN')).toBe('MEN 83');
    expect(weightClass(83.1, 'MEN')).toBe('MEN 93');
    expect(weightClass(130, 'MEN')).toBe('MEN 120+');
    expect(weightClass(50, 'WOMEN')).toBe('WOMEN 52');
    expect(weightClass(null, 'MEN')).toBeNull();
    expect(className('MEN 83')).toBe('Up to 83 kg');
    expect(className('MEN 120+')).toBe('Over 120 kg');
  });

  it('ranks highest first, shares ties and drops zero', () => {
    const r = rank([{ s: 3 }, { s: 0 }, { s: 5 }, { s: 3 }, { s: 1 }], (x) => x.s);
    expect(r.map((x) => [x.score, x.rank])).toEqual([[5, 1], [3, 2], [3, 2], [1, 4]]);
  });
});
