import { Image } from 'expo-image'
import { useLocalSearchParams } from 'expo-router'
import { X } from 'lucide-react-native'
import { useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { useMe } from '@/api/auth'
import { hasCode } from '@/api/errors'
import { useGym } from '@/api/gyms'
import { useCreateGymPost, useCreatePost } from '@/api/social'
import { Field } from '@/components/Form'
import { goBack, Screen } from '@/components/Screen'
import { Text } from '@/components/Text'
import { Button, Card, IconButton } from '@/components/ui'
import { uploadPhoto, type PickedPhoto, type UploadedPhoto } from '@/features/photos/photo'
import { PhotoButtons } from '@/features/photos/PhotoButtons'
import { frameRatio } from '@/lib/social'
import { newId } from '@/lib/workout'
import { useGymId } from '@/state/current'
import { toast } from '@/state/toast'
import { color, radius } from '@/theme'

const MAX = 500

/** `?as=gym`: the owner posts as their gym, to every member's Home feed. */
export default function NewPost() {
  const asGym = useLocalSearchParams<{ as?: string }>().as === 'gym'
  const gymId = useGymId()
  const gym = useGym(asGym ? gymId : '').data
  const { data: me } = useMe()
  const [caption, setCaption] = useState('')
  const [photo, setPhoto] = useState<PickedPhoto | null>(null)
  // The same id on every try, so a post is never made twice, and a photo that arrived is not sent again.
  const [id] = useState(newId)
  const sent = useRef<{ uri: string; photo: UploadedPhoto } | null>(null)
  const done = () => { toast(asGym ? 'Posted to every member\'s feed' : 'Posted'); goBack() }
  const failed = (e: unknown) => { if (hasCode(e, 'PHOTO_NOT_USABLE')) sent.current = null }
  const mine = useCreatePost(done, failed)
  const asTheGym = useCreateGymPost(gymId, done, failed)
  const create = asGym ? asTheGym : mine
  const text = caption.trim()
  const body = async () => {
    if (photo && sent.current?.uri !== photo.uri) sent.current = { uri: photo.uri, photo: await uploadPhoto(photo, 'POST') }
    return { id, ...(text ? { caption: text } : {}), ...(photo && sent.current ? { photo: sent.current.photo } : {}) }
  }
  return (
    <Screen back title={asGym ? `Post as ${gym?.name ?? 'your gym'}` : 'New post'} footer={<Button label="Post" busy={create.isPending} disabled={!text && !photo} onPress={() => create.mutate(body)} />}>
      {photo && (
        <View>
          <Image source={photo.uri} accessibilityLabel="Your photo" contentFit="cover" style={[s.photo, { aspectRatio: frameRatio(photo) }]} />
          <View style={s.remove}><IconButton icon={X} label="Remove the photo" disabled={create.isPending} onPress={() => setPhoto(null)} /></View>
        </View>
      )}
      <PhotoButtons busy={create.isPending} onPicked={setPhoto} />
      <Field label="What do you want to share?" value={caption} onChangeText={setCaption} multiline maxLength={MAX} editable={!create.isPending} placeholder={asGym ? 'New squat racks are in!' : 'How was training today?'} hint={caption.length > MAX - 100 ? `${caption.length} of ${MAX}` : undefined} />
      <Card tone="sky" style={{ padding: 16 }}>
        <Text v="small">{asGym ? 'Every member sees this in their Home feed, from your gym, and can hype and comment. It sends no notification, so use a notice for news that cannot wait. Up to 5 posts a day.' : me?.privacy === 'PRIVATE' ? 'Your profile is private, so only people who follow you see this.' : 'Your profile is public, so people who follow you, your gym and anyone who opens your profile can see this.'} Ask before you post a photo of someone else.</Text>
      </Card>
    </Screen>
  )
}

const s = StyleSheet.create({
  photo: { width: '100%', borderRadius: radius.card, backgroundColor: color.line },
  remove: { position: 'absolute', top: 12, right: 12 },
})
