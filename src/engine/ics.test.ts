import { describe, expect, it } from 'vitest'
import { computeDeadline } from './deadline'
import {
  buildCalendar,
  buildCalendarForContract,
  buildEventLines,
  escapeIcsText,
  foldIcsLine,
  icsDate,
  icsFileName,
  icsStamp,
} from './ics'
import { makeContract } from '../store/state'
import type { Contract } from './types'

const TODAY = '2026-12-26'
const NOW = '2026-12-26T08:30:00.000Z'

function contract(partial: Partial<Contract>): Contract {
  return makeContract(partial, TODAY)
}

describe('iCalendar export', () => {
  it('escapes text per RFC 5545', () => {
    expect(escapeIcsText('a,b;c\\d\ne')).toBe('a\\,b\\;c\\\\d\\ne')
  })

  it('folds long lines at 75 octets with a leading space', () => {
    const line = `DESCRIPTION:${'x'.repeat(200)}`
    const folded = foldIcsLine(line)
    const parts = folded.split('\r\n')
    expect(parts.length).toBeGreaterThan(2)
    for (const p of parts) expect(new TextEncoder().encode(p).length).toBeLessThanOrEqual(75)
    expect(parts.slice(1).every((p) => p.startsWith(' '))).toBe(true)
    expect(folded.replace(/\r\n /g, '')).toBe(line)
  })

  it('folds multibyte text without splitting a character', () => {
    const line = `SUMMARY:${'해지'.repeat(40)}`
    const folded = foldIcsLine(line)
    for (const p of folded.split('\r\n')) expect(new TextEncoder().encode(p).length).toBeLessThanOrEqual(75)
    expect(folded.replace(/\r\n /g, '')).toBe(line)
  })

  it('formats dates and UTC timestamps', () => {
    expect(icsDate('2026-12-28')).toBe('20261228')
    expect(icsStamp(NOW)).toBe('20261226T083000Z')
  })

  it('builds an all-day event with two alarms', () => {
    const c = contract({
      id: 'abc',
      name: 'Peak Fitness Club',
      firstRenewalDate: '2027-02-11',
      noticePeriodDays: 30,
      noticeMethod: 'certified',
      amount: 94,
      cancelUrl: 'https://peakfitness.example/cancel',
    })
    const r = computeDeadline(c, TODAY)
    const text = buildEventLines({ contract: c, window: r, stamp: '20261226T083000Z' }).join('\r\n')
    expect(text).toContain('BEGIN:VEVENT')
    expect(text).toContain('UID:postmarkgap-abc@postmarkgap.app')
    expect(text).toContain('DTSTAMP:20261226T083000Z')
    expect(text).toContain(`DTSTART;VALUE=DATE:${icsDate(r.submitByDate)}`)
    expect(text).toContain(`DTEND;VALUE=DATE:${icsDate('2027-01-06')}`) // day after 2027-01-05
    expect(text).toContain('SUMMARY:Plan to act by: Peak Fitness Club')
    expect(text).toContain('TRIGGER:-P6DT15H')
    expect(text).toContain('TRIGGER:-PT15H')
    expect(text).toContain('URL:https://peakfitness.example/cancel')
    expect(text.match(/BEGIN:VALARM/g)?.length).toBe(2)
  })

  it('skips the URL line when there is no cancel link', () => {
    const c = contract({ id: 'x', name: 'Gym', firstRenewalDate: '2027-02-11' })
    const r = computeDeadline(c, TODAY)
    const text = buildEventLines({ contract: c, window: r }).join('\r\n')
    expect(text).not.toContain('URL:')
  })

  it('builds a calendar with one event per active contract', () => {
    const a = contract({ id: 'a', name: 'Alpha', firstRenewalDate: '2027-02-11', noticePeriodDays: 30 })
    const b = contract({ id: 'b', name: 'Beta', firstRenewalDate: '2027-01-30', noticePeriodDays: 5 })
    const cancelled = contract({ id: 'z', name: 'Zeta', status: 'cancelled', firstRenewalDate: '2027-01-15' })
    const entries = [a, b, cancelled].map((c) => ({ contract: c, result: computeDeadline(c, TODAY) }))
    const ics = buildCalendar(entries, NOW)
    expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//PostmarkGap//PostmarkGap 2.0//EN')).toBe(true)
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
    expect(ics.match(/BEGIN:VEVENT/g)?.length).toBe(2)
    expect(ics).not.toContain('UID:postmarkgap-z@')
    expect(ics).not.toMatch(/[^\r]\n/) // every newline is CRLF
  })

  it('points a missed contract at its next window', () => {
    const c = contract({ id: 'm', name: 'City Gym', firstRenewalDate: '2026-12-30', noticePeriodDays: 30 })
    const r = computeDeadline(c, TODAY)
    expect(r.status).toBe('missed')
    const ics = buildCalendarForContract(c, r, NOW)
    expect(ics).toContain('UID:postmarkgap-m-next@postmarkgap.app')
    expect(ics).toContain('SUMMARY:Plan to act by: City Gym (next window)')
    expect(ics).toContain(`DTSTART;VALUE=DATE:${icsDate(r.nextWindow!.submitByDate)}`)
  })

  it('exports a single contract as a calendar', () => {
    const c = contract({ id: 's', name: 'Settle Studio', firstRenewalDate: '2027-01-25', noticePeriodDays: 14 })
    const r = computeDeadline(c, TODAY)
    const ics = buildCalendarForContract(c, r, NOW)
    expect(ics).toContain('BEGIN:VCALENDAR')
    expect(ics).toContain('END:VCALENDAR')
    expect(ics).toContain('UID:postmarkgap-s@postmarkgap.app')
  })

  it('points a post-renewal way out at its last day', () => {
    const c = contract({
      id: 'ny-gym',
      name: 'Example B · Gym membership',
      category: 'fitness',
      cycle: 'annual',
      firstRenewalDate: '2026-12-20',
      noticePeriodDays: 30,
      noticeMethod: 'mail',
      jurisdiction: 'US-NY',
    })
    const r = computeDeadline(c, TODAY)
    expect(r.secondChance[0].lastDay).toBe('2027-01-08')
    const ics = buildCalendarForContract(c, r, NOW)
    expect(ics).toContain('UID:postmarkgap-ny-gym-wayout@postmarkgap.app')
    expect(ics).toContain('SUMMARY:Way out ends: Example B · Gym membership')
    expect(ics).toContain(`DTSTART;VALUE=DATE:${icsDate('2027-01-08')}`)
  })

  it('slugifies file names', () => {
    expect(icsFileName('Peak Fitness Club')).toBe('postmarkgap-peak-fitness-club.ics')
    expect(icsFileName('  한글 & Co. ')).toBe('postmarkgap-co.ics')
    expect(icsFileName('')).toBe('postmarkgap-deadlines.ics')
  })
})
