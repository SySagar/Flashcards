import { create } from 'zustand'
import { getErrorMessage } from '../errors/app-error'

interface AppStore {
  pendingTasks: number
  isLoading: boolean
  globalError: string | null
  beginTask: () => void
  endTask: () => void
  setGlobalError: (message: string) => void
  clearGlobalError: () => void
}

export const useAppStore = create<AppStore>((set) => ({
  pendingTasks: 0,
  isLoading: false,
  globalError: null,
  beginTask: () =>
    set((state) => {
      const pendingTasks = state.pendingTasks + 1
      return { pendingTasks, isLoading: true, globalError: null }
    }),
  endTask: () =>
    set((state) => {
      const pendingTasks = Math.max(0, state.pendingTasks - 1)
      return { pendingTasks, isLoading: pendingTasks > 0 }
    }),
  setGlobalError: (globalError) => set({ globalError }),
  clearGlobalError: () => set({ globalError: null }),
}))

/** Runs any async task while driving the global loading state. */
export async function runWithLoading<T>(task: () => Promise<T>): Promise<T> {
  const { beginTask, endTask } = useAppStore.getState()
  beginTask()

  try {
    return await task()
  } catch (error) {
    useAppStore.getState().setGlobalError(getErrorMessage(error))
    throw error
  } finally {
    endTask()
  }
}
