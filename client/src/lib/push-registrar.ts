/**
 * Sends this phone's push token to the server once per signed-in session, however often it is asked to.
 *
 * Asking Expo for the token without handing over the phone's own one (`device`) fires the "token changed" listener
 * on Android. A listener that asks again that way never stops, so it must pass the token it was given.
 */
export function createRegistrar<D extends { data: unknown }>(getToken: (device?: D) => Promise<string>, send: (token: string) => Promise<void>) {
  let seen: unknown
  let current: { token: string; done: Promise<void> } | null = null
  async function register(device?: D): Promise<void> {
    const token = await getToken(device)
    if (current?.token !== token) {
      const mine = { token, done: send(token) }
      current = mine
      // A failed attempt may be repeated later.
      mine.done.catch(() => { if (current === mine) current = null })
    }
    await current.done
  }
  return {
    register: () => register(),
    /** For the listener. The same token again is not news. */
    changed: async (device: D) => {
      if (device.data === seen) return
      seen = device.data
      await register(device)
    },
    /** Another account must register this phone again. */
    reset: () => { seen = undefined; current = null },
  }
}
