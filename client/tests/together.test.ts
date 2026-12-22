import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { Buddy } from '../src/api/types.ts'
import { buddyCodeFrom, buddyLine, buddyLink } from '../src/lib/together.ts'

test('reads a buddy code from text, a link or a scanned QR', () => {
  assert.equal(buddyCodeFrom('123456'), '123456')
  assert.equal(buddyCodeFrom(' 123 456 '), '123456')
  assert.equal(buddyCodeFrom('123-456'), '123456')
  assert.equal(buddyCodeFrom(buddyLink('004211')), '004211')
  assert.equal(buddyCodeFrom('12345'), null)
  assert.equal(buddyCodeFrom('1234567'), null)
  assert.equal(buddyCodeFrom('calfit://buddies?code=1234567'), null)
  assert.equal(buddyCodeFrom('hello'), null)
})

test('says whose turn it is', () => {
  const b: Buddy = { buddyId: 'b', partner: { userId: 'u', name: 'Asha', username: 'asha', avatarUrl: null }, status: 'ALIVE', current: 4, longest: 4, endsToday: true, meToday: false, partnerToday: false, since: '' }
  assert.equal(buddyLine(b, 'Asha'), 'Ends tonight. Both of you check in today')
  assert.equal(buddyLine({ ...b, partnerToday: true }, 'Asha'), 'Asha checked in. Your turn!')
  assert.equal(buddyLine({ ...b, meToday: true }, 'Asha'), 'Waiting for Asha to check in')
  assert.equal(buddyLine({ ...b, meToday: true, partnerToday: true }, 'Asha'), 'You both checked in today')
  assert.equal(buddyLine({ ...b, endsToday: false, current: 0 }, 'Asha'), 'Check in on the same day to start')
})
