import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { Streak } from '../src/api/types.ts'
import { bestFix, parseCheckInQr } from '../src/lib/check-in.ts'
import { addDays, addMonths, ageOn, formatTime, maskDayInput, monthGrid, parseDayInput, todayIST } from '../src/lib/dates.ts'
import { parseAmount, rupees, rupeesShort, toIndianPhone } from '../src/lib/format.ts'
import { lastSevenDays } from '../src/lib/streak.ts'
import { birthDate, isGymCode, reps, username } from '../src/lib/validate.ts'

test('days are India days', () => {
  assert.equal(todayIST(Date.parse('2026-12-13T18:29:59Z')), '2026-12-13')
  assert.equal(todayIST(Date.parse('2026-12-13T18:30:00Z')), '2026-12-14')
  assert.equal(formatTime('2026-12-13T18:30:00Z'), '12:00 am')
  assert.equal(addDays('2026-12-31', 1), '2027-01-01')
  assert.equal(addMonths('2026-01', -1), '2025-12')
})

test('month grid starts on Monday', () => {
  const weeks = monthGrid('2026-12')
  assert.deepEqual(weeks[0], [null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'])
  assert.equal(weeks.flat().filter(Boolean).length, 31)
})

test('typed dates', () => {
  assert.equal(maskDayInput('05091998'), '05/09/1998')
  assert.equal(parseDayInput('05/09/1998'), '1998-09-05')
  assert.equal(parseDayInput('31/02/2000'), null)
  assert.equal(ageOn('2008-12-14', '2026-12-13'), 17)
  assert.ok(birthDate('01/01/2099'))
})

test('money and phones', () => {
  assert.equal(rupees(1234567.5), '₹12,34,567.50')
  assert.equal(rupees(999), '₹999')
  assert.equal(rupees(100000), '₹1,00,000')
  assert.equal(rupees(-1500), '-₹1,500')
  assert.equal(rupeesShort(12500), '₹12.5k')
  assert.equal(rupeesShort(120000), '₹1.2L')
  assert.equal(parseAmount('12.345'), null)
  for (const p of ['9876543210', '09876543210', '919876543210', '+91 98765-43210']) assert.equal(toIndianPhone(p), '+919876543210')
  assert.equal(toIndianPhone('1234567890'), null)
})

test('form rules follow the API', () => {
  assert.equal(reps('8-12'), undefined)
  assert.ok(reps('12-8'))
  assert.ok(username('a..b'))
  assert.equal(username('Priya.K_1'), undefined)
  assert.ok(isGymCode('abc-234'))
  assert.ok(!isGymCode('ABC10O'))
})

test('check-in QR', () => {
  assert.deepEqual(parseCheckInQr('calfit://check-in?gym=g1&t=v1.29.abc_-9'), { gymId: 'g1', token: 'v1.29.abc_-9' })
  assert.equal(parseCheckInQr('https://example.com?gym=g1&t=x'), null)
  assert.equal(parseCheckInQr('upi://pay?pa=x@y'), null)
})

test('best location reading', () => {
  const f = (accuracyM: number, at: number, old = false) => ({ latitude: 1, longitude: 1, accuracyM, at, old })
  assert.equal(bestFix([f(20, 1000), f(60, 50_000), f(80, 59_000)], 60_000)?.accuracyM, 60)
  assert.equal(bestFix([], 0), null)
  // A cached position alone is not trusted.
  assert.equal(bestFix([f(5, 59_000, true)], 60_000), null)
  // With a wrong phone clock every reading looks old; a stream of them still works, without the first.
  assert.equal(bestFix([f(5, 57_000, true), f(30, 58_000, true), f(25, 59_000, true)], 60_000)?.accuracyM, 25)
})

const streak = (o: Partial<Streak>): Streak => ({
  status: 'ALIVE', currentStreak: 3, longestStreak: 3, totalCheckIns: 3, lastCheckInDate: null, streakStartDate: null, checkedInToday: false,
  restDay: { enabled: true, pending: false, availableFrom: null }, badges: [], nextBadge: null, pause: null, pauseDaysLeft: 7, ...o,
})
const states = (days: string[], s: Partial<Streak>, holidays: string[] = []) =>
  lastSevenDays(new Set(days.map((d) => `2026-12-${d}`)), streak(s), new Set(holidays.map((d) => `2026-12-${d}`)), '2026-12-13').map((d) => d.state)

test('a gap inside the running streak is the rest day', () => {
  assert.deepEqual(states(['09', '10', '12'], { streakStartDate: '2026-12-09', lastCheckInDate: '2026-12-12' }), ['BEFORE', 'BEFORE', 'DONE', 'DONE', 'REST', 'DONE', 'TODAY'])
})
test('a holiday is not a rest day', () => {
  assert.deepEqual(states(['10', '12'], { streakStartDate: '2026-12-10', lastCheckInDate: '2026-12-12' }, ['11'])[4], 'HOLIDAY')
})
test('yesterday is covered while the rest day is pending', () => {
  assert.equal(states(['10', '11'], { streakStartDate: '2026-12-10', lastCheckInDate: '2026-12-11', restDay: { enabled: true, pending: true, availableFrom: null } })[5], 'REST')
})
test('days that ended a streak are missed', () => {
  assert.deepEqual(states(['07', '08', '13'], { status: 'CHECKED_IN_TODAY', streakStartDate: '2026-12-13', lastCheckInDate: '2026-12-13' }), ['DONE', 'DONE', 'MISSED', 'MISSED', 'MISSED', 'MISSED', 'DONE'])
})
