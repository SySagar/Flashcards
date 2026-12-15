import { useCallback, useEffect, useState } from 'react'
import { getErrorMessage } from '../errors/app-error'
import { authService } from '../services/auth.service'
import { cardsService } from '../services/cards.service'
import { runWithLoading } from '../stores/app.store'
import type { CardRow } from '../types'
import { WordForm } from './WordForm'
import type { WordValues } from './WordForm'

interface Props {
  userId: string
  email: string
}

export function Words({ userId, email }: Props) {
  const [cards, setCards] = useState<CardRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)

    try {
      const rows = await runWithLoading(() => cardsService.list())
      setCards(rows)
      setError('')
    } catch (loadError) {
      setError(getErrorMessage(loadError))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const addCard = useCallback(
    async (values: WordValues) => {
      const card = await runWithLoading(() => cardsService.create(userId, values))
      setCards((current) => [card, ...current])
      setError('')
    },
    [userId],
  )

  const saveEdit = useCallback(
    async (values: WordValues) => {
      if (!editingId) return

      const updated = await runWithLoading(() => cardsService.update(editingId, values))
      setCards((current) => current.map((card) => (card.id === updated.id ? updated : card)))
      setEditingId(null)
      setError('')
    },
    [editingId],
  )

  const removeCard = useCallback(
    async (card: CardRow) => {
      if (!window.confirm(`Delete "${card.word}"?`)) return

      try {
        await runWithLoading(() => cardsService.remove(card.id))
        setCards((current) => current.filter((item) => item.id !== card.id))
        setError('')
      } catch (deleteError) {
        setError(getErrorMessage(deleteError))
      }
    },
    [],
  )

  const signOut = useCallback(async () => {
    try {
      await runWithLoading(() => authService.signOut())
    } catch (signOutError) {
      setError(getErrorMessage(signOutError))
    }
  }, [])

  const startEditing = useCallback((cardId: string) => {
    setEditingId(cardId)
  }, [])

  const cancelEditing = useCallback(() => {
    setEditingId(null)
  }, [])

  return (
    <main className="container">
      <header className="app-header">
        <div>
          <h1>Flashcards</h1>
          <p className="muted">{email}</p>
        </div>
        <button type="button" className="secondary" onClick={signOut}>
          Sign out
        </button>
      </header>

      <WordForm title="Add a word" submitLabel="Add word" onSave={addCard} />

      {error && <p className="error">{error}</p>}

      <section className="card-list" aria-live="polite">
        <div className="list-heading">
          <h2>Your words</h2>
          <span className="muted">{cards.length}</span>
        </div>

        {loading && <p className="muted">Loading words…</p>}

        {!loading && cards.length === 0 && (
          <p className="empty">No words yet. Add your first one above.</p>
        )}

        {cards.map((card) =>
          card.id === editingId ? (
            <WordForm
              key={card.id}
              initialValues={{ word: card.word, meaning: card.meaning }}
              submitLabel="Save"
              onSave={saveEdit}
              onCancel={cancelEditing}
            />
          ) : (
            <article key={card.id} className="panel word-card">
              <h3>{card.word}</h3>
              <p>{card.meaning}</p>
              <div className="row-actions">
                <button type="button" className="secondary" onClick={() => startEditing(card.id)}>
                  Edit
                </button>
                <button type="button" className="danger" onClick={() => removeCard(card)}>
                  Delete
                </button>
              </div>
            </article>
          ),
        )}
      </section>
    </main>
  )
}
