import { describe, expect, it } from 'vitest'
import { makeCard } from '../test/factories'
import { scheduleReview } from './fsrs'

const NOW = new Date('2026-12-15T10:00:00.000Z')

describe('scheduleReview', () => {
  it('schedules a new card several days out when remembered', async () => {
    const result = await scheduleReview(makeCard(), 3, NOW)

    expect(result.state).toBe(2)
    expect(new Date(result.due).getTime()).toBeGreaterThan(NOW.getTime() + 24 * 60 * 60 * 1000)
    expect(result.stability).toBeGreaterThan(0)
    expect(result.stabilityFast).toBeGreaterThan(0)
    expect(result.difficulty).toBeGreaterThan(0)
    expect(result.reps).toBe(1)
    expect(result.lastReview).toBe(NOW.toISOString())
  })

  it('keeps a forgotten new card in learning for a few minutes', async () => {
    const result = await scheduleReview(makeCard(), 1, NOW)

    expect(result.state).toBe(1)
    expect(result.scheduledDays).toBeLessThan(0.01)

    const minutes = (new Date(result.due).getTime() - NOW.getTime()) / 60_000
    expect(minutes).toBeGreaterThan(0)
    expect(minutes).toBeLessThanOrEqual(2)
  })

  it('advances an existing review card', async () => {
    const existing = makeCard({
      id: 'review-card',
      reps: 4,
      state: 2,
      stability: 9.2,
      stability_fast: 8.1,
      difficulty: 4.3,
      scheduled_days: 9,
      last_review: '2026-12-06T10:00:00.000Z',
      due: '2026-12-15T10:00:00.000Z',
    })

    const result = await scheduleReview(existing, 3, NOW)

    expect(result.reps).toBe(5)
    expect(result.state).toBe(2)
    expect(result.elapsedDays).toBe(9)
  })
})
