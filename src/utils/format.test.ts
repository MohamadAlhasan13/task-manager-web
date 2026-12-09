import { describe, expect, it } from 'vitest'
import { formatDate } from './format'

describe('formatDate', () => {
  it('formats due dates and timestamps without shifting the day', () => {
    expect(formatDate('2026-12-01')).toBe('Dec 1, 2026')
    expect(formatDate('2026-12-01T23:30:00Z')).toBe('Dec 1, 2026')
  })
})
