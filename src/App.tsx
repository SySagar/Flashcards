import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { isSupabaseConfigured } from './lib/config'
import { authService } from './services/auth.service'
import { Home } from './components/Home'
import { GlobalFeedback } from './components/GlobalFeedback'
import { Login } from './components/Login'

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(!isSupabaseConfigured)

  useEffect(() => {
    if (!isSupabaseConfigured) return

    return authService.onSessionChange((nextSession) => {
      setSession(nextSession)
      setReady(true)
    })
  }, [])

  return (
    <>
      <GlobalFeedback />
      {renderContent(ready, session)}
    </>
  )
}

function renderContent(ready: boolean, session: Session | null) {
  if (!isSupabaseConfigured) return <SetupNotice />
  if (!ready) return <p className="center muted">Loading…</p>
  if (!session) return <Login />
  return <Home userId={session.user.id} email={session.user.email ?? ''} />
}

function SetupNotice() {
  return (
    <main className="center">
      <div className="panel login">
        <h1>Setup needed</h1>
        <p className="muted">
          Create a <code>.env</code> file with <code>VITE_SUPABASE_URL</code> and{' '}
          <code>VITE_SUPABASE_PUBLISHABLE_KEY</code>, then restart the dev server.
        </p>
      </div>
    </main>
  )
}
