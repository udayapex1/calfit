import * as DocumentPicker from 'expo-document-picker'
import { File, Paths } from 'expo-file-system'
import * as Sharing from 'expo-sharing'
import { Platform } from 'react-native'

const MAX_BYTES = 1_048_576
export interface CsvFile { name: string; size: number | null; toForm: () => FormData }

/** Lets the person pick a file. Returns a problem text for files the server would refuse anyway. */
export async function pickCsv(): Promise<CsvFile | { problem: string } | null> {
  // Phones label CSV files in many ways, so the picker shows everything and the name decides.
  const picked = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true })
  const asset = picked.canceled ? undefined : picked.assets[0]
  if (!asset) return null
  if (/\.xlsx?$/i.test(asset.name)) return { problem: 'This is an Excel file. In Excel or Google Sheets, save it as "CSV UTF-8" and choose that file.' }
  if (!/\.csv$/i.test(asset.name)) return { problem: 'Choose a file that ends with .csv.' }
  if ((asset.size ?? 0) > MAX_BYTES) return { problem: 'The file is larger than 1 MB. Split it into smaller files.' }
  return {
    name: asset.name,
    size: asset.size ?? null,
    toForm: () => {
      const form = new FormData()
      if (Platform.OS === 'web') form.append('file', new Blob([asset.file as Blob], { type: 'text/csv' }), asset.name)
      else {
        const file = new File(asset.uri)
        // Expo's fetch reads parts through `bytes()`. The type is fixed, because Android reports types the server refuses.
        form.append('file', { name: asset.name, type: 'text/csv', bytes: () => file.bytes() } as unknown as Blob)
      }
      return form
    },
  }
}

/** Opens the share sheet with the empty template, so it can be sent to the computer that has the member list. */
export async function shareTemplate(csv: string) {
  const file = new File(Paths.cache, 'calfit-members.csv')
  if (file.exists) file.delete()
  file.create()
  // Reading the answer as text drops the byte order mark that Excel needs.
  file.write(`﻿${csv.replace(/^﻿/, '')}`)
  await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text', dialogTitle: 'Member list template' })
}
