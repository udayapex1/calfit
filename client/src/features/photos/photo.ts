import { File } from 'expo-file-system'
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import * as ImagePicker from 'expo-image-picker'
import { Platform } from 'react-native'

import { request } from '@/api/client'
import { ApiError, NetworkError } from '@/api/errors'
import type { BodyOf } from '@/api/query'
import type { UploadPermit } from '@/api/types'
import { fitWithin } from '@/lib/social'

export interface PickedPhoto { uri: string; width: number; height: number }
export type PhotoSource = 'camera' | 'library'
type Purpose = BodyOf<'/api/v1/users/me/uploads', 'post'>['purpose']
export type UploadedPhoto = BodyOf<'/api/v1/users/me/photo', 'put'>

const MAX_SIDE = 1600
const UPLOAD_MS = 90_000
const VIDEO_UPLOAD_MS = 240_000

/** null when the person changed their mind. */
export async function pickPhoto(from: PhotoSource, square = false): Promise<PickedPhoto | { problem: string } | null> {
  if (from === 'camera') {
    const { granted } = await ImagePicker.requestCameraPermissionsAsync()
    if (!granted) return { problem: 'CALFIT may not use the camera. Allow it in the settings of your phone.' }
  }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, exif: false, ...(square ? { allowsEditing: true, aspect: [1, 1] } : {}) }
  const picked = await (from === 'camera' ? ImagePicker.launchCameraAsync(options) : ImagePicker.launchImageLibraryAsync(options))
  const photo = picked.canceled ? undefined : picked.assets[0]
  return photo ? shrink(photo) : null
}

/** Drawn again as a smaller JPEG. The place, time and phone that a camera writes into a photo do not come along. */
export async function shrink({ uri, width, height }: PickedPhoto): Promise<PickedPhoto> {
  const context = ImageManipulator.manipulate(uri)
  const size = fitWithin({ width, height }, MAX_SIDE)
  if (size) context.resize(size)
  const image = await context.renderAsync()
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 })
  return { uri: saved.uri, width: saved.width, height: saved.height }
}

/** A video goes the same way as a photo. A 15-second clip can take a while on a slow connection. */
export const uploadVideo = (uri: string, purpose: Purpose, size: { width: number; height: number }) =>
  uploadPhoto({ uri, ...size }, purpose, true)

/** Straight to the photo store, with a permission from our server. The answer proves to our server that it arrived. */
export async function uploadPhoto(photo: PickedPhoto, purpose: Purpose, video = false): Promise<UploadedPhoto> {
  const { uploadUrl, fields } = await request<UploadPermit>('/users/me/uploads', { method: 'POST', body: { purpose } })
  const form = new FormData()
  for (const [name, value] of Object.entries(fields)) form.append(name, value)
  const name = video ? 'clip.mp4' : 'photo.jpg'
  if (Platform.OS === 'web') form.append('file', await (await fetch(photo.uri)).blob(), name)
  else {
    const file = new File(photo.uri)
    // Expo's fetch reads parts through `bytes()`.
    form.append('file', { name, type: video ? 'video/mp4' : 'image/jpeg', bytes: () => file.bytes() } as unknown as Blob)
  }
  const stop = new AbortController()
  const timer = setTimeout(() => stop.abort(), video ? VIDEO_UPLOAD_MS : UPLOAD_MS)
  try {
    const res = await fetch(uploadUrl, { method: 'POST', body: form, signal: stop.signal })
    if (!res.ok) throw new ApiError({ statusCode: 400, code: 'PHOTO_UPLOAD_FAILED', message: video ? 'The video could not be uploaded. Try again, or record a shorter one.' : 'The photo could not be uploaded. Try again, or choose another one.' })
    const a = (await res.json()) as { public_id: string; version: number; signature: string; width?: number; height?: number }
    return { publicId: a.public_id, version: a.version, signature: a.signature, width: a.width || photo.width || 720, height: a.height || photo.height || 1280 }
  } catch (e) {
    throw e instanceof ApiError ? e : new NetworkError(stop.signal.aborted)
  } finally {
    clearTimeout(timer)
  }
}
