import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import { CHANNELS } from '../src/lib/channels.ts'

// Android shows nothing at all for a channel that the phone does not have.
test('every channel the server sends to exists in the app', () => {
  const policy = readFileSync(new URL('../../server/src/notifications/notification-policy.ts', import.meta.url), 'utf8')
  const used = /export type Category = (.*);/.exec(policy)![1]!.match(/\w+/g)!
  assert.deepEqual([...used, 'quiet'], CHANNELS.map((c) => c.id))
})
