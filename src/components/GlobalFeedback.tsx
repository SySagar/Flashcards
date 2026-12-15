import { useAppStore } from '../stores/app.store'

export function GlobalFeedback() {
  const isLoading = useAppStore((state) => state.isLoading)
  const globalError = useAppStore((state) => state.globalError)
  const clearGlobalError = useAppStore((state) => state.clearGlobalError)

  return (
    <>
      {isLoading && <div className="loading-bar" role="progressbar" aria-label="Working" />}
      {globalError && (
        <div className="global-error" role="alert">
          <span>{globalError}</span>
          <button
            type="button"
            className="error-dismiss"
            onClick={clearGlobalError}
            aria-label="Dismiss error"
          >
            ×
          </button>
        </div>
      )}
    </>
  )
}
