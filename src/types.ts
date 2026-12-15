export interface CardRow {
  id: string
  user_id: string
  word: string
  meaning: string
  due: string
  last_review: string | null
  state: number
  stability: number | null
  stability_fast: number | null
  difficulty: number | null
  elapsed_days: number
  scheduled_days: number
  learning_steps: number
  reps: number
  lapses: number
  scheduler_version: string
  created_at: string
  updated_at: string
}
