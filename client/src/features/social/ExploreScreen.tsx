import { router } from 'expo-router'
import { Check, Search, SearchX, Activity, UserPlus, Users, X } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { View } from 'react-native'

import { useMe } from '@/api/auth'
import { useAnswerRequest, useFollowRequests, useSearchPeople, useSuggestions } from '@/api/social'
import type { Person } from '@/api/types'
import { Field } from '@/components/Form'
import { Screen } from '@/components/Screen'
import { Empty, Loaded } from '@/components/States'
import { IconButton, Row, RowIcon, Section } from '@/components/ui'
import { color } from '@/theme'

import { PersonRow } from './PersonRow'

export function RequestActions({ person }: { person: Person }) {
  const answer = useAnswerRequest()
  const send = (accept: boolean) => answer.mutate({ userId: person.userId, accept })
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      <IconButton icon={Check} label={`Accept ${person.name}`} tone="ink" size={42} disabled={answer.isPending} onPress={() => send(true)} />
      <IconButton icon={X} label={`Decline ${person.name}`} tone="soft" size={42} disabled={answer.isPending} onPress={() => send(false)} />
    </View>
  )
}

/** Find people: by name, who asked to follow, and who trains at the same gyms. */
export function ExploreScreen({ back }: { back?: boolean }) {
  const { data: me } = useMe()
  const adult = me?.ageGroup === 'ADULT'
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 350)
    return () => clearTimeout(t)
  }, [text])
  const searching = text.trim().length >= 2
  const found = useSearchPeople(adult ? q : '')
  const requests = useFollowRequests(adult)
  const people = useSuggestions(adult)
  if (me && !adult) {
    return <Screen back={back} title="Explore"><Empty icon={Users} title="For people aged 18 and over" text="Following others is not open to younger members. Your workouts, records and streak work as always." /></Screen>
  }
  return (
    <Screen back={back} title="Explore" refreshing={people.isRefetching} onRefresh={() => { void people.refetch(); void requests.refetch(); if (searching) void found.refetch() }}>
      <Field label="Find people" value={text} onChangeText={setText} placeholder="Name or username" autoCapitalize="none" autoCorrect={false} returnKeyType="search" maxLength={60} right={<Search size={20} color={color.mute} />} />
      {searching
        ? <Section title="Results">
            <Loaded query={q.length >= 2 ? found : { data: undefined, error: null, refetch: found.refetch }} rows={3}>
              {(r) => r.items.length ? <View style={{ gap: 8 }}>{r.items.map((p) => <PersonRow key={p.userId} person={p} />)}</View>
                : <Empty icon={SearchX} title="Nobody found" text="People outside your gyms only show up here if they chose to. Their exact username always works." />}
            </Loaded>
          </Section>
        : <>
            {back && <Row left={<RowIcon icon={Activity} />} title="Activity" sub="Records, badges and check-ins of people you follow" onPress={() => router.push('/activity')} />}
            {!!requests.data?.items.length && (
              <Section title="Follow requests"><View style={{ gap: 8 }}>{requests.data.items.map((p) => <PersonRow key={p.userId} person={p} actions={<RequestActions person={p} />} />)}</View></Section>
            )}
            <Section title="At your gyms">
              <Loaded query={people} rows={4}>
                {(r) => r.items.length ? <View style={{ gap: 8 }}>{r.items.map((p) => <PersonRow key={p.userId} person={p} />)}</View>
                  : <Empty icon={UserPlus} title="No new people right now" text="Members of your gyms with a public profile show up here. You can also search for a username." />}
              </Loaded>
            </Section>
          </>}
    </Screen>
  )
}
