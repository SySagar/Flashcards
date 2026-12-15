import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AppError } from '../errors/app-error'
import { scheduleReview } from '../lib/fsrs'
import { studyService } from '../services/study.service'
import { useAppStore } from '../stores/app.store'
import { makeCard } from '../test/factories'
import { Study } from './Study'

vi.mock('../services/study.service', () => ({
  studyService: {
    listDue: vi.fn(),
    getTodayCounts: vi.fn(),
    submitReview: vi.fn(),
  },
}))

vi.mock('../lib/fsrs', () => ({
  scheduleReview: vi.fn(),
}))

const listDue = vi.mocked(studyService.listDue)
const getTodayCounts = vi.mocked(studyService.getTodayCounts)
const submitReview = vi.mocked(studyService.submitReview)
const schedule = vi.mocked(scheduleReview)

const scheduled = {
  due: '2026-12-20T10:00:00.000Z',
  lastReview: '2026-12-15T10:00:00.000Z',
  state: 2,
  stability: 4,
  stabilityFast: 3,
  difficulty: 3,
  elapsedDays: 0,
  scheduledDays: 4,
  reps: 1,
  lapses: 0,
  learningStep: 0,
}

beforeEach(() => {
  vi.clearAllMocks()
  useAppStore.setState({ pendingTasks: 0, isLoading: false, globalError: null })
})

describe('Study', () => {
  it('reveals the meaning only on request and submits a remembered rating', async () => {
    listDue.mockResolvedValue([makeCard()])
    getTodayCounts.mockResolvedValue({ newCards: 0, reviews: 0 })
    schedule.mockResolvedValue(scheduled)
    submitReview.mockResolvedValue(undefined)

    const user = userEvent.setup()
    render(<Study onGoToWords={vi.fn()} />)

    expect(await screen.findByText('reluctant')).toBeInTheDocument()
    expect(screen.queryByText('Unwilling or hesitant to do something.')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Show meaning' }))
    expect(screen.getByText('Unwilling or hesitant to do something.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Remembered' }))

    await waitFor(() => {
      expect(submitReview).toHaveBeenCalledWith(
        'card-1',
        3,
        expect.objectContaining({ state: 2, scheduledDays: 4 }),
      )
    })

    expect(await screen.findByText('All caught up')).toBeInTheDocument()
  })

  it('keeps the card visible when saving the review fails', async () => {
    listDue.mockResolvedValue([makeCard()])
    getTodayCounts.mockResolvedValue({ newCards: 0, reviews: 0 })
    schedule.mockResolvedValue(scheduled)
    submitReview.mockRejectedValue(new AppError('REVIEW_SUBMIT_FAILED', 'Could not save review'))

    const user = userEvent.setup()
    render(<Study onGoToWords={vi.fn()} />)

    await screen.findByText('reluctant')
    await user.click(screen.getByRole('button', { name: 'Show meaning' }))
    await user.click(screen.getByRole('button', { name: 'Remembered' }))

    await waitFor(() => {
      expect(useAppStore.getState().globalError).toBe('Could not save review')
    })
    expect(screen.getByText('reluctant')).toBeInTheDocument()
  })

  it('stops at the daily goal and offers an extra batch', async () => {
    listDue.mockResolvedValue([
      makeCard({ id: 'alpha', word: 'alpha', reps: 2 }),
      makeCard({ id: 'beta', word: 'beta', reps: 2 }),
    ])
    getTodayCounts.mockResolvedValue({ newCards: 0, reviews: 60 })

    const user = userEvent.setup()
    render(<Study onGoToWords={vi.fn()} />)

    expect(await screen.findByText('Daily goal reached')).toBeInTheDocument()
    expect(screen.getByText(/2 more cards are waiting/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Study extra' }))

    expect(screen.getByText('alpha')).toBeInTheDocument()
    expect(screen.getByText('2 in this session')).toBeInTheDocument()
  })
})
