import assert from 'node:assert/strict'
import { test } from 'node:test'

import { createRegistrar } from '../src/lib/push-registrar.ts'

const settle = () => new Promise((r) => setTimeout(r, 20))
/** Like Android: asking for the phone's own token announces it to the listener. */
function phone() {
  const sent: string[] = []
  const state = { native: 'A', fail: false, asked: 0 }
  const registrar = createRegistrar<{ data: string }>(
    async (device) => {
      state.asked++
      if (!device) { const data = state.native; queueMicrotask(() => { registrar.changed({ data }).catch(() => undefined) }) }
      return `expo-${device?.data ?? state.native}`
    },
    async (token) => { sent.push(token); if (state.fail) throw new Error('offline') },
  )
  return { registrar, sent, state }
}

test('a token is sent once, although asking for it fires the listener', async () => {
  const { registrar, sent, state } = phone()
  await Promise.all([registrar.register(), registrar.register()])
  await settle()
  await registrar.register()
  await settle()
  assert.deepEqual(sent, ['expo-A'])
  assert.ok(state.asked <= 4, `asked ${state.asked} times`)
})

test('a new token, another account and a failed attempt are sent again', async () => {
  const { registrar, sent, state } = phone()
  await registrar.register(); await settle()
  state.native = 'B'
  await registrar.changed({ data: 'B' }); await settle()
  assert.deepEqual(sent, ['expo-A', 'expo-B'])
  registrar.reset()
  await registrar.register(); await settle()
  assert.equal(sent.length, 3)
  registrar.reset(); state.fail = true
  await assert.rejects(registrar.register()); await settle()
  const before = sent.length
  state.fail = false
  await registrar.register(); await settle()
  assert.equal(sent.length, before + 1)
})
