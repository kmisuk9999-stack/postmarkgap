import { describe, expect, it } from 'vitest'
import {
  addCycle,
  addDays,
  addMonths,
  cyclesPerYear,
  daysInMonth,
  diffDays,
  isIsoDate,
  parseIso,
  toIso,
  weekday,
} from './dates'

describe('dates', () => {
  it('validates ISO dates strictly', () => {
    expect(isIsoDate('2026-12-26')).toBe(true)
    expect(isIsoDate('2026-02-29')).toBe(false)
    expect(isIsoDate('2028-02-29')).toBe(true)
    expect(isIsoDate('2026-13-01')).toBe(false)
    expect(isIsoDate('26-12-2026')).toBe(false)
  })

  it('round-trips through UTC midnight', () => {
    expect(toIso(parseIso('2026-12-26'))).toBe('2026-12-26')
  })

  it('adds days across month and year boundaries', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29')
  })

  it('counts whole calendar days', () => {
    expect(diffDays('2026-12-26', '2027-01-05')).toBe(10)
    expect(diffDays('2026-12-26', '2026-12-26')).toBe(0)
    expect(diffDays('2026-12-26', '2026-12-20')).toBe(-6)
  })

  it('reports weekdays with Sunday as 0', () => {
    expect(weekday('2026-12-26')).toBe(6) // Saturday
    expect(weekday('2026-12-27')).toBe(0) // Sunday
    expect(weekday('2026-12-28')).toBe(1) // Monday
  })

  it('clamps month arithmetic to the end of shorter months', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28')
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29')
    expect(addMonths('2026-12-15', 1)).toBe('2027-01-15')
    expect(addMonths('2026-03-31', -1)).toBe('2026-02-28')
    expect(daysInMonth(2026, 2)).toBe(28)
    expect(daysInMonth(2028, 2)).toBe(29)
  })

  it('adds billing cycles', () => {
    expect(addCycle('2026-12-26', 'weekly')).toBe('2027-01-02')
    expect(addCycle('2026-12-26', 'monthly')).toBe('2027-01-26')
    expect(addCycle('2026-12-26', 'quarterly')).toBe('2027-03-26')
    expect(addCycle('2026-12-26', 'semiannual')).toBe('2027-06-26')
    expect(addCycle('2026-12-26', 'annual')).toBe('2027-12-26')
    expect(addCycle('2026-12-26', 'monthly', 3)).toBe('2027-03-26')
  })

  it('knows cycles per year', () => {
    expect(cyclesPerYear('weekly')).toBe(52)
    expect(cyclesPerYear('monthly')).toBe(12)
    expect(cyclesPerYear('quarterly')).toBe(4)
    expect(cyclesPerYear('semiannual')).toBe(2)
    expect(cyclesPerYear('annual')).toBe(1)
  })
})
