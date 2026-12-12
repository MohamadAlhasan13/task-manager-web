import { describe, expect, it } from 'vitest'
import { formatDate, formatDay } from './format'

describe('formatDate', () => {
  it('shows a due date as that calendar day in every time zone', () => {
    expect(formatDate('2026-12-01')).toBe('Dec 1, 2026')
    expect(formatDate('2026-01-31')).toBe('Jan 31, 2026')
  })
})

describe('formatDay', () => {
  it("shows a timestamp's day in the user's time zone", () => {
    // 23:49 UTC on Dec 12 is already Dec 13 in Riyadh (UTC+3) but still Dec 12 in Los Angeles.
    expect(formatDay('2026-12-12T23:49:00Z', 'Asia/Riyadh')).toBe('Dec 13, 2026')
    expect(formatDay('2026-12-12T23:49:00Z', 'America/Los_Angeles')).toBe('Dec 12, 2026')
    expect(formatDay('2026-12-12T23:49:00Z', 'UTC')).toBe('Dec 12, 2026')
  })
})
