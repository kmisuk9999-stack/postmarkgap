import { describe, expect, it } from 'vitest'
import {
  addBusinessDays,
  easterSunday,
  holidayRegion,
  holidaysFor,
  isBusinessDay,
  isCaliforniaHoliday,
  isHoliday,
  nonBusinessReason,
  rollBackToBusinessDay,
  subtractBusinessDays,
} from './holidays'

describe('holidays', () => {
  it('maps app regions to holiday calendars', () => {
    expect(holidayRegion('US')).toBe('US')
    expect(holidayRegion('US-CA')).toBe('US')
    expect(holidayRegion('KR')).toBe('KR')
    expect(holidayRegion('UK')).toBe('UK')
    expect(holidayRegion('EU')).toBe('NONE')
    expect(holidayRegion('OTHER')).toBe('NONE')
  })

  it('computes US federal holidays for 2026', () => {
    const h = holidaysFor('US', 2026)
    expect(h.has('2026-01-01')).toBe(true) // New Year's Day (Thu)
    expect(h.has('2026-01-19')).toBe(true) // MLK Day
    expect(h.has('2026-02-16')).toBe(true) // Washington's Birthday
    expect(h.has('2026-05-25')).toBe(true) // Memorial Day
    expect(h.has('2026-06-19')).toBe(true) // Juneteenth (Fri)
    expect(h.has('2026-07-03')).toBe(true) // Independence Day observed (Jul 4 is Sat)
    expect(h.has('2026-07-04')).toBe(false)
    expect(h.has('2026-09-07')).toBe(true) // Labor Day
    expect(h.has('2026-10-12')).toBe(true) // Columbus Day
    expect(h.has('2026-11-11')).toBe(true) // Veterans Day
    expect(h.has('2026-11-26')).toBe(true) // Thanksgiving
    expect(h.has('2026-12-25')).toBe(true) // Christmas
    expect(h.size).toBe(11)
  })

  it('observes a Saturday New Year on the previous 31 December', () => {
    expect(isHoliday('2027-12-31', 'US')).toBe(true) // Jan 1 2028 is a Saturday
    expect(isHoliday('2028-01-01', 'US')).toBe(false) // the observed day moved to 2027
    expect(isHoliday('2027-01-01', 'US')).toBe(true) // New Year's Day 2027 itself (a Friday)
  })

  it('adds California state holidays for the California rule', () => {
    expect(isCaliforniaHoliday('2026-03-31')).toBe(true) // Farmworkers Day
    expect(isCaliforniaHoliday('2026-11-27')).toBe(true) // Day after Thanksgiving
    expect(isCaliforniaHoliday('2026-07-03')).toBe(true) // federal observed day too
    expect(isHoliday('2026-03-31', 'US')).toBe(false) // not a federal holiday
  })

  it('treats EU and OTHER as weekends only', () => {
    expect(isHoliday('2026-12-25', 'NONE')).toBe(false)
    expect(isBusinessDay('2026-12-25', 'NONE')).toBe(true) // Friday
    expect(isBusinessDay('2026-12-26', 'NONE')).toBe(false) // Saturday
  })

  it('knows the 2026 Korean holidays including Labour Day and Constitution Day', () => {
    expect(isHoliday('2026-02-16', 'KR')).toBe(true) // Seollal eve
    expect(isHoliday('2026-05-01', 'KR')).toBe(true) // 노동절 — public holiday from 2026
    expect(isHoliday('2026-07-17', 'KR')).toBe(true) // 제헌절 — public holiday from 2026
    expect(isHoliday('2026-03-01', 'KR')).toBe(true) // 삼일절 (Sunday)
    expect(isHoliday('2026-03-02', 'KR')).toBe(true) // substitute for 삼일절
    expect(isHoliday('2026-05-24', 'KR')).toBe(true) // 부처님오신날 (Sunday)
    expect(isHoliday('2026-05-25', 'KR')).toBe(true) // substitute
    expect(isHoliday('2026-06-03', 'KR')).toBe(true) // nationwide local election day
    expect(isHoliday('2026-08-17', 'KR')).toBe(true) // 광복절 substitute (Sat 15th)
    expect(isHoliday('2026-09-25', 'KR')).toBe(true) // Chuseok
    expect(isHoliday('2026-10-05', 'KR')).toBe(true) // 개천절 substitute (Sat 3rd)
    expect(isHoliday('2026-10-09', 'KR')).toBe(true) // Hangul Day
  })

  it('knows the 2027 Korean substitute holidays', () => {
    expect(isHoliday('2027-02-09', 'KR')).toBe(true) // 설날 substitute (Sun 7th)
    expect(isHoliday('2027-05-03', 'KR')).toBe(true) // 노동절 substitute (Sat 1st)
    expect(isHoliday('2027-07-19', 'KR')).toBe(true) // 제헌절 substitute (Sat 17th)
    expect(isHoliday('2027-08-16', 'KR')).toBe(true) // 광복절 substitute (Sun 15th)
    expect(isHoliday('2027-10-04', 'KR')).toBe(true) // 개천절 substitute (Sun 3rd)
    expect(isHoliday('2027-10-11', 'KR')).toBe(true) // 한글날 substitute (Sat 9th)
    expect(isHoliday('2027-12-27', 'KR')).toBe(true) // 성탄절 substitute (Sat 25th)
    // 현충일 2027 is a Sunday but has no substitute day
    expect(isHoliday('2027-06-07', 'KR')).toBe(false)
  })

  it('computes Easter and UK bank holidays with substitutes', () => {
    expect(easterSunday(2026)).toBe('2026-04-05')
    expect(easterSunday(2027)).toBe('2027-03-28')
    const uk2026 = holidaysFor('UK', 2026)
    expect(uk2026.has('2026-01-01')).toBe(true)
    expect(uk2026.has('2026-04-03')).toBe(true) // Good Friday
    expect(uk2026.has('2026-04-06')).toBe(true) // Easter Monday
    expect(uk2026.has('2026-05-04')).toBe(true) // Early May
    expect(uk2026.has('2026-05-25')).toBe(true) // Spring
    expect(uk2026.has('2026-08-31')).toBe(true) // Summer
    expect(uk2026.has('2026-12-25')).toBe(true)
    expect(uk2026.has('2026-12-28')).toBe(true) // Boxing Day (Sat 26th) → Mon 28th
    const uk2027 = holidaysFor('UK', 2027)
    expect(uk2027.has('2027-03-26')).toBe(true) // Good Friday
    expect(uk2027.has('2027-03-29')).toBe(true) // Easter Monday
    expect(uk2027.has('2027-12-27')).toBe(true) // Christmas substitute
    expect(uk2027.has('2027-12-28')).toBe(true) // Boxing substitute
    const uk2028 = holidaysFor('UK', 2028)
    expect(uk2028.has('2028-01-03')).toBe(true) // New Year substitute (Sat 1 Jan)
    // 2021: Christmas Sat 25, Boxing Sun 26 → Mon 27 and Tue 28
    const uk2021 = holidaysFor('UK', 2021)
    expect(uk2021.has('2021-12-27')).toBe(true)
    expect(uk2021.has('2021-12-28')).toBe(true)
  })

  it('explains why a date is not a business day', () => {
    expect(nonBusinessReason('2026-12-26', 'US')).toBe('weekend')
    expect(nonBusinessReason('2026-12-25', 'US')).toBe('holiday')
    expect(nonBusinessReason('2026-12-24', 'US')).toBeNull()
  })

  it('adds business days across weekends and holidays', () => {
    // Thu Dec 24 2026 + 1 business day: Dec 25 (holiday) and 26–27 (weekend) → Mon Dec 28
    expect(addBusinessDays('2026-12-24', 1, 'US')).toBe('2026-12-28')
    expect(addBusinessDays('2026-12-21', 5, 'US')).toBe('2026-12-29')
    expect(addBusinessDays('2026-12-28', 0, 'US')).toBe('2026-12-28')
  })

  it('subtracts business days across weekends and holidays', () => {
    // Mon Dec 28 2026 − 1 business day → Thu Dec 24 (Dec 25 holiday)
    expect(subtractBusinessDays('2026-12-28', 1, 'US')).toBe('2026-12-24')
    expect(subtractBusinessDays('2027-01-15', 5, 'US')).toBe('2027-01-08')
  })

  it('rolls back to the previous business day', () => {
    expect(rollBackToBusinessDay('2026-12-26', 'US')).toBe('2026-12-24')
    expect(rollBackToBusinessDay('2026-12-28', 'US')).toBe('2026-12-28')
    expect(rollBackToBusinessDay('2027-01-02', 'NONE')).toBe('2027-01-01')
  })
})
