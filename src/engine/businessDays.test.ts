import { describe, expect, it } from 'vitest'
import {
  addOpenDays,
  calendarFor,
  isOpenDay,
  nthOpenDayAfter,
  rollBackOpenDay,
  rollForwardOpenDay,
  subtractOpenDays,
} from './businessDays'

describe('per-statute business-day calendars', () => {
  it('FTC and California count Saturdays; Florida does not', () => {
    const federal = calendarFor('us-federal')
    const florida = calendarFor('us-florida')
    // Thursday 7 January 2027 signing, three business days (the trigger day is day 0)
    expect(nthOpenDayAfter('2027-01-07', 3, federal)).toBe('2027-01-11') // Fri, Sat, Mon
    expect(nthOpenDayAfter('2027-01-07', 3, florida)).toBe('2027-01-12') // Fri, Mon, Tue
  })

  it('California excludes state holidays such as Farmworkers Day (31 March)', () => {
    const ca = calendarFor('us-california')
    const federal = calendarFor('us-federal')
    expect(isOpenDay('2026-03-31', ca)).toBe(false) // Tuesday Farmworkers Day
    expect(isOpenDay('2026-03-31', federal)).toBe(true)
    expect(addOpenDays('2026-03-30', 3, ca)).toBe('2026-04-03') // skips 31 Mar
    expect(addOpenDays('2026-03-30', 3, federal)).toBe('2026-04-02')
  })

  it('Illinois counts every day (the safe reading)', () => {
    const il = calendarFor('il-open-days')
    expect(isOpenDay('2026-12-25', il)).toBe(true)
    expect(isOpenDay('2026-12-26', il)).toBe(true)
    expect(addOpenDays('2026-12-24', 3, il)).toBe('2026-12-27')
  })

  it('New York annual gym renewal: 15 business days after 4 January 2027 is 22 January', () => {
    const federal = calendarFor('us-federal')
    expect(nthOpenDayAfter('2027-01-04', 15, federal)).toBe('2027-01-22') // skips MLK Day 18 Jan
  })

  it('calendar-day rules treat weekends as open days', () => {
    const cal = calendarFor('calendar')
    expect(isOpenDay('2026-12-26', cal)).toBe(true) // Saturday
    expect(addOpenDays('2026-12-24', 3, cal)).toBe('2026-12-27')
  })

  it('rolls back and forward to open days and subtracts open days', () => {
    const federal = calendarFor('us-federal')
    // Sunday 10 Jan 2027 -> back to Sat 9 Jan (Saturday counts), forward to Mon 11 Jan
    expect(rollBackOpenDay('2027-01-10', federal)).toBe('2027-01-09')
    expect(rollForwardOpenDay('2027-01-10', federal)).toBe('2027-01-11')
    // Mon 11 Jan 2027 minus 3 open days: Sat 9 (1), Fri 8 (2), Thu 7 (3)
    expect(subtractOpenDays('2027-01-11', 3, federal)).toBe('2027-01-07')
  })
})
