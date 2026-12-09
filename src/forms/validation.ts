import { ApiError } from '../api/client'

/** Field name -> message. Empty when the form is valid. */
export type FieldErrors<F extends string = string> = Partial<Record<F, string>>

/** Returns a message when the value is invalid, otherwise null. */
export type Rule = (value: string) => string | null

/**
 * Client-side checks that mirror the backend's validation rules (API outline "Validation rules"),
 * so most mistakes are caught before a request. The backend still validates everything.
 */
export const rules = {
  required: (): Rule => (value) => (value.trim() ? null : 'This field is required'),
  maxLength: (max: number): Rule => (value) => (value.length <= max ? null : `Use at most ${max} characters`),
  minLength: (min: number): Rule => (value) => (value.length >= min ? null : `Use at least ${min} characters`),
  email: (): Rule => (value) => (!value.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? null : 'Enter a valid email address'),
}

/** Runs each field's rules in order and keeps the first message per field. */
export function validate<F extends string>(values: Record<F, string>, schema: Partial<Record<F, Rule[]>>): FieldErrors<F> {
  const errors: FieldErrors<F> = {}
  for (const field of Object.keys(schema) as F[]) {
    for (const rule of schema[field] ?? []) {
      const message = rule(values[field] ?? '')
      if (message) {
        errors[field] = message
        break
      }
    }
  }
  return errors
}

export const hasErrors = (errors: FieldErrors) => Object.values(errors).some(Boolean)

/** Turns Bean Validation's default messages into plain words for the form. */
export function friendlyFieldMessage(message: string): string {
  if (message === 'must not be blank' || message === 'must not be null') return 'This field is required'
  if (message === 'must be a well-formed email address') return 'Enter a valid email address'
  const size = /^size must be between (\d+) and (\d+)$/.exec(message)
  if (size) {
    const [, min, max] = size
    return min === '0' ? `Use at most ${max} characters` : `Use ${min} to ${max} characters`
  }
  return message.charAt(0).toUpperCase() + message.slice(1)
}

/** The 400 field errors of an API error, in plain words. */
export function serverFieldErrors(error: unknown): FieldErrors {
  const fieldErrors = error instanceof ApiError ? (error.body?.fieldErrors ?? {}) : {}
  return Object.fromEntries(Object.entries(fieldErrors).map(([field, message]) => [field, friendlyFieldMessage(message)]))
}

/** Moves focus to the first field (in form order) that has an error, so keyboard users land on it. */
export function focusFirstError(form: HTMLFormElement | null, errors: FieldErrors): void {
  if (!form) return
  const first = Array.from(form.elements).find(
    (element): element is HTMLInputElement => element instanceof HTMLElement && 'name' in element && Boolean(errors[(element as HTMLInputElement).name]),
  )
  first?.focus()
}
