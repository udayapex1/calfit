import { router, type Href } from 'expo-router'
import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs'
import type { LucideIcon } from 'lucide-react-native'
import { Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { color, floating, radius, TAB_BAR_HEIGHT } from '@/theme'

import { InTabs } from './Screen'
import { Text } from './Text'

export interface TabItem { name: string; label: string; icon: LucideIcon; badge?: boolean; /** Opens this screen over the tabs instead of being a tab. */ open?: Href }

/** The tabs of one role. Screens and bar come from the same list: a screen that is not declared does not show. */
export function RoleTabs({ items }: { items: TabItem[] }) {
  return (
    <InTabs value>
      <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <TabBar {...props} items={items} />}>
        {items.filter((i) => !i.open).map(({ name, label }) => <Tabs.Screen key={name} name={name} options={{ title: label }} />)}
      </Tabs>
    </InTabs>
  )
}

/** The floating Ink pill. Labels stay visible: icons alone are hard to guess. */
function TabBar({ items, state, navigateToTab }: BottomTabBarProps & { items: TabItem[] }) {
  const { bottom } = useSafeAreaInsets()
  return (
    <View pointerEvents="box-none" style={[s.wrap, { bottom: Math.max(bottom, 12) }]}>
      <View accessibilityRole="tablist" style={[s.bar, floating]}>
        {items.map(({ name, label, icon: Icon, badge, open }) => {
          if (open) {
            return (
              <Pressable key={name} accessibilityRole="button" accessibilityLabel={label} onPress={() => router.push(open)} style={({ pressed }) => [s.tab, s.action, pressed && { opacity: 0.8 }]}>
                <Icon size={21} color={color.ink} strokeWidth={2.4} />
                <Text v="tiny" allowFontScaling={false} numberOfLines={1} c={color.ink} style={s.label}>{label}</Text>
              </Pressable>
            )
          }
          const index = state.routes.findIndex((r) => r.name === name)
          const route = state.routes[index]
          const on = state.index === index
          return (
            <Pressable
              key={name}
              accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={badge ? `${label}, new` : label}
              onPress={() => { if (route && !on) navigateToTab(route.key) }}
              style={({ pressed }) => [s.tab, on && s.on, pressed && { opacity: 0.75 }]}
            >
              <Icon size={21} color={on ? color.ink : color.white} strokeWidth={2.2} />
              <Text v="tiny" allowFontScaling={false} numberOfLines={1} c={on ? color.ink : color.onInkSoft} style={s.label}>{label}</Text>
              {badge && <View style={s.badge} />}
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, alignItems: 'center' },
  bar: { width: '100%', maxWidth: 460, height: TAB_BAR_HEIGHT, flexDirection: 'row', padding: 6, backgroundColor: color.ink, borderRadius: radius.pill },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 1, borderRadius: radius.pill },
  on: { backgroundColor: color.white },
  action: { backgroundColor: color.lemon },
  label: { fontSize: 11, lineHeight: 14 },
  badge: { position: 'absolute', top: 7, right: '28%', width: 9, height: 9, borderRadius: 5, backgroundColor: color.lemon },
})
