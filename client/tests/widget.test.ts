import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { Dashboard, Streak } from '../src/api/types.ts'
import { addDays } from '../src/lib/dates.ts'
import { gymSnapshotOf, gymView, snapshotOf, widgetView } from '../src/lib/widget.ts'

const streak = (over: Partial<Streak> = {}): Streak => ({
  status: 'ALIVE', currentStreak: 11, longestStreak: 11, totalCheckIns: 30, lastCheckInDate: '2026-12-19', streakStartDate: '2026-12-08', checkedInToday: false,
  restDay: { enabled: true, pending: false, availableFrom: null }, badges: [], nextBadge: { code: 'D14', name: '14 days', description: null, threshold: 14, daysToGo: 3 }, pause: null, pauseDaysLeft: 7, ...over,
})
const before = ['2026-12-14', '2026-12-15', '2026-12-17', '2026-12-18', '2026-12-19']
const today = '2026-12-20'
const checkedIn = streak({ status: 'CHECKED_IN_TODAY', checkedInToday: true, currentStreak: 12, lastCheckInDate: today, nextBadge: { code: 'D14', name: '14 days', description: null, threshold: 14, daysToGo: 2 } })

test('widget asks for a check-in, then shows today as done', () => {
  const open = widgetView(snapshotOf(streak(), before, today), today)
  assert.deepEqual([open.count, open.done, open.line], [11, false, 'Check in today to keep it going.'])
  assert.deepEqual(open.week.map((d) => d.state), ['DONE', 'DONE', 'REST', 'DONE', 'DONE', 'DONE', 'TODAY'])

  // The history has not loaded again yet, so it does not hold today.
  const done = widgetView(snapshotOf(checkedIn, before, today), today)
  assert.deepEqual([done.count, done.done, done.line, done.badge.line], [12, true, 'Done for today.', '2 more days to badge'])
  assert.equal(done.week.at(-1)?.state, 'DONE')
  assert.equal(done.badge.share, 12 / 14)
})

test('widget turns over to the new day without the app', () => {
  const next = widgetView(snapshotOf(checkedIn, before, today), '2026-12-21')
  assert.deepEqual([next.count, next.done, next.line], [12, false, 'Check in today to keep it going.'])
  assert.deepEqual(next.week.slice(-2).map((d) => d.state), ['DONE', 'TODAY'])
})

test('widget does not guess a streak after days without the app', () => {
  const later = widgetView(snapshotOf(checkedIn, before, today), '2026-12-23')
  assert.deepEqual([later.count, later.done, later.line], [null, false, 'Open CALFIT to update.'])
  assert.deepEqual(later.week.slice(-4).map((d) => d.state), ['DONE', 'BEFORE', 'BEFORE', 'TODAY'])
})

test('widget without data or streak invites to start', () => {
  assert.deepEqual([widgetView(null, today).count, widgetView(null, today).done], [0, false])
  const fresh = snapshotOf(streak({ status: 'NONE', currentStreak: 0, lastCheckInDate: null, streakStartDate: null }), [], today)
  assert.equal(widgetView(fresh, today).line, 'Check in at your gym to start.')
  assert.equal(widgetView(fresh, '2026-12-28').count, 0)
})

const dashboard = (count: number) => ({ gymId: 'g', members: { active: 86 }, attendance: { last7Days: [12, 10, 14, 8, 16, 11, count].map((n, i) => ({ date: addDays(today, i - 6), count: n })) } }) as Dashboard

test('gym widget says how old its number is, and never shows yesterday as today', () => {
  const saved = gymSnapshotOf(dashboard(25), null, '2026-12-20T13:10:00.000Z')
  const now = gymView(saved, today)
  assert.deepEqual([now.title, now.count, now.line, now.days.map((d) => d.count)], ['Checked in today', 25, 'of 86 members', [12, 10, 14, 8, 16, 11, 25]])
  assert.match(now.note, /^At 6:40/)
  const next = gymView(saved, '2026-12-21')
  // Yesterday was still going on when the app was last open.
  assert.deepEqual([next.count, next.note, next.days.map((d) => d.count)], [null, 'Open CALFIT to update', [10, 14, 8, 16, 11, null, null]])
  assert.deepEqual([gymView(gymSnapshotOf(dashboard(0), 'Iron Den'), today).count, gymView(gymSnapshotOf(dashboard(0), 'Iron Den'), today).title], [0, 'Iron Den'])
  assert.equal(gymView(null, today).count, null)
})
