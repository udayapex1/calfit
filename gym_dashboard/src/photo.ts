import type { UploadPermit } from '@shared/types.ts'
import { ApiError, NetworkError, request } from './api'

const MAX_SIDE = 1600
const UPLOAD_MS = 90_000

export interface UploadedPhoto { publicId: string; version: number; signature: string; width: number; height: number }

/** Drawn again as a smaller JPEG, so the place and camera details inside a photo do not go along. */
async function shrink(file: File): Promise<Blob> {
  const image = await createImageBitmap(file).catch(() => {
    throw new ApiError({ statusCode: 400, code: 'PHOTO_UNREADABLE', message: 'This file is not a photo we can read. Choose a JPEG or PNG.' })
  })
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(image.width * scale)
  canvas.height = Math.round(image.height * scale)
  canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not prepare the photo'))), 'image/jpeg', 0.8))
}

/** Straight to the photo store with a permission from our server. Its answer proves to our server that the photo arrived. */
export async function uploadPhoto(file: File, purpose: 'GYM' | 'AVATAR' | 'POST'): Promise<UploadedPhoto> {
  const blob = await shrink(file)
  const { uploadUrl, fields } = await request<UploadPermit>('/users/me/uploads', { method: 'POST', body: { purpose } })
  const form = new FormData()
  for (const [name, value] of Object.entries(fields)) form.append(name, value)
  form.append('file', blob, 'photo.jpg')
  const stop = new AbortController()
  const timer = setTimeout(() => stop.abort(), UPLOAD_MS)
  try {
    const res = await fetch(uploadUrl, { method: 'POST', body: form, signal: stop.signal })
    if (!res.ok) throw new ApiError({ statusCode: 400, code: 'PHOTO_UPLOAD_FAILED', message: 'The photo could not be uploaded. Try again, or choose another one.' })
    const a = (await res.json()) as { public_id: string; version: number; signature: string; width: number; height: number }
    return { publicId: a.public_id, version: a.version, signature: a.signature, width: a.width, height: a.height }
  } catch (e) {
    throw e instanceof ApiError ? e : new NetworkError(stop.signal.aborted)
  } finally {
    clearTimeout(timer)
  }
}
