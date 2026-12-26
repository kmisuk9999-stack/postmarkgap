// Day calendars: one definition of "business day" per statute.
//
// The FTC Cooling-Off Rule and California count Saturdays as business days. Florida's health
// studio law excludes weekends. Illinois defines a business day as any day the facility is open,
// so the safe reading counts every day. When a statute does not define the term (New York), we
// take the calendar that ends the window sooner.

import { addDays, weekday } from './dates'
import { isCaliforniaHoliday, isHoliday } from './holidays'
import type { CalendarId } from './types'

export interface DayCalendar {
  id: CalendarId
  /** Weekday numbers that never count (0 = Sunday, 6 = Saturday). */
  closed: readonly number[]
  isHoliday: (iso: string) => boolean
  label: string
  note: string
}

const DEFINITIONS: Record<CalendarId, DayCalendar> = {
  'us-federal': {
    id: 'us-federal',
    closed: [0],
    isHoliday: (d) => isHoliday(d, 'US'),
    label: 'Saturdays count · Sundays and US federal holidays excluded',
    note: 'The FTC rule and New York’s health club law do not exclude Saturdays; where New York does not define the term, the earlier date wins.',
  },
  'us-california': {
    id: 'us-california',
    closed: [0],
    isHoliday: (d) => isHoliday(d, 'US') || isCaliforniaHoliday(d),
    label: 'Saturdays count · Sundays, federal and California state holidays excluded',
    note: 'California excludes Sundays and holidays; Farmworkers Day (31 March) and the day after Thanksgiving are state holidays.',
  },
  'us-florida': {
    id: 'us-florida',
    closed: [0, 6],
    isHoliday: (d) => isHoliday(d, 'US'),
    label: 'Weekends and US federal holidays excluded',
    note: 'The Florida statute excludes weekends and legal holidays.',
  },
  'il-open-days': {
    id: 'il-open-days',
    closed: [],
    isHoliday: () => false,
    label: 'Every day counts',
    note: 'Illinois counts any day the facility is open. Counting every day is the safe reading.',
  },
  calendar: {
    id: 'calendar',
    closed: [],
    isHoliday: () => false,
    label: 'Calendar days',
    note: 'Weekends and holidays count.',
  },
}

export const CALENDAR_IDS: CalendarId[] = [
  'us-federal',
  'us-california',
  'us-florida',
  'il-open-days',
  'calendar',
]

export function calendarFor(id: CalendarId): DayCalendar {
  return DEFINITIONS[id]
}

export function isOpenDay(iso: string, cal: DayCalendar): boolean {
  return !cal.closed.includes(weekday(iso)) && !cal.isHoliday(iso)
}

/** Move forward n open days (n = 0 returns the date unchanged). */
export function addOpenDays(iso: string, n: number, cal: DayCalendar): string {
  let cursor = iso
  let remaining = Math.max(0, Math.trunc(n))
  while (remaining > 0) {
    cursor = addDays(cursor, 1)
    if (isOpenDay(cursor, cal)) remaining -= 1
  }
  return cursor
}

/** Move back n open days (n = 0 returns the date unchanged). */
export function subtractOpenDays(iso: string, n: number, cal: DayCalendar): string {
  let cursor = iso
  let remaining = Math.max(0, Math.trunc(n))
  while (remaining > 0) {
    cursor = addDays(cursor, -1)
    if (isOpenDay(cursor, cal)) remaining -= 1
  }
  return cursor
}

/** Latest open day on or before `iso`. */
export function rollBackOpenDay(iso: string, cal: DayCalendar): string {
  let cursor = iso
  while (!isOpenDay(cursor, cal)) cursor = addDays(cursor, -1)
  return cursor
}

/** Earliest open day on or after `iso`. */
export function rollForwardOpenDay(iso: string, cal: DayCalendar): string {
  let cursor = iso
  while (!isOpenDay(cursor, cal)) cursor = addDays(cursor, 1)
  return cursor
}

/** Day `n` of a window whose trigger day is not counted (day 0). */
export function nthOpenDayAfter(trigger: string, n: number, cal: DayCalendar): string {
  let cursor = trigger
  let remaining = Math.max(0, Math.trunc(n))
  while (remaining > 0) {
    cursor = addDays(cursor, 1)
    if (isOpenDay(cursor, cal)) remaining -= 1
  }
  return cursor
}
