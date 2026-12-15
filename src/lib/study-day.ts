const DAY_MS = 24 * 60 * 60 * 1000
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000
const RESET_HOUR_IST = 5

/** Start of the current study day: 05:00 IST. */
export function getStudyDayStart(now: Date = new Date()): Date {
  const ist = new Date(now.getTime() + IST_OFFSET_MS)
  const midnightIst = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate())
  const resetUtc = midnightIst + RESET_HOUR_IST * 60 * 60 * 1000 - IST_OFFSET_MS

  return new Date(resetUtc > now.getTime() ? resetUtc - DAY_MS : resetUtc)
}

export function getStudyDayEnd(now: Date = new Date()): Date {
  return new Date(getStudyDayStart(now).getTime() + DAY_MS)
}
