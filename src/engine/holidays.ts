// Public holidays and business-day arithmetic.
//
// - US and the four modelled states use the US federal holiday calendar with the standard
//   weekend-observed shift (Saturday → Friday, Sunday → Monday). Always load the adjacent years:
//   New Year's Day 2028 (a Saturday) is observed on 31 December 2027.
// - California adds its own state holidays (Farmworkers Day on 31 March, the day after
//   Thanksgiving) for the California health-studio rule.
// - The United Kingdom uses bank holidays for England and Wales, with substitute days.
// - South Korea uses the official 관공서의 공휴일에 관한 규정 list for 2024–2028, including the
//   holidays added in 2026 (Labour Day 1 May, Constitution Day 17 July), the substitute holidays
//   (대체공휴일) and statutory election days. Verified 2026-12-26 against the Ministry of Personnel
//   Management announcement (2026-04-29), the 2027 월력요항 and the KASI 2028 calendar.
// - The EU has no single holiday calendar, so only weekends are excluded there ('NONE').

import { addDays, toIso, weekday } from './dates'
import type { Region } from './types'

export type HolidayRegion = 'US' | 'KR' | 'UK' | 'NONE'

export function holidayRegion(region: Region): HolidayRegion {
  if (region.startsWith('US')) return 'US'
  if (region === 'KR') return 'KR'
  if (region === 'UK') return 'UK'
  return 'NONE'
}

