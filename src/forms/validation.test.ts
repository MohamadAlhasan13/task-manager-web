import { describe, expect, it } from 'vitest'
import { ApiError } from '../api/client'
import { friendlyFieldMessage, hasErrors, rules, serverFieldErrors, validate } from './validation'

describe('validate', () => {
  const schema = {
    name: [rules.required(), rules.maxLength(5)],
    email: [rules.required(), rules.email()],
    password: [rules.minLength(8)],
  }

  it('keeps the first failing rule per field', () => {
    expect(validate({ name: '   ', email: 'x@y', password: 'short' }, schema)).toEqual({
      name: 'This field is required',
      email: 'Enter a valid email address',
      password: 'Use at least 8 characters',
    })
    expect(validate({ name: 'toolong', email: '', password: '' }, schema)).toMatchObject({
      name: 'Use at most 5 characters',
      email: 'This field is required',
    })
  })

  it('returns no errors for valid values', () => {
    const errors = validate({ name: 'Ann', email: ' ann@example.com ', password: 'long-enough' }, schema)

    expect(errors).toEqual({})
    expect(hasErrors(errors)).toBe(false)
    expect(hasErrors({ name: undefined })).toBe(false)
  })
})

describe('server field errors', () => {
  it.each([
    ['must not be blank', 'This field is required'],
    ['must not be null', 'This field is required'],
    ['must be a well-formed email address', 'Enter a valid email address'],
    ['size must be between 0 and 100', 'Use at most 100 characters'],
    ['size must be between 8 and 72', 'Use 8 to 72 characters'],
    ['something else', 'Something else'],
  ])('"%s" reads as "%s"', (message, expected) => {
    expect(friendlyFieldMessage(message)).toBe(expected)
  })

  it('reads them from an ApiError, and is empty for anything else', () => {
    const error = new ApiError(400, {
      timestamp: '',
      status: 400,
      error: '',
      message: 'Validation failed',
      path: '',
      fieldErrors: { title: 'must not be blank' },
    })

    expect(serverFieldErrors(error)).toEqual({ title: 'This field is required' })
    expect(serverFieldErrors(new Error('x'))).toEqual({})
  })
})
