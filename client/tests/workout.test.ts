import assert from 'node:assert/strict'
import { test } from 'node:test'

import { kg, kgShort, newId, parseKg, parseReps, readSets, setText, volume } from '../src/lib/workout.ts'

test('typed weights and reps', () => {
  assert.equal(parseKg('82.5'), 82.5)
  assert.equal(parseKg('82,5'), 82.5)
  assert.equal(parseKg(' '), 0)
  for (const bad of ['-5', '1001', '82.555', 'abc', '.', '5.']) assert.equal(parseKg(bad), null, bad)
  assert.equal(parseReps('12'), 12)
  for (const bad of ['0', '101', '', '5.5']) assert.equal(parseReps(bad), null, bad)
})

test('unused rows are left out and half-filled rows are reported', () => {
  assert.deepEqual(readSets([{ kg: '60', reps: '10' }, { kg: '', reps: '' }, { kg: '80', reps: '' }, { kg: '', reps: '15' }]), { sets: [{ reps: 10, weightKg: 60 }, { reps: 15, weightKg: 0 }], bad: [2] })
})

test('weights are written the Indian way', () => {
  assert.equal(volume([{ reps: 3, weightKg: 22.35 }, { reps: 10, weightKg: 0 }]), 67.05)
  assert.equal(kg(62.5), '62.5 kg')
  assert.equal(kg(999.6), '999.6 kg')
  assert.equal(kg(1427.5), '1,428 kg')
  assert.equal(kg(1234567), '12,34,567 kg')
  assert.deepEqual([kgShort(950), kgShort(12500), kgShort(120000)], ['950', '12.5k', '1.2L'])
  assert.deepEqual([setText({ weightKg: 62.5, reps: 5 }), setText({ weightKg: 0, reps: 12 })], ['62.5 kg × 5', '12 reps'])
})

test('ids are UUIDs, which the server checks', () => {
  assert.match(newId(), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/)
})
