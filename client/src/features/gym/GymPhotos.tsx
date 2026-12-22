import { Image } from 'expo-image'
import { ImagePlus, X } from 'lucide-react-native'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'

import { MAX_GYM_PHOTOS, useAddGymPhoto, useRemoveGymPhoto } from '@/api/gyms'
import type { GymPhoto } from '@/api/types'
import { Text } from '@/components/Text'
import { Card, Tag } from '@/components/ui'
import { PhotoButtons } from '@/features/photos/PhotoButtons'
import type { PickedPhoto } from '@/features/photos/photo'
import { color } from '@/theme'

/** The gym's photos, side by side. For members, and for people about to join. */
export function GymGallery({ photos, height = 190 }: { photos: GymPhoto[]; height?: number }) {
  if (!photos.length) return null
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }} style={{ flexGrow: 0 }}>
      {photos.map((p, i) => (
        <Image key={p.photoId} source={p.url} contentFit="cover" transition={150} accessibilityLabel={`Gym photo ${i + 1} of ${photos.length}`}
          style={{ height, width: photos.length === 1 ? height * 1.6 : height * 1.3, borderRadius: 24, backgroundColor: color.inkWash }} />
      ))}
    </ScrollView>
  )
}

/** Thumbnails with a remove button, and a tile to add. `local` photos are not uploaded yet (while making the gym). */
export function PhotoGrid({ photos, onRemove, busyId, adding }: { photos: { key: string; uri: string }[]; onRemove: (key: string) => void; busyId?: string; adding?: boolean }) {
  return (
    <View style={st.grid}>
      {photos.map((p, i) => (
        <View key={p.key} style={st.thumb}>
          <Image source={p.uri} contentFit="cover" style={StyleSheet.absoluteFill} accessibilityLabel={`Photo ${i + 1}`} />
          {i === 0 && <View style={st.cover}><Tag tone="white" label="Cover" /></View>}
          <Pressable accessibilityRole="button" accessibilityLabel={`Remove photo ${i + 1}`} hitSlop={8} disabled={busyId === p.key} onPress={() => onRemove(p.key)} style={[st.remove, busyId === p.key && { opacity: 0.4 }]}>
            <X size={16} color={color.white} strokeWidth={3} />
          </Pressable>
        </View>
      ))}
      {adding && <View style={[st.thumb, st.empty]}><Text v="tiny" c={color.mute}>Uploading…</Text></View>}
      {!photos.length && !adding && <View style={[st.thumb, st.empty]}><ImagePlus size={26} color={color.mute} /></View>}
    </View>
  )
}

/** For owners: add and remove the gym's photos right away. */
export function GymPhotoEditor({ gymId, photos }: { gymId: string; photos: GymPhoto[] }) {
  const add = useAddGymPhoto(gymId)
  const remove = useRemoveGymPhoto(gymId)
  const full = photos.length >= MAX_GYM_PHOTOS
  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text v="heading" style={{ flex: 1 }}>Gym photos</Text>
        <Text v="small" c={color.mute}>{photos.length} of {MAX_GYM_PHOTOS}</Text>
      </View>
      <Text v="small" c={color.mute}>Members see them, and so do people before they join. The first one is the cover.</Text>
      <PhotoGrid photos={photos.map((p) => ({ key: p.photoId, uri: p.url }))} adding={add.isPending} busyId={remove.isPending ? remove.variables : undefined} onRemove={(id) => remove.mutate(id)} />
      {!full && <PhotoButtons busy={add.isPending} onPicked={(p: PickedPhoto) => add.mutate(p)} />}
    </Card>
  )
}

const st = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  thumb: { width: '31.5%', aspectRatio: 1, borderRadius: 18, overflow: 'hidden', backgroundColor: color.inkWash },
  empty: { alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderStyle: 'dashed', borderColor: color.line, backgroundColor: 'transparent' },
  cover: { position: 'absolute', left: 6, bottom: 6 },
  remove: { position: 'absolute', right: 6, top: 6, width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(18,18,26,0.7)', alignItems: 'center', justifyContent: 'center' },
})
