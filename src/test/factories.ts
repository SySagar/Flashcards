import type { CardRow } from '../types'

export function makeCard(overrides: Partial<CardRow> = {}): CardRow {
  return {
    id: 'card-1',
    user_id: 'user-1',
    word: 'reluctant',
    meaning: 'Unwilling or hesitant to do something.',
    due: '2026-12-15T10:00:00.000Z',
    last_review: null,
    state: 0,
    stability: null,
    stability_fast: null,
    difficulty: null,
    elapsed_days: 0,
    scheduled_days: 0,
    learning_steps: 0,
    reps: 0,
    lapses: 0,
    scheduler_version: 'FSRS-7',
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-01T00:00:00.000Z',
    ...overrides,
  }
}
