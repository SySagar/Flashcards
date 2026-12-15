import { getSupabaseClient } from '../lib/supabase'
import { AppError } from '../errors/app-error'
import type { CardRow } from '../types'

export interface CardInput {
  word: string
  meaning: string
}

export const cardsService = {
  async list(): Promise<CardRow[]> {
    const { data, error } = await getSupabaseClient()
      .from('cards')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      throw new AppError('CARDS_LOAD_FAILED', error.message, { cause: error })
    }

    return (data ?? []) as CardRow[]
  },

  async create(userId: string, input: CardInput): Promise<CardRow> {
    const { data, error } = await getSupabaseClient()
      .from('cards')
      .insert({ user_id: userId, word: input.word, meaning: input.meaning })
      .select()
      .single()

    if (error) {
      throw new AppError('CARD_CREATE_FAILED', error.message, { cause: error })
    }

    return data as CardRow
  },

  async update(id: string, input: CardInput): Promise<CardRow> {
    const { data, error } = await getSupabaseClient()
      .from('cards')
      .update({ word: input.word, meaning: input.meaning })
      .eq('id', id)
      .select()
      .single()

    if (error) {
      throw new AppError('CARD_UPDATE_FAILED', error.message, { cause: error })
    }

    return data as CardRow
  },

  async remove(id: string): Promise<void> {
    const { error } = await getSupabaseClient().from('cards').delete().eq('id', id)

    if (error) {
      throw new AppError('CARD_DELETE_FAILED', error.message, { cause: error })
    }
  },
}
