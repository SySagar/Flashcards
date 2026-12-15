import { describe, expect, it } from 'vitest'
import { getStudyDayEnd, getStudyDayStart } from './study-day'

describe('study day boundary', () => {
  it('starts at 05:00 IST', () => {
    const now = new Date('2026-12-15T10:00:00+05:30')

    expect(getStudyDayStart(now).toISOString()).toBe('2026-12-14T23:30:00.000Z')
  })

  it('rolls over exactly at 05:00 IST', () => {
    const now = new Date('2026-12-15T05:00:00+05:30')

    expect(getStudyDayStart(now).toISOString()).toBe('2026-12-14T23:30:00.000Z')
  })

  it('keeps the previous study day before 05:00 IST', () => {
    const now = new Date('2026-12-15T04:59:00+05:30')

    expect(getStudyDayStart(now).toISOString()).toBe('2026-12-13T23:30:00.000Z')
  })

  it('ends 24 hours after the start', () => {
    const now = new Date('2026-12-15T10:00:00+05:30')

    expect(getStudyDayEnd(now).toISOString()).toBe('2026-12-15T23:30:00.000Z')
  })
})
