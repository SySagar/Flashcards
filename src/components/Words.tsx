import { useCallback, useEffect, useState } from 'react'
import { cardsService } from '../services/cards.service'
import { runWithLoading } from '../stores/app.store'
import type { CardRow } from '../types'
import { WordForm } from './WordForm'
import type { WordValues } from './WordForm'

interface Props {
  userId: string
}

export function Words({ userId }: Props) {
  const [cards, setCards] = useState<CardRow[]>([])
  const [hasLoaded, setHasLoaded] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const rows = await runWithLoading(() => cardsService.list())
      setCards(rows)
    } catch {
      // runWithLoading publishes service errors to the global error banner.
    } finally {
      setHasLoaded(true)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function addCard(values: WordValues) {
    const card = await runWithLoading(() => cardsService.create(userId, values))
    setCards((current) => [card, ...current])
  }

  async function saveEdit(values: WordValues) {
    if (!editingId) return

    const updated = await runWithLoading(() => cardsService.update(editingId, values))
    setCards((current) => current.map((card) => (card.id === updated.id ? updated : card)))
    setEditingId(null)
  }

  async function removeCard(card: CardRow) {
    if (!window.confirm(`Delete "${card.word}"?`)) return

    try {
      await runWithLoading(() => cardsService.remove(card.id))
      setCards((current) => current.filter((item) => item.id !== card.id))
    } catch {
      // runWithLoading publishes service errors to the global error banner.
    }
  }

  return (
    <section className="words">
      <WordForm title="Add a word" submitLabel="Add word" onSave={addCard} />

      <div className="card-list" aria-live="polite">
        <div className="list-heading">
          <h2>Your words</h2>
          <span className="muted">{cards.length}</span>
        </div>

        {!hasLoaded && <p className="muted">Loading words…</p>}

        {hasLoaded && cards.length === 0 && (
          <p className="empty">No words yet. Add your first one above.</p>
        )}

        {cards.map((card) =>
          card.id === editingId ? (
            <WordForm
              key={card.id}
              initialValues={{ word: card.word, meaning: card.meaning }}
              submitLabel="Save"
              onSave={saveEdit}
              onCancel={() => setEditingId(null)}
            />
          ) : (
            <article key={card.id} className="panel word-card">
              <h3>{card.word}</h3>
              <p>{card.meaning}</p>
              <div className="row-actions">
                <button type="button" className="secondary" onClick={() => setEditingId(card.id)}>
                  Edit
                </button>
                <button type="button" className="danger" onClick={() => removeCard(card)}>
                  Delete
                </button>
              </div>
            </article>
          ),
        )}
      </div>
    </section>
  )
}
