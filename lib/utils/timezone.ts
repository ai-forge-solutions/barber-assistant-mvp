import { localInstant, parseInstant } from '@/lib/mcp/time'

export const DEFAULT_TIMEZONE = 'Europe/Madrid'

const WALL_CLOCK = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}(?::\d{2})?)$/

/**
 * Converts what the UI sends into a real UTC instant.
 * "2026-12-11T12:30:00" is the shop's wall clock; values with an explicit offset are kept.
 * Returns null for invalid values and for hours skipped or repeated by a DST change.
 */
export function toInstant(value: unknown, timezone: string): string | null {
  if (typeof value !== 'string') return null
  try {
    const wall = WALL_CLOCK.exec(value)
    return wall ? localInstant(wall[1], wall[2], timezone) : parseInstant(value)
  } catch {
    return null
  }
}

/** YYYY-MM-DD of an instant as seen in the shop. */
export function dateKeyIn(value: string | Date, timezone: string): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(new Date(value))
      .map((part) => [part.type, part.value])
  )
  return `${parts.year}-${parts.month}-${parts.day}`
}

/** HH:mm of an instant as seen in the shop. */
export function timeIn(value: string | Date, timezone: string): string {
  return new Intl.DateTimeFormat('es-ES', {
    timeZone: timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(new Date(value))
}

/** "vie, 11 dic · 12:30" */
export function dateTimeLabel(value: string | Date, timezone: string, options: { year?: boolean } = {}): string {
  const date = new Intl.DateTimeFormat('es-ES', {
    timeZone: timezone, day: 'numeric', month: 'short',
    ...(options.year ? { year: 'numeric' } : { weekday: 'short' }),
  }).format(new Date(value))
  return `${date} · ${timeIn(value, timezone)}`
}

/** "viernes, 11 de diciembre de 2026" */
export function longDateLabel(value: string | Date, timezone: string): string {
  return new Intl.DateTimeFormat('es-ES', {
    timeZone: timezone, weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  }).format(new Date(value))
}

/** Calendar arithmetic on YYYY-MM-DD, independent of any timezone. */
export function addDaysKey(date: string, days: number): string {
  const day = new Date(`${date}T00:00:00Z`)
  day.setUTCDate(day.getUTCDate() + days)
  return day.toISOString().slice(0, 10)
}

/** First instant of the day and of the next one, in the shop's timezone. */
export function dayBounds(date: string, timezone: string): { from: string; to: string } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(`${date}T00:00:00Z`))) return null
  const from = toInstant(`${date}T00:00:00`, timezone)
  const to = toInstant(`${addDaysKey(date, 1)}T00:00:00`, timezone)
  return from && to ? { from, to } : null
}
