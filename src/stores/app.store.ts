import { create } from 'zustand'

interface AppStore {
  pendingTasks: number
  isLoading: boolean
  beginTask: () => void
  endTask: () => void
}

export const useAppStore = create<AppStore>((set) => ({
  pendingTasks: 0,
  isLoading: false,
  beginTask: () =>
    set((state) => {
      const pendingTasks = state.pendingTasks + 1
      return { pendingTasks, isLoading: true }
    }),
  endTask: () =>
    set((state) => {
      const pendingTasks = Math.max(0, state.pendingTasks - 1)
      return { pendingTasks, isLoading: pendingTasks > 0 }
    }),
}))

/** Runs any async task while driving the global loading state. */
export async function runWithLoading<T>(task: () => Promise<T>): Promise<T> {
  const { beginTask, endTask } = useAppStore.getState()
  beginTask()

  try {
    return await task()
  } finally {
    endTask()
  }
}
