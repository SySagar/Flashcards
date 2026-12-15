import { DefaultScheduler, Rating } from 'ts-fsrs'
import type { DefaultSchedulerCard, ScheduleStatus, State } from 'ts-fsrs'
import type { CardRow } from '../types'

const DAY_MS = 24 * 60 * 60 * 1000

/** Only the two choices the app exposes: Again and Good. */
export type StudyRating = 1 | 3

export interface ScheduledReview {
  due: string
  lastReview: string
  state: number
  stability: number
  stabilityFast: number
  difficulty: number
  elapsedDays: number
  scheduledDays: number
  reps: number
  lapses: number
  learningStep: number
}

let schedulerPromise: ReturnType<typeof DefaultScheduler> | undefined

function getScheduler() {
  schedulerPromise ??= DefaultScheduler({
    version: 'FSRS-7',
    desiredRetention: 0.9,
  })

  return schedulerPromise
}

/** Reconstruct a ts-fsrs card from our database row. */
function toSchedulerCard(row: CardRow): DefaultSchedulerCard {
  return {
    cardId: row.id,
    dueAt: new Date(row.due),
    lastReviewAt: row.last_review ? new Date(row.last_review) : null,
    stability: row.stability ?? 0,
    stabilityFast: row.stability_fast ?? 0,
    difficulty: row.difficulty ?? 0,
    state: row.state as State,
    scheduleStatus: toScheduleStatus(row.state),
    reps: row.reps,
    lapses: row.lapses,
    scheduledDays: row.scheduled_days,
    learningStep: row.learning_steps,
  }
}

function toScheduleStatus(state: number): ScheduleStatus {
  if (state === 2) return 'review'
  if (state === 1 || state === 3) return 'learning'
  return 'new'
}

function elapsedDays(lastReview: string | null, now: Date): number {
  if (!lastReview) return 0
  return Math.max(0, Math.floor((now.getTime() - new Date(lastReview).getTime()) / DAY_MS))
}

/** Runs FSRS-7 and returns the fields we persist on the card. */
export async function scheduleReview(
  row: CardRow,
  rating: StudyRating,
  now: Date = new Date(),
): Promise<ScheduledReview> {
  const scheduler = await getScheduler()
  const grade = rating === 1 ? Rating.Again : Rating.Good
  const result = scheduler.review({ card: toSchedulerCard(row), grade, now })
  const next = result.card
  // ts-fsrs v6 returns stabilityFast at runtime for FSRS-7, but its public
  // return type omits the field, so read it defensively.
  const stabilityFast =
    (next as typeof next & { stabilityFast?: number }).stabilityFast ?? next.stability

  return {
    due: next.dueAt.toISOString(),
    lastReview: (next.lastReviewAt ?? now).toISOString(),
    state: Number(next.state),
    stability: next.stability,
    stabilityFast,
    difficulty: next.difficulty,
    elapsedDays: elapsedDays(row.last_review, now),
    scheduledDays: next.scheduledDays,
    reps: next.reps,
    lapses: next.lapses,
    learningStep: next.learningStep,
  }
}
