import type { Session } from '@supabase/supabase-js'
import { getSupabaseClient } from '../lib/supabase'
import { AppError } from '../errors/app-error'

export const authService = {
  async signIn(email: string, password: string): Promise<void> {
    const { error } = await getSupabaseClient().auth.signInWithPassword({ email, password })

    if (error) {
      const code =
        error.code === 'invalid_credentials' ? 'AUTH_INVALID_CREDENTIALS' : 'AUTH_FAILED'
      throw new AppError(code, error.message, { cause: error })
    }
  },

  async signOut(): Promise<void> {
    const { error } = await getSupabaseClient().auth.signOut()

    if (error) {
      throw new AppError('AUTH_SIGN_OUT_FAILED', error.message, { cause: error })
    }
  },

  /** Subscribe to auth changes. Returns an unsubscribe function. */
  onSessionChange(callback: (session: Session | null) => void): () => void {
    const { data } = getSupabaseClient().auth.onAuthStateChange((_event, session) => {
      callback(session)
    })

    return () => data.subscription.unsubscribe()
  },
}
