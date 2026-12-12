import { ApiError } from './client'

/** What kind of problem an error is, so every screen reacts the same way. */
export type ErrorKind =
  | 'network'
  | 'validation'
  | 'unauthorized'
  | 'forbidden'
  | 'notFound'
  | 'staleVersion'
  | 'conflict'
  | 'rateLimited'
  | 'server'
  | 'unknown'

export interface ErrorInfo {
  kind: ErrorKind
  /** Short heading for an ErrorBanner. */
  title: string
  /** Text to show the user. */
  message: string
  /** Field name -> message, for 400 validation errors. */
  fieldErrors: Record<string, string>
}

/**
 * The backend's optimistic-locking 409 messages all contain one of these (D-43). Comments can only
 * be changed by their author, so theirs says "changed since you opened it" instead (D-48).
 */
const STALE_VERSION_TEXTS = ['changed by someone else', 'changed since you opened it']

export function isStaleVersionError(error: unknown): boolean {
  if (!(error instanceof ApiError) || error.status !== 409) return false
  const message = error.body?.message ?? ''
  return STALE_VERSION_TEXTS.some((text) => message.includes(text))
}

export function fieldErrorsOf(error: unknown): Record<string, string> {
  return error instanceof ApiError ? (error.body?.fieldErrors ?? {}) : {}
}

/**
 * Turns any error into what the user sees. Backend messages are already written for users
 * ("Email is already registered"), so they are shown as they are, except for 500s and 401s.
 */
export function describeError(error: unknown): ErrorInfo {
  if (!(error instanceof ApiError)) {
    return { kind: 'unknown', title: 'Something went wrong', message: 'Please try again.', fieldErrors: {} }
  }
  const serverMessage = error.body?.message
  const fieldErrors = error.body?.fieldErrors ?? {}

  switch (true) {
    case error.status === 0:
      return {
        kind: 'network',
        title: 'Could not reach the server',
        message: 'Check your connection and try again.',
        fieldErrors,
      }
    case error.status === 400:
      return {
        kind: 'validation',
        title: 'Please check the form',
        message: Object.keys(fieldErrors).length > 0 ? 'Some fields need attention.' : (serverMessage ?? 'The request was not valid.'),
        fieldErrors,
      }
    case error.status === 401:
      // Login answers 401 "Invalid email or password"; any other 401 means the session ended.
      return serverMessage === 'Invalid email or password'
        ? { kind: 'unauthorized', title: 'Sign-in failed', message: serverMessage, fieldErrors }
        : { kind: 'unauthorized', title: 'Signed out', message: 'Your session has ended. Please sign in again.', fieldErrors }
    case error.status === 403:
      return { kind: 'forbidden', title: 'Not allowed', message: serverMessage ?? 'You can’t do this.', fieldErrors }
    case error.status === 404:
      return {
        kind: 'notFound',
        title: 'Not found',
        message: serverMessage ?? 'It may have been deleted, or you are not a member of its project.',
        fieldErrors,
      }
    case isStaleVersionError(error):
      return {
        kind: 'staleVersion',
        title: serverMessage?.includes('since you opened it') ? 'Changed since you opened it' : 'Changed by someone else',
        message: serverMessage ?? '',
        fieldErrors,
      }
    case error.status === 409:
      return { kind: 'conflict', title: 'Can’t do that', message: serverMessage ?? 'This conflicts with the current state.', fieldErrors }
    case error.status === 429: {
      const wait = error.retryAfterSeconds
      return {
        kind: 'rateLimited',
        title: 'Too many requests',
        message: wait ? `Please wait ${wait} seconds and try again.` : 'Please wait a moment and try again.',
        fieldErrors,
      }
    }
    case error.status >= 500:
      return { kind: 'server', title: 'Server error', message: 'Something went wrong on our side. Please try again.', fieldErrors }
    default:
      return { kind: 'unknown', title: 'Something went wrong', message: serverMessage ?? 'Please try again.', fieldErrors }
  }
}
