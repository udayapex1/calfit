import { useSyncExternalStore } from 'react'

/** A tiny shared state with a hook: `const use = create(() => init)`, then `use((s) => s.x)`, `use.set({...})`. */
export function create<T extends object>(init: () => T) {
  let state = init()
  const subs = new Set<() => void>()
  function use<S>(pick: (s: T) => S): S {
    return useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb) }, () => pick(state))
  }
  use.get = () => state
  use.set = (patch: Partial<T> | ((s: T) => Partial<T>)) => {
    state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) }
    for (const cb of subs) cb()
  }
  return use
}
