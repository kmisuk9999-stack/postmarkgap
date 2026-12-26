// iCalendar (RFC 5545) export: one all-day event per cancellation deadline, with 7-day and
// 1-day alarms that fire at 9:00 (an alarm of -P1D on an all-day event would fire at midnight).
// When a post-renewal window is still open, the event points at the last day of that window.
// The output opens in Apple Calendar, Google Calendar, Outlook and every other calendar that
// imports .ics files.

import { addDays } from './dates'
import { hasWayOut } from './deadline'
import { formatMoney, CYCLE_LABEL, METHOD_LABEL } from './format'
import type { Contract, DeadlineResult, Window } from './types'

export function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n')
}

function utf8Length(ch: string): number {
  const code = ch.codePointAt(0) ?? 0
  if (code <= 0x7f) return 1
  if (code <= 0x7ff) return 2
  if (code <= 0xffff) return 3
  return 4
}

/** Fold a content line at 75 octets, continuing with a leading space (RFC 5545 §3.1). */
export function foldIcsLine(line: string): string {
  const chars = [...line]
  const chunks: string[] = []
  let current = ''
  let bytes = 0
  let limit = 75
  for (const ch of chars) {
    const size = utf8Length(ch)
    if (bytes + size > limit && current.length > 0) {
      chunks.push(current)
      current = ''
      bytes = 0
      limit = 74 // continuation lines start with a space, so they hold 74 octets of content
    }
    current += ch
    bytes += size
  }
  chunks.push(current)
  return chunks.join('\r\n ')
}

export function icsDate(iso: string): string {
  return iso.replace(/-/g, '')
}

export function icsStamp(date: Date | string = new Date()): string {
  const d = typeof date === 'string' ? new Date(date) : date
  const pad = (n: number) => String(n).padStart(2, '0')
  return (
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`
  )
}

export interface IcsEventInput {
  contract: Contract
  /** The window the event should point at (the next window when the current one is missed). */
  window: Pick<Window, 'renewalDate' | 'submitByDate' | 'daysLeft'>
  /** Use the normal UID, or a -next suffix for the next cycle after a missed deadline. */
  next?: boolean
  /** True when the event marks the last day of a post-renewal window rather than a send date. */
  wayout?: boolean
  stamp?: string
}

export function buildEventLines(input: IcsEventInput): string[] {
  const { contract, window } = input
  const stamp = input.stamp ?? icsStamp()
  const suffix = input.wayout ? '-wayout' : input.next ? '-next' : ''
  const uid = `postmarkgap-${contract.id}${suffix}@postmarkgap.app`
  const start = icsDate(window.submitByDate)
  const end = icsDate(addDays(window.submitByDate, 1))
  const money = formatMoney(contract.amount, contract.currency)
  const summary = input.wayout
    ? `Way out ends: ${contract.name}`
    : input.next
      ? `Plan to act by: ${contract.name} (next window)`
      : `Plan to act by: ${contract.name}`
  const description = input.wayout
    ? [
        `Last day to use the post-renewal window for ${contract.name} (${money} / ${CYCLE_LABEL[contract.cycle]}).`,
        'Check the rule against your contract before relying on it.',
        contract.cancelUrl ? `Cancel here: ${contract.cancelUrl}` : '',
        contract.accountRef ? `Account: ${contract.accountRef}` : '',
        'Planned with PostmarkGap. Not legal advice.',
      ]
        .filter(Boolean)
        .join('\n')
    : [
        `${contract.name} renews on ${window.renewalDate} for ${money} / ${CYCLE_LABEL[contract.cycle]}.`,
        `Plan to act by: send the ${METHOD_LABEL[contract.noticeMethod].toLowerCase()} notice by ${window.submitByDate}.`,
        contract.cancelUrl ? `Cancel here: ${contract.cancelUrl}` : '',
        contract.accountRef ? `Account: ${contract.accountRef}` : '',
        'Planned with PostmarkGap. Not legal advice.',
      ]
        .filter(Boolean)
        .join('\n')

  const lines = [
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${start}`,
    `DTEND;VALUE=DATE:${end}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    'CATEGORIES:CANCELLATION',
    'TRANSP:TRANSPARENT',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(`Act on ${contract.name} today`)}`,
    'TRIGGER:-PT15H',
    'END:VALARM',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(`One week to act on ${contract.name}`)}`,
    'TRIGGER:-P6DT15H',
    'END:VALARM',
    'END:VEVENT',
  ]
  if (contract.cancelUrl && /^https?:\/\//i.test(contract.cancelUrl)) {
    lines.splice(7, 0, `URL:${contract.cancelUrl}`)
  }
  return lines
}

function eventBlock(input: IcsEventInput): string {
  return buildEventLines(input)
    .map(foldIcsLine)
    .join('\r\n')
}

function datedWayOut(result: DeadlineResult) {
  if (!hasWayOut(result)) return null
  return result.secondChance.find((c) => c.lastDay !== null) ?? null
}

function eventFor(contract: Contract, result: DeadlineResult, stamp: string): string | null {
  const wayout = datedWayOut(result)
  if (wayout && wayout.lastDay) {
    return eventBlock({
      contract,
      window: { renewalDate: result.lastRenewalDate ?? result.renewalDate, submitByDate: wayout.lastDay, daysLeft: wayout.daysLeft ?? 0 },
      wayout: true,
      stamp,
    })
  }
  if (result.status === 'missed') {
    if (result.nextWindow) return eventBlock({ contract, window: result.nextWindow, next: true, stamp })
    return null
  }
  return eventBlock({ contract, window: result, stamp })
}

/** One .ics calendar holding every active contract's deadline. */
export function buildCalendar(entries: { contract: Contract; result: DeadlineResult }[], now: Date | string = new Date()): string {
  const stamp = icsStamp(now)
  const events: string[] = []
  for (const { contract, result } of entries) {
    if (contract.status !== 'active') continue
    const block = eventFor(contract, result, stamp)
    if (block) events.push(block)
  }
  const head = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//PostmarkGap//PostmarkGap 2.0//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:PostmarkGap: plan to act by',
    'X-WR-CALDESC:The day to act before each subscription, membership and auto-renewing contract renews.',
  ]
  return [...head, ...events, 'END:VCALENDAR', ''].join('\r\n').replace(/\r\n\r\n$/, '\r\n')
}

/** The .ics calendar for a single contract (missed contracts get their next window). */
export function buildCalendarForContract(contract: Contract, result: DeadlineResult, now: Date | string = new Date()): string {
  const stamp = icsStamp(now)
  const lines: string[] = []
  const block = eventFor(contract, result, stamp)
  if (block) lines.push(block)
  const head = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//PostmarkGap//PostmarkGap 2.0//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ]
  return [...head, ...lines, 'END:VCALENDAR', ''].join('\r\n').replace(/\r\n\r\n$/, '\r\n')
}

export function icsFileName(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `postmarkgap-${slug || 'deadlines'}.ics`
}
