import { describe, expect, it } from 'vitest';
import { anyExcused, completeDay, ringOrder, viewHomie } from './circle-rules.js';
import type { HomieState } from './circle-rules.js';

const none = () => false;
const start: HomieState = { current: 0, longest: 0, last: null, hold: null };

describe('homie streak', () => {
  it('grows by one on each complete day in a row', () => {
    const a = completeDay(start, '2026-12-01', none);
    const b = completeDay(a, '2026-12-02', none);
    expect(b).toMatchObject({ current: 2, longest: 2, last: '2026-12-02' });
    expect(completeDay(b, '2026-12-02', none)).toBe(b); // once a day
  });

  it('starts again from 1 after one day that was not complete: no rest day', () => {
    const b = { current: 5, longest: 5, last: '2026-12-02', hold: null };
    expect(completeDay(b, '2026-12-04', none)).toMatchObject({ current: 1, longest: 5 });
    expect(viewHomie(b, '2026-12-04', none)).toEqual({ status: 'BROKEN', current: 0 });
    expect(viewHomie(b, '2026-12-03', none)).toEqual({ status: 'ALIVE', current: 5 });
    expect(viewHomie(b, '2026-12-02', none)).toEqual({ status: 'DONE_TODAY', current: 5 });
    expect(viewHomie(start, '2026-12-02', none)).toEqual({ status: 'NONE', current: 0 });
  });

  it('skips days when a homie’s gym was closed', () => {
    const closed = (d: string) => d === '2026-12-03';
    const b = { current: 5, longest: 5, last: '2026-12-02', hold: null };
    expect(completeDay(b, '2026-12-04', closed)).toMatchObject({ current: 6 });
    expect(viewHomie(b, '2026-12-04', closed).status).toBe('ALIVE');
  });

  it('keeps the streak without +1 on a held day', () => {
    const b = { current: 5, longest: 5, last: '2026-12-02', hold: '2026-12-03' };
    expect(completeDay(b, '2026-12-03', none)).toMatchObject({ current: 5, last: '2026-12-03' });
  });

  it('orders the ring by check-in time, then the people still to come', () => {
    const p = (id: string, t: number | null) => ({ id, checkedInAt: t === null ? null : new Date(t) });
    expect(ringOrder([p('a', null), p('b', 20), p('c', 10)]).map((x) => x.id)).toEqual(['c', 'b', 'a']);
  });

  it('excuses a day when any one person could not come', () => {
    expect(anyExcused([none, (d) => d === 'x'])('x')).toBe(true);
    expect(anyExcused([none])('x')).toBe(false);
  });
});
