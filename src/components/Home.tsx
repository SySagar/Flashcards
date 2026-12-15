import { useState } from 'react'
import type { MouseEvent } from 'react'
import { authService } from '../services/auth.service'
import { runWithLoading } from '../stores/app.store'
import { Study } from './Study'
import { Words } from './Words'

interface Props {
  userId: string
  email: string
}

type View = 'study' | 'words'

export function Home({ userId, email }: Props) {
  const [view, setView] = useState<View>('study')

  function handleViewChange(event?: MouseEvent<HTMLButtonElement>) {
    setView(event?.currentTarget.dataset.view === 'study' ? 'study' : 'words')
  }

  async function signOut() {
    try {
      await runWithLoading(() => authService.signOut())
    } catch {
      // runWithLoading publishes service errors to the global error banner.
    }
  }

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

      <nav className="tabs" aria-label="Sections">
        <button
          type="button"
          className={view === 'study' ? 'tab active' : 'tab'}
          aria-current={view === 'study' ? 'page' : undefined}
          data-view="study"
          onClick={handleViewChange}
        >
          Study
        </button>
        <button
          type="button"
          className={view === 'words' ? 'tab active' : 'tab'}
          aria-current={view === 'words' ? 'page' : undefined}
          data-view="words"
          onClick={handleViewChange}
        >
          Words
        </button>
      </nav>

      {view === 'study' ? (
        <Study onGoToWords={handleViewChange} />
      ) : (
        <Words userId={userId} />
      )}
    </main>
  )
}
