import { Image } from 'expo-image'
import { X } from 'lucide-react-native'
import { useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { useMe } from '@/api/auth'
import { hasCode } from '@/api/errors'
import { useCreatePost } from '@/api/social'
import { Field } from '@/components/Form'
import { goBack, Screen } from '@/components/Screen'
import { Text } from '@/components/Text'
import { Button, Card, IconButton } from '@/components/ui'
import { uploadPhoto, type PickedPhoto, type UploadedPhoto } from '@/features/photos/photo'
import { PhotoButtons } from '@/features/photos/PhotoButtons'
import { frameRatio } from '@/lib/social'
import { newId } from '@/lib/workout'
import { toast } from '@/state/toast'
import { color, radius } from '@/theme'

const MAX = 500

export default function NewPost() {
  const { data: me } = useMe()
  const [caption, setCaption] = useState('')
  const [photo, setPhoto] = useState<PickedPhoto | null>(null)
  // The same id on every try, so a post is never made twice, and a photo that arrived is not sent again.
  const [id] = useState(newId)
  const sent = useRef<{ uri: string; photo: UploadedPhoto } | null>(null)
  const create = useCreatePost(() => { toast('Posted'); goBack() }, (e) => { if (hasCode(e, 'PHOTO_NOT_USABLE')) sent.current = null })
  const text = caption.trim()
  const body = async () => {
    if (photo && sent.current?.uri !== photo.uri) sent.current = { uri: photo.uri, photo: await uploadPhoto(photo, 'POST') }
    return { id, ...(text ? { caption: text } : {}), ...(photo && sent.current ? { photo: sent.current.photo } : {}) }
  }
  return (
    <Screen back title="New post" footer={<Button label="Post" busy={create.isPending} disabled={!text && !photo} onPress={() => create.mutate(body)} />}>
      {photo && (
        <View>
          <Image source={photo.uri} accessibilityLabel="Your photo" contentFit="cover" style={[s.photo, { aspectRatio: frameRatio(photo) }]} />
          <View style={s.remove}><IconButton icon={X} label="Remove the photo" disabled={create.isPending} onPress={() => setPhoto(null)} /></View>
        </View>
      )}
      <PhotoButtons busy={create.isPending} onPicked={setPhoto} />
      <Field label="What do you want to share?" value={caption} onChangeText={setCaption} multiline maxLength={MAX} editable={!create.isPending} placeholder="How was training today?" hint={caption.length > MAX - 100 ? `${caption.length} of ${MAX}` : undefined} />
      <Card tone="sky" style={{ padding: 16 }}>
        <Text v="small">{me?.privacy === 'PRIVATE' ? 'Your profile is private, so only people who follow you see this.' : 'Your profile is public, so people who follow you, your gym and anyone who opens your profile can see this.'} Ask before you post a photo of someone else.</Text>
      </Card>
    </Screen>
  )
}

const s = StyleSheet.create({
  photo: { width: '100%', borderRadius: radius.card, backgroundColor: color.line },
  remove: { position: 'absolute', top: 12, right: 12 },
})
