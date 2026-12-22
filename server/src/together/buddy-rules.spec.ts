import { describe, expect, it } from 'vitest';
import { addSharedDay, pairOf, viewBuddy } from './buddy-rules.js';
import type { BuddyState } from './buddy-rules.js';

const none = () => false;
const empty: BuddyState = { current: 0, longest: 0, start: null, last: null };
const run = (days: string[], excused = none) => days.reduce((s, d) => addSharedDay(s, d, excused), empty);

describe('streak together', () => {
  it('grows on shared days and survives one day off in a row', () => {
    expect(run(['2026-12-01', '2026-12-02', '2026-12-04'])).toEqual({ current: 3, longest: 3, start: '2026-12-01', last: '2026-12-04' });
    expect(run(['2026-12-01', '2026-12-02', '2026-12-05'])).toEqual({ current: 1, longest: 2, start: '2026-12-05', last: '2026-12-05' });
    const once = run(['2026-12-01']);
    expect(addSharedDay(once, '2026-12-01', none)).toBe(once); // the same day twice counts once
  });

  it('skips paused days', () => {
    const paused = (d: string) => d === '2026-12-03' || d === '2026-12-04';
    expect(run(['2026-12-01', '2026-12-02', '2026-12-06'], paused).current).toBe(3);
  });

  it('says when it ends tonight', () => {
    const s = run(['2026-12-01', '2026-12-02']);
    expect(viewBuddy(s, '2026-12-02', none)).toEqual({ status: 'DONE_TODAY', current: 2, endsToday: false });
    expect(viewBuddy(s, '2026-12-03', none)).toEqual({ status: 'ALIVE', current: 2, endsToday: false });
    expect(viewBuddy(s, '2026-12-04', none)).toEqual({ status: 'ALIVE', current: 2, endsToday: true });
    expect(viewBuddy(s, '2026-12-05', none)).toEqual({ status: 'BROKEN', current: 0, endsToday: false });
    expect(viewBuddy(empty, '2026-12-05', none).status).toBe('NONE');
  });

  it('stores a pair one way round', () => {
    expect(pairOf('b', 'a')).toEqual({ userAId: 'a', userBId: 'b' });
  });
});
