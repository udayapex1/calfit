/**
 * Which answers are kept on the phone, so that the app opens with what it showed last instead of waiting for the
 * server. Only a person's own start screens: no member lists, no phone numbers of other people, no check-in codes.
 */
export type Keep = 'always' | 'today' | null

export function keepOf(key: readonly unknown[]): Keep {
  const [a, , c, d] = key
  if (key.length === 1 && a === 'me') return 'always'
  // Yesterday's "Checked in" must never show today.
  if (key.length === 1 && (a === 'me-streak' || a === 'me-fitness')) return 'today'
  if (a === 'me-check-ins') return 'today'
  // The list has a filter object as its second part; a single plan has an id and is left out.
  if (a === 'me-plans' && typeof key[1] === 'object') return 'always'
  if (a === 'gym' && c === 'details') return 'always'
  if (a === 'gym' && (c === 'holidays' || (c === 'dashboard' && d === 'today'))) return 'today'
  return null
}

/** Long lists start again from their first page, so opening the app does not load every page again. */
export function firstPage(data: unknown): unknown {
  const d = data as { pages?: unknown[]; pageParams?: unknown[] } | null | undefined
  return Array.isArray(d?.pages) && Array.isArray(d.pageParams) ? { ...d, pages: d.pages.slice(0, 1), pageParams: d.pageParams.slice(0, 1) } : data
}