function ymd(year: number, month1: number, day: number): string {
  return `${year}-${String(month1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function nthWeekdayOfMonth(year: number, month1: number, targetWeekday: number, n: number): string {
  const first = ymd(year, month1, 1)
  const firstWd = weekday(first)
  const offset = (targetWeekday - firstWd + 7) % 7
  return addDays(first, offset + (n - 1) * 7)
}

function lastWeekdayOfMonth(year: number, month1: number, targetWeekday: number): string {
  const lastDay = new Date(Date.UTC(year, month1, 0)).getUTCDate()
  const last = ymd(year, month1, lastDay)
  const back = (weekday(last) - targetWeekday + 7) % 7
  return addDays(last, -back)
}

/** Weekend-observed shift for a fixed-date holiday: Sat → Fri, Sun → Mon. */
function observed(date: string): string {
  const wd = weekday(date)
  if (wd === 6) return addDays(date, -1)
  if (wd === 0) return addDays(date, 1)
  return date
}

function usFederalRaw(year: number): string[] {
  return [
    ymd(year, 1, 1), // New Year's Day
    nthWeekdayOfMonth(year, 1, 1, 3), // Martin Luther King Jr. Day
    nthWeekdayOfMonth(year, 2, 1, 3), // Washington's Birthday
    lastWeekdayOfMonth(year, 5, 1), // Memorial Day
    ymd(year, 6, 19), // Juneteenth
    ymd(year, 7, 4), // Independence Day
    nthWeekdayOfMonth(year, 9, 1, 1), // Labor Day
    nthWeekdayOfMonth(year, 10, 1, 2), // Columbus Day
    ymd(year, 11, 11), // Veterans Day
    nthWeekdayOfMonth(year, 11, 4, 4), // Thanksgiving
    ymd(year, 12, 25), // Christmas Day
  ]
}

/** California state holidays on top of the federal list (CalHR / Gov. Code § 6700). */
function caRaw(year: number): string[] {
  const thanksgiving = nthWeekdayOfMonth(year, 11, 4, 4)
  return [
    ...usFederalRaw(year),
    ymd(year, 3, 31), // Farmworkers Day (renamed from Cesar Chavez Day in March 2026)
    addDays(thanksgiving, 1), // Day after Thanksgiving
  ]
}

/**
 * Korean public holidays (관공서의 공휴일에 관한 규정, amended 2026-04-30).
 * Each list already contains the substitute holidays (대체공휴일), so they are dates that are
 * closed, not raw dates to shift.
 */
const KR_HOLIDAYS: Record<number, string[]> = {
  2024: [
    '2024-01-01',
    '2024-02-09', '2024-02-10', '2024-02-11', '2024-02-12', // 설 연휴 + 대체 (2/11 일)
    '2024-03-01',
    '2024-04-10', // 제22대 국회의원 선거일
    '2024-05-05', '2024-05-06', // 어린이날 (일) + 대체
    '2024-05-15', // 부처님오신날
    '2024-06-06',
    '2024-08-15',
    '2024-09-16', '2024-09-17', '2024-09-18', // 추석
    '2024-10-01', // 국군의 날 임시공휴일
    '2024-10-03',
    '2024-10-09',
    '2024-12-25',
  ],
  2025: [
    '2025-01-01',
    '2025-01-27', '2025-01-28', '2025-01-29', '2025-01-30', // 설 연휴 + 임시공휴일 (1/27)
    '2025-03-01', '2025-03-03', // 삼일절 (토) + 대체
    '2025-05-05', '2025-05-06', // 어린이날·부처님오신날 겹침 + 대체
    '2025-06-03', // 제21대 대통령 선거일
    '2025-06-06',
    '2025-08-15',
    '2025-10-03',
    '2025-10-05', '2025-10-06', '2025-10-07', '2025-10-08', // 추석 + 대체 (10/5 일)
    '2025-10-09',
    '2025-12-25',
  ],
  2026: [
    '2026-01-01',
    '2026-02-16', '2026-02-17', '2026-02-18', // 설 연휴
    '2026-03-01', '2026-03-02', // 삼일절 (일) + 대체
    '2026-05-01', // 노동절 — public holiday from 2026
    '2026-05-05',
    '2026-05-24', '2026-05-25', // 부처님오신날 (일) + 대체
    '2026-06-03', // 제9회 전국동시지방선거
    '2026-06-06',
    '2026-07-17', // 제헌절 — public holiday from 2026
    '2026-08-15', '2026-08-17', // 광복절 (토) + 대체
    '2026-09-24', '2026-09-25', '2026-09-26', // 추석
    '2026-10-03', '2026-10-05', // 개천절 (토) + 대체
    '2026-10-09',
    '2026-12-25',
  ],
  2027: [
    '2027-01-01',
    '2027-02-06', '2027-02-07', '2027-02-08', '2027-02-09', // 설 연휴 + 대체 (2/7 일)
    '2027-03-01',
    '2027-05-01', '2027-05-03', // 노동절 (토) + 대체
    '2027-05-05',
    '2027-05-13', // 부처님오신날
    '2027-06-06', // 현충일 (일) — no substitute
    '2027-07-17', '2027-07-19', // 제헌절 (토) + 대체
    '2027-08-15', '2027-08-16', // 광복절 (일) + 대체
    '2027-09-14', '2027-09-15', '2027-09-16', // 추석
    '2027-10-03', '2027-10-04', // 개천절 (일) + 대체
    '2027-10-09', '2027-10-11', // 한글날 (토) + 대체
    '2027-12-25', '2027-12-27', // 기독탄신일 (토) + 대체
  ],
  2028: [
    '2028-01-01',
    '2028-01-26', '2028-01-27', '2028-01-28', // 설 연휴
    '2028-03-01',
    '2028-04-12', // 제23대 국회의원 선거일 (2026-06-30 KASI calendar)
    '2028-05-01', // 노동절
    '2028-05-02', // 부처님오신날
    '2028-05-05',
    '2028-06-06',
    '2028-07-17', // 제헌절
    '2028-08-15',
    '2028-10-02', '2028-10-03', '2028-10-04', '2028-10-05', // 추석 + 대체 (10/3 개천절 겹침)
    '2028-10-09',
    '2028-12-25',
  ],
}

/** Anonymous Gregorian algorithm: Easter Sunday as an ISO date. */
export function easterSunday(year: number): string {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return toIso(new Date(Date.UTC(year, month - 1, day)))
}

function nextFreeWeekday(date: string, taken: Set<string>): string {
  let candidate = date
  while (taken.has(candidate) || weekday(candidate) === 0 || weekday(candidate) === 6) {
    candidate = addDays(candidate, 1)
  }
  return candidate
}

function ukRaw(year: number): string[] {
  const easter = easterSunday(year)
  const dates = new Set<string>()
  // New Year's Day: a weekend date is followed by the next free weekday (e.g. Mon 3 Jan 2028).
  const newYear = ymd(year, 1, 1)
  dates.add(newYear)
  if (weekday(newYear) === 0 || weekday(newYear) === 6) {
    dates.add(nextFreeWeekday(addDays(newYear, 1), new Set(dates)))
  }
  dates.add(addDays(easter, -2)) // Good Friday
  dates.add(addDays(easter, 1)) // Easter Monday
  dates.add(nthWeekdayOfMonth(year, 5, 1, 1)) // Early May bank holiday
  dates.add(lastWeekdayOfMonth(year, 5, 1)) // Spring bank holiday
  dates.add(lastWeekdayOfMonth(year, 8, 1)) // Summer bank holiday
  // Christmas Day and Boxing Day with substitutes that never collide
  const christmas = ymd(year, 12, 25)
  const boxing = ymd(year, 12, 26)
  const taken = new Set(dates)
  const addWithSub = (date: string) => {
    dates.add(date)
    taken.add(date)
    if (weekday(date) === 0 || weekday(date) === 6) {
      const sub = nextFreeWeekday(addDays(date, 1), taken)
      dates.add(sub)
      taken.add(sub)
    }
  }
  addWithSub(christmas)
  addWithSub(boxing)
  return [...dates]
}

function krRaw(year: number): string[] {
  const listed = KR_HOLIDAYS[year]
  if (listed) return listed
  // Outside 2024–2028: fixed national holidays only (no lunar dates, no substitutes).
  return [
    ymd(year, 1, 1),
    ymd(year, 3, 1),
    ymd(year, 5, 1),
    ymd(year, 5, 5),
    ymd(year, 6, 6),
    ymd(year, 7, 17),
    ymd(year, 8, 15),
    ymd(year, 10, 3),
    ymd(year, 10, 9),
    ymd(year, 12, 25),
  ]
}

type InternalRegion = HolidayRegion | 'CA'

function rawDates(region: InternalRegion, year: number): string[] {
  if (region === 'US') return usFederalRaw(year).map(observed)
  if (region === 'KR') return krRaw(year)
  if (region === 'UK') return ukRaw(year)
  if (region === 'CA') return caRaw(year).map(observed)
  return []
}

const cache = new Map<string, Set<string>>()

/** Holiday set (ISO dates) for a region and year. */
export function holidaysFor(region: HolidayRegion | 'CA', year: number): Set<string> {
  const key = `${region}:${year}`
  const hit = cache.get(key)
  if (hit) return hit
  if (region === 'NONE') {
    const empty = new Set<string>()
    cache.set(key, empty)
    return empty
  }
  const prefix = `${year}-`
  const set = new Set<string>()
  for (const y of [year - 1, year, year + 1]) {
    for (const d of rawDates(region, y)) {
      if (d.startsWith(prefix)) set.add(d)
    }
  }
  cache.set(key, set)
  return set
}

/** Years with a hand-checked Korean holiday list. */
export const KR_VERIFIED_YEARS = [2024, 2025, 2026, 2027, 2028] as const

export function isWeekend(iso: string): boolean {
  const wd = weekday(iso)
  return wd === 0 || wd === 6
}

export function isHoliday(iso: string, region: HolidayRegion): boolean {
  if (region === 'NONE') return false
  const year = Number(iso.slice(0, 4))
  return holidaysFor(region, year).has(iso)
}

export function isCaliforniaHoliday(iso: string): boolean {
  const year = Number(iso.slice(0, 4))
  return holidaysFor('CA', year).has(iso)
}

export function isBusinessDay(iso: string, region: HolidayRegion): boolean {
  return !isWeekend(iso) && !isHoliday(iso, region)
}

/** Why a date is not a business day, or null when it is one. */
export function nonBusinessReason(iso: string, region: HolidayRegion): 'weekend' | 'holiday' | null {
  if (isWeekend(iso)) return 'weekend'
  if (isHoliday(iso, region)) return 'holiday'
  return null
}

/** Move forward by n business days; the result is always a business day (when n ≥ 1). */
export function addBusinessDays(iso: string, n: number, region: HolidayRegion): string {
  let cursor = iso
  let remaining = Math.max(0, Math.trunc(n))
  while (remaining > 0) {
    cursor = addDays(cursor, 1)
    if (isBusinessDay(cursor, region)) remaining -= 1
  }
  return cursor
}

/** Move back by n business days. n = 0 returns the date unchanged. */
export function subtractBusinessDays(iso: string, n: number, region: HolidayRegion): string {
  let cursor = iso
  let remaining = Math.max(0, Math.trunc(n))
  while (remaining > 0) {
    cursor = addDays(cursor, -1)
    if (isBusinessDay(cursor, region)) remaining -= 1
  }
  return cursor
}

/** Roll a date back to the nearest business day on or before it. */
export function rollBackToBusinessDay(iso: string, region: HolidayRegion): string {
  let cursor = iso
  while (!isBusinessDay(cursor, region)) cursor = addDays(cursor, -1)
  return cursor
}
