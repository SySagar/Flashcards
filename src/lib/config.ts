const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

export const supabaseConfig =
  supabaseUrl && supabasePublishableKey
    ? { url: supabaseUrl, publishableKey: supabasePublishableKey }
    : null

export const isSupabaseConfigured = supabaseConfig !== null
