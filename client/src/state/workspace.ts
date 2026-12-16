import AsyncStorage from '@react-native-async-storage/async-storage'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

import type { Me, Membership, Role } from '@/api/types'

export interface Workspace { gymId: string; role: Role }

interface WorkspaceState {
  selected: Workspace | null
  /** Gyms that answered GYM_READ_ONLY. Trainers and members cannot see the subscription, so this is how the app learns it. */
  readOnly: Record<string, boolean>
  select: (w: Workspace | null) => void
  setReadOnly: (gymId: string, value: boolean) => void
  reset: () => void
}

export const useWorkspace = create<WorkspaceState>()(
  persist(
    (set) => ({
      selected: null,
      readOnly: {},
      select: (selected) => set({ selected }),
      setReadOnly: (gymId, value) => set((s) => (!!s.readOnly[gymId] === value ? s : { readOnly: { ...s.readOnly, [gymId]: value } })),
      reset: () => set({ selected: null, readOnly: {} }),
    }),
    { name: 'oneclub.workspace', storage: createJSONStorage(() => AsyncStorage), partialize: (s) => ({ selected: s.selected }) },
  ),
)

const RANK: Record<Role, number> = { OWNER: 0, TRAINER: 1, MEMBER: 2 }

/** The stored choice while it is still valid, otherwise the highest active role. */
export function resolveWorkspace(me: Pick<Me, 'gyms'>, selected: Workspace | null): Membership | null {
  const active = me.gyms.filter((g) => g.status === 'ACTIVE')
  return active.find((g) => g.gymId === selected?.gymId && g.role === selected.role) ?? [...active].sort((a, b) => RANK[a.role] - RANK[b.role])[0] ?? null
}
