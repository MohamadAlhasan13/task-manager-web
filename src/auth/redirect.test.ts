import { describe, expect, it } from 'vitest'
import { redirectTarget } from './redirect'

describe('redirectTarget', () => {
  it('returns the page the user asked for, with its query', () => {
    expect(redirectTarget({ from: '/projects/42?status=TODO' })).toBe('/projects/42?status=TODO')
  })

  it.each([
    ['no state', null],
    ['no from', {}],
    ['not a string', { from: 42 }],
    ['another site', { from: '//evil.example.com/x' }],
    ['a full URL', { from: 'https://evil.example.com' }],
    ['the login page itself', { from: '/login' }],
  ])('falls back to /projects for %s', (_name, state) => {
    expect(redirectTarget(state)).toBe('/projects')
  })
})
