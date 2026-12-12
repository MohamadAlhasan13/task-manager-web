import { describe, expect, it } from 'vitest'
import { ApiError } from './client'
import { describeError, fieldErrorsOf, isStaleVersionError } from './errors'
import type { ApiErrorBody } from './types'

function apiError(status: number, message?: string, extra: Partial<ApiErrorBody> = {}, retryAfter: number | null = null) {
  const body = message === undefined ? null : { timestamp: '', status, error: '', message, path: '/api/x', ...extra }
  return new ApiError(status, body, retryAfter)
}

describe('describeError', () => {
  it('shows field errors for a 400', () => {
    const info = describeError(apiError(400, 'Validation failed', { fieldErrors: { title: 'must not be blank' } }))

    expect(info).toMatchObject({ kind: 'validation', message: 'Some fields need attention.', fieldErrors: { title: 'must not be blank' } })
    expect(fieldErrorsOf(apiError(400, 'Validation failed', { fieldErrors: { a: 'b' } }))).toEqual({ a: 'b' })
  })

  it('shows a 400 without field errors by its server message', () => {
    expect(describeError(apiError(400, 'Assignee must be a member of this project')).message).toBe(
      'Assignee must be a member of this project',
    )
  })

  it('keeps the login message for a wrong password, and calls any other 401 an ended session', () => {
    expect(describeError(apiError(401, 'Invalid email or password')).message).toBe('Invalid email or password')
    expect(describeError(apiError(401, 'Authentication required')).message).toBe('Your session has ended. Please sign in again.')
  })

  it('tells a stale version apart from other conflicts', () => {
    const stale = apiError(409, 'This task was changed by someone else. Reload it and try again.')
    const archived = apiError(409, "Project is archived and can't be changed")

    expect(isStaleVersionError(stale)).toBe(true)
    expect(describeError(stale).kind).toBe('staleVersion')
    expect(isStaleVersionError(archived)).toBe(false)
    expect(describeError(archived)).toMatchObject({ kind: 'conflict', message: "Project is archived and can't be changed" })
  })

  it('says how long to wait after a 429', () => {
    expect(describeError(apiError(429, 'Too many requests, please try again later', {}, 30)).message).toBe(
      'Please wait 30 seconds and try again.',
    )
    expect(describeError(apiError(429)).message).toBe('Please wait a moment and try again.')
  })

  it('never shows server error details', () => {
    expect(describeError(apiError(500, 'Unexpected error'))).toMatchObject({
      kind: 'server',
      message: 'Something went wrong on our side. Please try again.',
    })
  })

  it('maps the remaining cases', () => {
    expect(describeError(apiError(0)).kind).toBe('network')
    expect(describeError(apiError(403, 'Only the project owner can do this'))).toMatchObject({
      kind: 'forbidden',
      message: 'Only the project owner can do this',
    })
    expect(describeError(apiError(404, 'Task not found'))).toMatchObject({ kind: 'notFound', message: 'Task not found' })
    expect(describeError(new Error('boom')).kind).toBe('unknown')
    expect(fieldErrorsOf(new Error('boom'))).toEqual({})
  })
})
