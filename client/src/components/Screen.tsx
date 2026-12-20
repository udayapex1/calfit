import { router } from 'expo-router'
import { ArrowLeft } from 'lucide-react-native'
import { createContext, use, type ReactElement, type ReactNode } from 'react'
import { FlatList, KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, View, type FlatListProps, type ListRenderItem, type RefreshControlProps } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import type { Paged } from '@/api/query'
import { color, MAX_WIDTH, space, TAB_BAR_HEIGHT } from '@/theme'

import { BounceList } from './BounceList'
import { Empty, ErrorState, Loading, type EmptyProps } from './States'
import { Text } from './Text'
import { IconButton } from './ui'

/** True inside the tab navigators, where the floating bar covers the end of the content. */
export const InTabs = createContext(false)
const useBottomSpace = () => {
  const { bottom } = useSafeAreaInsets()
  return use(InTabs) ? Math.max(bottom, 12) + TAB_BAR_HEIGHT + 24 : bottom + 28
}

/** Back, or the first screen when the app was opened on this one by a link. */
export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'))

interface HeaderProps { title?: string; sub?: string; back?: boolean; right?: ReactNode }
export function Header({ title, sub, back, right }: HeaderProps) {
  return (
    <View style={{ gap: space.m }}>
      {back && (
        <View style={s.bar}>
          <IconButton icon={ArrowLeft} label="Back" onPress={goBack} />
          <View style={{ flex: 1 }} />
          {right}
        </View>
      )}
      {!!title && (
        <View style={s.bar}>
          <View style={{ flex: 1 }}><Text v="title">{title}</Text>{!!sub && <Text c={color.mute} style={{ marginTop: 2 }}>{sub}</Text>}</View>
          {!back && right}
        </View>
      )}
    </View>
  )
}

interface ScreenProps extends HeaderProps { children: ReactNode; /** Stays above the keyboard. */ footer?: ReactNode; refreshing?: boolean; onRefresh?: () => void; background?: string }
export function Screen({ children, footer, refreshing = false, onRefresh, background = color.app, ...header }: ScreenProps) {
  const { top, bottom } = useSafeAreaInsets()
  const end = useBottomSpace()
  return (
    <KeyboardAvoidingView behavior="padding" style={[s.fill, { backgroundColor: background }]}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[s.content, { paddingTop: top + space.m, paddingBottom: footer ? space.xl : end }]}
        refreshControl={onRefresh && <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={color.ink} colors={[color.ink]} progressViewOffset={top} />}
      >
        {(header.title || header.back || header.right) && <Header {...header} />}
        {children}
      </ScrollView>
      {footer && <View style={[s.footer, { backgroundColor: background, paddingBottom: bottom + space.m }]}><View style={s.footerInner}>{footer}</View></View>}
    </KeyboardAvoidingView>
  )
}

interface ListProps<T> extends HeaderProps {
  list: Paged<T>
  keyOf: (item: T) => string
  row: (item: T, index: number) => ReactElement
  empty: EmptyProps
  /** Between the title and the rows. Stays while the rows load. */
  top?: ReactNode
  footer?: ReactNode
  gap?: number
  /** On trial, Android only: the end of the list bounces as on iOS. */
  bounce?: boolean
}
/** A screen with one cursor-paged list: loading, empty, error, pull to refresh and the next page. */
export function ListScreen<T>({ list, keyOf, row, empty, top: topContent, footer, gap = space.s, bounce, ...header }: ListProps<T>) {
  const { top, bottom } = useSafeAreaInsets()
  const end = useBottomSpace()
  const render: ListRenderItem<T> = ({ item, index }) => row(item, index)
  const refresh: RefreshControlProps = { refreshing: list.isRefetching && !list.isFetchingNextPage, onRefresh: () => void list.refetch(), tintColor: color.ink, colors: [color.ink], progressViewOffset: top }
  const props: FlatListProps<T> = {
    data: list.items,
    keyExtractor: keyOf,
    renderItem: render,
    keyboardShouldPersistTaps: 'handled',
    contentContainerStyle: [s.content, { gap, paddingTop: top + space.m, paddingBottom: footer ? space.xl : end }],
    ListHeaderComponent: <View style={{ gap: space.l, paddingBottom: space.s }}><Header {...header} />{topContent}</View>,
    ListEmptyComponent: list.isPending ? <Loading /> : list.error ? <ErrorState error={list.error} onRetry={list.refetch} /> : <Empty {...empty} />,
    ListFooterComponent: list.isFetchingNextPage ? <Loading rows={1} /> : list.error && list.items.length ? <ErrorState error={list.error} onRetry={() => (list.hasNextPage ? list.fetchNextPage() : list.refetch())} /> : undefined,
    onEndReachedThreshold: 0.4,
    onEndReached: () => { if (list.hasNextPage && !list.isFetchingNextPage && !list.error) void list.fetchNextPage() },
  }
  return (
    <KeyboardAvoidingView behavior="padding" style={[s.fill, { backgroundColor: color.app }]}>
      {bounce && Platform.OS === 'android' ? <BounceList {...props} refresh={refresh} /> : <FlatList {...props} refreshControl={<RefreshControl {...refresh} />} />}
      {footer && <View style={[s.footer, { paddingBottom: bottom + space.m }]}><View style={s.footerInner}>{footer}</View></View>}
    </KeyboardAvoidingView>
  )
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  content: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingHorizontal: space.l, gap: space.xl, flexGrow: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  footer: { backgroundColor: color.app, borderTopWidth: 1, borderTopColor: color.line, paddingTop: space.m, paddingHorizontal: space.l },
  footerInner: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', gap: space.s },
})
