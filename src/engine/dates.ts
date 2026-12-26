// Calendar-date arithmetic on ISO strings (YYYY-MM-DD). Everything is computed in UTC so that
// daylight-saving shifts can never move a deadline by a day.

import type { Cycle } from './types'

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/

export function isIsoDate(value: string): boolean {
  if (!ISO_RE.test(value)) return false
  const d = parseIso(value)
  return toIso(d) === value
}

export function parseIso(iso: string): Date {
  const m = ISO_RE.exec(iso)
  if (!m) throw new Error(`Invalid ISO date: ${iso}`)
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))
}

export function toIso(d: Date): string {
  const y = d.getUTCFullYear()
  const m = String(d.getUTCMonth() + 1).padStart(2, '0')
  const day = String(d.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function addDays(iso: string, days: number): string {
  const d = parseIso(iso)
  d.setUTCDate(d.getUTCDate() + days)
  return toIso(d)
}

/** Whole calendar days from `from` to `to` (positive when `to` is later). */
export function diffDays(from: string, to: string): number {
  return Math.round((parseIso(to).getTime() - parseIso(from).getTime()) / 86_400_000)
}

/** 0 = Sunday … 6 = Saturday. */
export function weekday(iso: string): number {
  return parseIso(iso).getUTCDay()
}

export function daysInMonth(year: number, month1: number): number {
  return new Date(Date.UTC(year, month1, 0)).getUTCDate()
}

/** Add calendar months, clamping to the last day of a shorter month (Jan 31 + 1 → Feb 28). */
export function addMonths(iso: string, months: number): string {
  const d = parseIso(iso)
  const day = d.getUTCDate()
  const targetMonthIndex = d.getUTCMonth() + months
  const year = d.getUTCFullYear() + Math.floor(targetMonthIndex / 12)
  const month1 = (((targetMonthIndex % 12) + 12) % 12) + 1
  const clamped = Math.min(day, daysInMonth(year, month1))
  return toIso(new Date(Date.UTC(year, month1 - 1, clamped)))
}

export function addCycle(iso: string, cycle: Cycle, times = 1): string {
  switch (cycle) {
    case 'weekly':
      return addDays(iso, 7 * times)
    case 'monthly':
      return addMonths(iso, times)
    case 'quarterly':
      return addMonths(iso, 3 * times)
    case 'semiannual':
      return addMonths(iso, 6 * times)
    case 'annual':
      return addMonths(iso, 12 * times)
  }
}

export function cyclesPerYear(cycle: Cycle): number {
  switch (cycle) {
    case 'weekly':
      return 52
    case 'monthly':
      return 12
    case 'quarterly':
      return 4
    case 'semiannual':
      return 2
    case 'annual':
      return 1
  }
}

/** Today's date in the browser's local timezone (not UTC), as YYYY-MM-DD. */
export function localToday(now: Date = new Date()): string {
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}
