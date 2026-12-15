import { describe, expect, it } from 'vitest'
import { makeCard } from '../test/factories'
import {
  EXTRA_BATCH_SIZE,
  NEW_CARDS_PER_DAY,
  REVIEWS_PER_DAY,
  buildStudyQueue,
  countDailyReviews,
} from './study-queue'

describe('countDailyReviews', () => {
  it('separates first reviews from later reviews', () => {
    const counts = countDailyReviews([
      { state_before: 0 },
      { state_before: 0 },
      { state_before: 1 },
      { state_before: 2 },
      { state_before: 3 },
    ])

    expect(counts).toEqual({ newCards: 2, reviews: 3 })
  })
})

describe('buildStudyQueue', () => {
  it('puts reviews before new cards', () => {
    const due = [
      makeCard({ id: 'new-1', reps: 0 }),
      makeCard({ id: 'review-1', reps: 3 }),
    ]

    expect(buildStudyQueue(due, { newCards: 0, reviews: 0 }).map((card) => card.id)).toEqual([
      'review-1',
      'new-1',
    ])
  })

  it('limits reviews and new cards by the remaining daily allowance', () => {
    const due = [
      makeCard({ id: 'review-1', reps: 2 }),
      makeCard({ id: 'review-2', reps: 4 }),
      makeCard({ id: 'new-1', reps: 0 }),
      makeCard({ id: 'new-2', reps: 0 }),
    ]

    const queue = buildStudyQueue(due, {
      newCards: NEW_CARDS_PER_DAY - 1,
      reviews: REVIEWS_PER_DAY - 1,
    })

    expect(queue.map((card) => card.id)).toEqual(['review-1', 'new-1'])
  })

  it('returns nothing when both allowances are used up', () => {
    const due = [
      makeCard({ id: 'review-1', reps: 2 }),
      makeCard({ id: 'new-1', reps: 0 }),
    ]

    expect(
      buildStudyQueue(due, {
        newCards: NEW_CARDS_PER_DAY,
        reviews: REVIEWS_PER_DAY,
      }),
    ).toEqual([])
  })

  it('returns a bounded extra batch when limits are ignored', () => {
    const due = Array.from({ length: 30 }, (_, index) =>
      makeCard({
        id: `card-${index}`,
        reps: index < 15 ? 2 : 0,
      }),
    )

    const queue = buildStudyQueue(due, { newCards: 0, reviews: 0 }, true)

    expect(queue).toHaveLength(EXTRA_BATCH_SIZE)
    expect(queue.slice(0, 15).every((card) => card.reps > 0)).toBe(true)
  })
})
