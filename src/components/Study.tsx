import { useCallback, useEffect, useState } from 'react'
import { useFormik } from 'formik'
import { scheduleReview } from '../lib/fsrs'
import type { StudyRating } from '../lib/fsrs'
import { buildStudyQueue } from '../lib/study-queue'
import type { DailyCounts } from '../lib/study-queue'
import { studyService } from '../services/study.service'
import { runWithLoading, useAppStore } from '../stores/app.store'
import type { CardRow } from '../types'

interface Props {
  onGoToWords: () => void
}

const EMPTY_COUNTS: DailyCounts = { newCards: 0, reviews: 0 }

export function Study({ onGoToWords }: Props) {
  const [due, setDue] = useState<CardRow[]>([])
  const [queue, setQueue] = useState<CardRow[]>([])
  const [counts, setCounts] = useState<DailyCounts>(EMPTY_COUNTS)
  const [hasLoaded, setHasLoaded] = useState(false)
  const [revealed, setRevealed] = useState(false)

  const load = useCallback(async () => {
    try {
      const [dueCards, todayCounts] = await runWithLoading(() =>
        Promise.all([studyService.listDue(), studyService.getTodayCounts()]),
      )

      setDue(dueCards)
      setCounts(todayCounts)
      setQueue(buildStudyQueue(dueCards, todayCounts))
    } catch {
      // runWithLoading publishes service errors to the global error banner.
    } finally {
      setHasLoaded(true)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const current = queue[0]

  async function review(rating: StudyRating) {
    if (!current) return

    try {
      const scheduled = await runWithLoading(async () => {
        const nextState = await scheduleReview(current, rating)
        await studyService.submitReview(current.id, rating, nextState)
        return nextState
      })

      const updatedCard: CardRow = {
        ...current,
        due: scheduled.due,
        last_review: scheduled.lastReview,
        state: scheduled.state,
        stability: scheduled.stability,
        stability_fast: scheduled.stabilityFast,
        difficulty: scheduled.difficulty,
        elapsed_days: scheduled.elapsedDays,
        scheduled_days: scheduled.scheduledDays,
        reps: scheduled.reps,
        lapses: scheduled.lapses,
        learning_steps: scheduled.learningStep,
        scheduler_version: 'FSRS-7',
      }
      const requeue =
        (scheduled.state === 1 || scheduled.state === 3) &&
        new Date(scheduled.due).getTime() - Date.now() <= 30 * 60 * 1000

      setQueue((cards) =>
        requeue ? [...cards.slice(1), updatedCard] : cards.slice(1),
      )
      setDue((cards) => cards.filter((card) => card.id !== current.id))
      setCounts((value) =>
        current.reps === 0
          ? { ...value, newCards: value.newCards + 1 }
          : { ...value, reviews: value.reviews + 1 },
      )
      setRevealed(false)
    } catch {
      // runWithLoading publishes the error globally; leave the card in place.
    }
  }

  function studyExtra() {
    setQueue(buildStudyQueue(due, counts, true))
    setRevealed(false)
  }

  return (
    <section className="study">
      <div className="list-heading">
        <h2>Study</h2>
        <span className="muted">
          {counts.newCards} new · {counts.reviews} reviews today
        </span>
      </div>

      {!hasLoaded && <p className="muted">Loading due cards…</p>}

      {hasLoaded && current && (
        <article className="panel study-card">
          <p className="muted">{current.reps === 0 ? 'New word' : 'Review'}</p>
          <h3 className="study-word">{current.word}</h3>

          {revealed ? (
            <>
              <p className="study-meaning">{current.meaning}</p>
              <div className="row-actions">
                <RatingAction rating={1} label="Forgot" className="danger" onReview={review} />
                <RatingAction
                  rating={3}
                  label="Remembered"
                  className="primary"
                  onReview={review}
                />
              </div>
            </>
          ) : (
            <div className="row-actions">
              <button type="button" className="primary" onClick={() => setRevealed(true)}>
                Show meaning
              </button>
            </div>
          )}

          <p className="muted study-progress">{queue.length} in this session</p>
        </article>
      )}

      {hasLoaded && !current && due.length > 0 && (
        <div className="panel empty-state">
          <h3>Daily goal reached</h3>
          <p className="muted">
            {due.length} more {due.length === 1 ? 'card is' : 'cards are'} waiting. Stop here
            for today, or keep going.
          </p>
          <button type="button" className="primary" onClick={studyExtra}>
            Study extra
          </button>
        </div>
      )}

      {hasLoaded && !current && due.length === 0 && (
        <div className="panel empty-state">
          <h3>All caught up</h3>
          <p className="muted">No cards are due right now.</p>
          <button type="button" className="secondary" onClick={onGoToWords}>
            Add words
          </button>
        </div>
      )}
    </section>
  )
}

interface RatingActionProps {
  rating: StudyRating
  label: string
  className: string
  onReview: (rating: StudyRating) => Promise<void>
}

function RatingAction({ rating, label, className, onReview }: RatingActionProps) {
  const isLoading = useAppStore((state) => state.isLoading)
  const formik = useFormik<{ rating: StudyRating }>({
    initialValues: { rating },
    onSubmit: async (values) => onReview(values.rating),
  })

  return (
    <form onSubmit={formik.handleSubmit}>
      <button
        type="submit"
        className={className}
        disabled={formik.isSubmitting || isLoading}
      >
        {formik.isSubmitting ? 'Saving…' : label}
      </button>
    </form>
  )
}
