import { getSupabaseClient } from '../lib/supabase'
import { AppError } from '../errors/app-error'
import { getStudyDayEnd, getStudyDayStart } from '../lib/study-day'
import { countDailyReviews } from '../lib/study-queue'
import type { DailyCounts } from '../lib/study-queue'
import type { ScheduledReview, StudyRating } from '../lib/fsrs'
import type { CardRow } from '../types'

export const studyService = {
  async listDue(now: Date = new Date(), limit = 500): Promise<CardRow[]> {
    const { data, error } = await getSupabaseClient()
      .from('cards')
      .select('*')
      .lte('due', now.toISOString())
      .order('due', { ascending: true })
      .limit(limit)

    if (error) {
      throw new AppError('DUE_CARDS_LOAD_FAILED', error.message, { cause: error })
    }

    return (data ?? []) as CardRow[]
  },

  async getTodayCounts(now: Date = new Date()): Promise<DailyCounts> {
    const { data, error } = await getSupabaseClient()
      .from('review_log')
      .select('state_before')
      .gte('reviewed_at', getStudyDayStart(now).toISOString())
      .lt('reviewed_at', getStudyDayEnd(now).toISOString())

    if (error) {
      throw new AppError('DAILY_COUNTS_LOAD_FAILED', error.message, { cause: error })
    }

    return countDailyReviews((data ?? []) as Array<{ state_before: number | null }>)
  },

  async submitReview(
    cardId: string,
    rating: StudyRating,
    scheduled: ScheduledReview,
  ): Promise<void> {
    const { error } = await getSupabaseClient().rpc('submit_review', {
      p_card_id: cardId,
      p_rating: rating,
      p_due: scheduled.due,
      p_last_review: scheduled.lastReview,
      p_state: scheduled.state,
      p_stability: scheduled.stability,
      p_stability_fast: scheduled.stabilityFast,
      p_difficulty: scheduled.difficulty,
      p_elapsed_days: scheduled.elapsedDays,
      p_scheduled_days: scheduled.scheduledDays,
      p_reps: scheduled.reps,
      p_lapses: scheduled.lapses,
      p_learning_steps: scheduled.learningStep,
      p_scheduler_version: 'FSRS-7',
    })

    if (error) {
      throw new AppError('REVIEW_SUBMIT_FAILED', error.message, { cause: error })
    }
  },
}
