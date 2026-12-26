import { useState } from 'react'
import { View } from 'react-native'

import { useAlerts, useSetAlerts } from '@/api/aura'
import { useMe } from '@/api/auth'
import { useConnections } from '@/api/social'
import type { AlertChoice, AlertMode } from '@/api/types'
import { CheckRow } from '@/components/Form'
import { Ic, Seg, T } from '@/components/kit'
import { Screen } from '@/components/Screen'
import { Loaded } from '@/components/States'
import { Text } from '@/components/Text'
import { Avatar, Row } from '@/components/ui'
import { color } from '@/theme'

type Side = 'people' | 'communities'

/** Whose news may buzz the phone. Everything still shows in the app. */
export default function AlertsScreen() {
  const { data: me } = useMe()
  const [side, setSide] = useState<Side>('people')
  const query = useAlerts()
  const save = useSetAlerts()
  const following = useConnections(me?.id ?? '', 'following')
  const people = side === 'people'
  const gyms = [...new Map((me?.gyms ?? []).filter((g) => g.status === 'ACTIVE').map((g) => [g.gymId, g])).values()]
  return (
    <Screen back title="Notify me from" refreshing={query.isRefetching} onRefresh={() => void query.refetch()}>
      <Seg label="Notify me from" v={side} on={setSide} o={[['people', 'People'], ['communities', 'Communities']]} />
      <Loaded query={query} rows={3}>
        {(now) => {
          const shown = save.isPending && save.variables[side] ? save.variables[side] : now[side]
          const put = (c: AlertChoice) => { if (!save.isPending) save.mutate({ [side]: c }) }
          const toggle = (id: string) => put({ ...shown, chosen: shown.chosen.includes(id) ? shown.chosen.filter((x) => x !== id) : [...shown.chosen, id] })
          const list = people
            ? following.items.map((p) => ({ id: p.userId, title: p.name ?? p.username ?? 'Someone', sub: p.username ? `@${p.username}` : '', left: <Avatar name={p.name} url={p.avatarUrl} size={44} /> }))
            : gyms.map((g) => ({ id: g.gymId, title: g.gymName, sub: 'Your gym', left: <View style={{ width: 44, height: 44, borderRadius: 15, backgroundColor: color.soft, alignItems: 'center', justifyContent: 'center' }}><Ic n="home" c={color.acc} /></View> }))
          const modes: [AlertMode, string][] = [['EVERYONE', people ? 'Everyone I follow' : 'All my communities'], ['CHOSEN', 'Only the ones I choose'], ['NONE', 'No one']]
          return <>
            <View>{modes.map(([mode, title]) => <Row key={mode} title={title} selected={shown.mode === mode} chevron={false} onPress={() => put({ ...shown, mode })} />)}</View>
            {shown.mode === 'CHOSEN' && (
              <View style={{ gap: 4 }}>
                <Text v="label">{shown.chosen.length ? `${shown.chosen.length} chosen` : people ? 'Choose people' : 'Choose communities'}</Text>
                {list.map((x) => (
                  <CheckRow key={x.id} checked={shown.chosen.includes(x.id)} onChange={() => toggle(x.id)}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>{x.left}<View style={{ flex: 1 }}><Text v="strong">{x.title}</Text>{!!x.sub && <Text v="small" c={color.mute}>{x.sub}</Text>}</View></View>
                  </CheckRow>
                ))}
                {!list.length && <T c={color.mute}>{people ? 'You do not follow anyone yet.' : 'You are not in a gym yet.'}</T>}
              </View>
            )}
            <T s={14} c={color.mute}>{people ? 'Covers likes, comments, cheers, pokes, messages and your circle. You can still find everything in the app.' : 'Covers notices from your gym. Fees and your own reminders always come through. You can still find everything in the app.'}</T>
          </>
        }}
      </Loaded>
    </Screen>
  )
}
