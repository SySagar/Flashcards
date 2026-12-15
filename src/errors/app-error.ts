export type AppErrorCode =
  | 'CONFIG_MISSING'
  | 'AUTH_INVALID_CREDENTIALS'
  | 'AUTH_FAILED'
  | 'AUTH_SIGN_OUT_FAILED'
  | 'CARDS_LOAD_FAILED'
  | 'CARD_CREATE_FAILED'
  | 'CARD_UPDATE_FAILED'
  | 'CARD_DELETE_FAILED'
  | 'DUE_CARDS_LOAD_FAILED'
  | 'DAILY_COUNTS_LOAD_FAILED'
  | 'REVIEW_SUBMIT_FAILED'
  | 'UNKNOWN'

interface AppErrorOptions {
  cause?: unknown
}

/**
 * Typed error thrown by the service layer.
 * Components catch it and decide where the message belongs on screen.
 */
export class AppError extends Error {
  readonly code: AppErrorCode
  readonly cause?: unknown

  constructor(code: AppErrorCode, message: string, options: AppErrorOptions = {}) {
    super(message)
    this.name = 'AppError'
    this.code = code
    this.cause = options.cause
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError
}

export function getErrorMessage(error: unknown): string {
  if (isAppError(error)) return error.message
  if (error instanceof Error && error.message) return error.message
  return 'Something went wrong. Please try again.'
}
