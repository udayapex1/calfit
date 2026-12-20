import { View } from 'react-native'

import { ListScreen } from '@/components/Screen'
import { useFeedScreen } from '@/features/social/useFeedScreen'

export default function Activity() {
  const { chips, props } = useFeedScreen('/explore')
  return <ListScreen back title="Activity" top={<View style={{ gap: 12 }}>{chips}</View>} {...props} />
}
