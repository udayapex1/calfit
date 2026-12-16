export interface ErrorBody {
  statusCode: number
  code: string
  message: string
  details?: { field?: string; message: string }[]
  requestId?: string
}

/** An error answered by the backend. `code` is stable; `message` is written for people. */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details: { field?: string; message: string }[]
  readonly requestId?: string
  constructor(body: ErrorBody) {
    super(body.message)
    this.name = 'ApiError'
    this.status = body.statusCode
    this.code = body.code
    this.details = body.details ?? []
    this.requestId = body.requestId
  }
}

/** The request got no usable answer. For a change, it may or may not have been saved. */
export class NetworkError extends Error {
  readonly timedOut: boolean
  constructor(timedOut = false) {
    super(timedOut ? 'The server took too long to answer.' : 'Could not reach the server.')
    this.name = 'NetworkError'
    this.timedOut = timedOut
  }
}

export const hasCode = (error: unknown, ...codes: string[]): error is ApiError => error instanceof ApiError && codes.includes(error.code)

/** Replaces server texts that are unclear inside the app. Everything else already reads well. */
const TEXT: Record<string, string> = {
  AGE_TOO_YOUNG: 'You must be at least 10 years old to use CALFIT.',
  GYM_READ_ONLY: 'This gym is read-only because its subscription is not active. Check-ins still work.',
  GYM_SUSPENDED: 'This gym is suspended, so check-ins and changes are off. The owner can contact support.',
  GYM_NOT_FOUND: 'We could not find this gym, or you no longer have access to it.',
  PROFILE_ALREADY_COMPLETED: 'Your profile is already set up.',
  CHECKIN_RETRY: 'Another change to this streak is in progress. Try again in a moment.',
  PHONE_ALREADY_IN_USE: 'This number belongs to another CALFIT account. Use another number, or sign in with the Google account that has it.',
}

export function errorText(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === 'VALIDATION_FAILED') return error.details[0]?.message ?? 'Check the details and try again.'
    if (error.status >= 500) return `Something went wrong on our side. Try again.${error.requestId ? ` (Ref ${error.requestId.slice(0, 8)})` : ''}`
    return TEXT[error.code] ?? error.message
  }
  if (error instanceof NetworkError) return error.timedOut ? `${error.message} Check your connection and try again.` : 'No connection to the server. Check your internet and try again.'
  return 'Something went wrong. Try again.'
}

/** Field problems of a VALIDATION_FAILED answer, by field path. */
export function fieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError)) return {}
  return Object.fromEntries(error.details.filter((d) => d.field).map((d) => [d.field as string, d.message]))
}
