import type { CardRow } from '../types'

export const NEW_CARDS_PER_DAY = 5
export const REVIEWS_PER_DAY = 60
export const EXTRA_BATCH_SIZE = 20

export interface DailyCounts {
  newCards: number
  reviews: number
}

export function countDailyReviews(rows: Array<{ state_before: number | null }>): DailyCounts {
  return {
    newCards: rows.filter((row) => row.state_before === 0).length,
    reviews: rows.filter((row) => row.state_before !== 0).length,
  }
}

/**
 * Builds today's study queue.
 * Reviews come first, then new cards, each limited by the remaining daily allowance.
 * `ignoreLimits` is used by the "Study extra" action.
 */
export function buildStudyQueue(
  due: CardRow[],
  counts: DailyCounts,
  ignoreLimits = false,
): CardRow[] {
  const reviewCards = due.filter((card) => card.reps > 0)
  const newCards = due.filter((card) => card.reps === 0)

  if (ignoreLimits) {
    return [...reviewCards, ...newCards].slice(0, EXTRA_BATCH_SIZE)
  }

  const reviewAllowance = Math.max(0, REVIEWS_PER_DAY - counts.reviews)
  const newAllowance = Math.max(0, NEW_CARDS_PER_DAY - counts.newCards)

  return [
    ...reviewCards.slice(0, reviewAllowance),
    ...newCards.slice(0, newAllowance),
  ]
}
