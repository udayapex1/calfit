import { byId, ME, MEMBERS, type Member } from './data'
import type { State } from './store'

// Club Score: attendance alone cannot win. Weights add up to 100.
export const METRICS = [
  { key: 'consistency', label: 'Consistency', weight: 25, note: 'Planned sessions you completed' },
  { key: 'strength', label: 'Strength progress', weight: 20, note: 'Gain in estimated 1RM against your own past' },
  { key: 'volume', label: 'Total volume', weight: 10, note: 'Weight moved, adjusted for bodyweight' },
  { key: 'activity', label: 'Weekly activity', weight: 15, note: 'Active minutes, capped to discourage overtraining' },
  { key: 'engagement', label: 'Community', weight: 10, note: 'Comments, cheers and check-ins' },
  { key: 'improvement', label: 'Personal improvement', weight: 20, note: 'Progress compared with your last period' },
] as const
export type Period = 'week' | 'month'
export type Scope = 'gym' | 'friends' | 'all'
export type MetricKey = 'score' | (typeof METRICS)[number]['key']

export function metricsOf(m: Member, period: Period, s: State) {
  const v = [...m[period]]
  if (m.id === ME && s.trainedToday) { v[0] += 4; v[2] += 3; v[3] += 6; v[5] += 2 }
  return v.map((x) => Math.min(100, x))
}
export const scoreOf = (v: number[]) => Math.round(METRICS.reduce((a, x, i) => a + (v[i] * x.weight) / 100, 0) * 10) / 10

export function ranking(period: Period, scope: Scope, metric: MetricKey, s: State) {
  const gym = s.profile.gym || byId(ME).gym
  return MEMBERS
    .filter((m) => (m.id === ME ? s.settings.leaderboard : scope === 'all' || (scope === 'gym' ? m.gym === gym : s.following.includes(m.id))))
    .map((m) => {
      const v = metricsOf(m, period, s)
      return { m, v, value: metric === 'score' ? scoreOf(v) : v[METRICS.findIndex((x) => x.key === metric)] }
    })
    .sort((a, b) => b.value - a.value)
}
