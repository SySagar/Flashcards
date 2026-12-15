import { createClient } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'
import { AppError } from '../errors/app-error'
import { supabaseConfig } from './config'

let client: SupabaseClient | undefined

export function getSupabaseClient(): SupabaseClient {
  if (!supabaseConfig) {
    throw new AppError(
      'CONFIG_MISSING',
      'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env.',
    )
  }

  client ??= createClient(supabaseConfig.url, supabaseConfig.publishableKey)
  return client
}
