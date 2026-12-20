import assert from 'node:assert/strict'
import { test } from 'node:test'

import { firstPage, keepOf } from '../src/lib/cache.ts'

test('only own start screens are kept on the phone', () => {
  assert.deepEqual([['me'], ['me-plans', { status: 'ACTIVE' }], ['gym', 'g', 'details']].map(keepOf), ['always', 'always', 'always'])
  assert.deepEqual([['me-streak'], ['me-fitness'], ['me-check-ins', {}], ['gym', 'g', 'dashboard', 'today'], ['gym', 'g', 'holidays', '2026-12-14']].map(keepOf), Array(5).fill('today'))
  for (const key of [['gym', 'g', 'members', 'list', {}], ['gym', 'g', 'qr'], ['gym', 'g', 'fees', 'list', {}], ['gym', 'g', 'dashboard', 'quiet', {}], ['gym', 'g', 'join-requests', {}], ['me-plans', 'id'], ['me-notifications', {}], ['gym-preview', 'ABC234']]) assert.equal(keepOf(key), null, key.join())
})

test('long lists keep their first page', () => {
  assert.deepEqual(firstPage({ pages: [1, 2, 3], pageParams: [undefined, 'a', 'b'] }), { pages: [1], pageParams: [undefined] })
  assert.deepEqual(firstPage({ id: 1 }), { id: 1 })
})
