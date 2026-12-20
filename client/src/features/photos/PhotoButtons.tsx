import { Camera, ImageIcon, Trash2 } from 'lucide-react-native'
import { useState } from 'react'
import { Platform, View } from 'react-native'

import { Button } from '@/components/ui'
import { toastError } from '@/state/toast'

import { pickPhoto, type PhotoSource, type PickedPhoto } from './photo'

/** Take a photo, choose one, or take the current one away. */
export function PhotoButtons({ onPicked, onRemove, square, busy }: { onPicked: (p: PickedPhoto) => void; onRemove?: () => void; square?: boolean; busy?: boolean }) {
  const [picking, setPicking] = useState<PhotoSource | null>(null)
  const pick = async (from: PhotoSource) => {
    setPicking(from)
    try {
      const photo = await pickPhoto(from, square)
      if (photo && 'problem' in photo) toastError(photo.problem)
      else if (photo) onPicked(photo)
    } catch { toastError('This photo cannot be opened. Choose another one.') } finally { setPicking(null) }
  }
  const off = busy || !!picking
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
      {Platform.OS !== 'web' && <Button small variant="soft" icon={Camera} label="Take photo" busy={picking === 'camera'} disabled={off} onPress={() => void pick('camera')} />}
      <Button small variant="soft" icon={ImageIcon} label="Choose photo" busy={busy || picking === 'library'} disabled={off} onPress={() => void pick('library')} />
      {onRemove && <Button small variant="soft" icon={Trash2} label="Remove" disabled={off} onPress={onRemove} />}
    </View>
  )
}
