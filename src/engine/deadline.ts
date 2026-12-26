// The deadline engine. One idea drives all of it:
//
//   plan-by date = renewal date − notice period − transit time, then back to a business day.
//
// The transit time and the business-day roll only exist for channels that need a person or a
// mailbox. An online cancel can be done at 23:50 on a Sunday, so its deadline is never rolled.

import { addCycle, addDays, cyclesPerYear, diffDays } from './dates'
import { addOpenDays, calendarFor } from './businessDays'
import { holidayRegion, isHoliday, isWeekend, rollBackToBusinessDay } from './holidays'
import { coolingOffRulesFor } from './rules'
import { lastRenewalBefore, secondChancesForContract } from './secondChance'
import { formatDate, formatMoney, CYCLE_LABEL, METHOD_LABEL, formatWeekday } from './format'
import type {
  Contract,
  CoolingOffResult,
  DeadlineResult,
  DeadlineStatus,
  NoticeMethod,
  Window,
} from './types'

export interface MethodRule {
  buffer: number
  /** The notice has to land on a business day (someone has to be there to receive it). */
  businessDaysOnly: boolean
  hint: string
}

export const METHOD_RULES: Record<NoticeMethod, MethodRule> = {
  online: { buffer: 0, businessDaysOnly: false, hint: 'Instant: no transit time and no business-day rule.' },
  email: { buffer: 0, businessDaysOnly: false, hint: 'Counted on the day you send it.' },
  phone: { buffer: 0, businessDaysOnly: true, hint: 'Call during their office hours.' },
  'in-person': { buffer: 0, businessDaysOnly: true, hint: 'Visit during opening hours.' },
  mail: { buffer: 3, businessDaysOnly: true, hint: 'Allow 3 business days in the post.' },
  certified: { buffer: 5, businessDaysOnly: true, hint: 'Allow 5 business days in the post, with a signed receipt.' },
}

export const WATCH_DAYS = 30
export const URGENT_DAYS = 7

export function statusForDays(daysLeft: number): DeadlineStatus {
  if (daysLeft < 0) return 'missed'
  if (daysLeft === 0) return 'today'
  if (daysLeft <= URGENT_DAYS) return 'urgent'
  if (daysLeft <= WATCH_DAYS) return 'watch'
  return 'safe'
}

/** The notice period actually used: a free trial converts on its end date, so plan to act by the day before. */
export function effectiveNoticeDays(contract: Pick<Contract, 'noticePeriodDays' | 'isTrial'>): number {
  return contract.isTrial ? Math.max(contract.noticePeriodDays, 1) : Math.max(0, contract.noticePeriodDays)
}

/**
 * The next renewal date strictly after today. Contracts the user has already let roll are
 * projected forward cycle by cycle (a renewal that falls today has already billed).
 */
export function projectRenewal(
  firstRenewalDate: string,
  cycle: Contract['cycle'],
  autoRenew: boolean,
  today: string,
): { renewalDate: string; cyclesRolled: number } {
  if (!autoRenew) return { renewalDate: firstRenewalDate, cyclesRolled: 0 }
  let renewal = firstRenewalDate
  let cyclesRolled = 0
  // Guard against pathological input (a renewal in 1900) while covering decades of back-fill.
  while (renewal <= today && cyclesRolled < 2000) {
    renewal = addCycle(renewal, cycle)
    cyclesRolled += 1
  }
  return { renewalDate: renewal, cyclesRolled }
}

export interface RawWindow {
  renewalDate: string
  receiptByDate: string
  /** The business day the notice must actually arrive by (equals receiptByDate for instant channels). */
  arrivalByDate: string
  submitByDate: string
  bufferBusinessDays: number
  rolled: boolean
}

/** The pure date arithmetic for one renewal date. */
export function computeWindow(contract: Contract, renewalDate: string): RawWindow {
  const region = holidayRegion(contract.jurisdiction)
  const method = METHOD_RULES[contract.noticeMethod]
  const noticeDays = effectiveNoticeDays(contract)
  const receiptByDate = addDays(renewalDate, -noticeDays)

  let arrivalByDate = receiptByDate
  let rolled = false
  if (method.businessDaysOnly) {
    const rolledDate = rollBackToBusinessDay(receiptByDate, region)
    rolled = rolledDate !== receiptByDate
    arrivalByDate = rolledDate
  }

  const submitByDate =
    method.buffer > 0 ? subtractBusinessDaysSafe(arrivalByDate, method.buffer, region) : arrivalByDate

  return {
    renewalDate,
    receiptByDate,
    arrivalByDate,
    submitByDate,
    bufferBusinessDays: method.buffer,
    rolled,
  }
}

function subtractBusinessDaysSafe(iso: string, n: number, region: ReturnType<typeof holidayRegion>): string {
  let cursor = iso
  let remaining = n
  while (remaining > 0) {
    cursor = addDays(cursor, -1)
    if (!isWeekend(cursor) && !isHoliday(cursor, region)) remaining -= 1
  }
  return cursor
}

function toWindow(raw: RawWindow, today: string): Window {
  return {
    renewalDate: raw.renewalDate,
    receiptByDate: raw.receiptByDate,
    submitByDate: raw.submitByDate,
    daysLeft: diffDays(today, raw.submitByDate),
  }
}

/** Does the contract's cooling-off window still cover today? Returns the most generous active rule. */
export function computeCoolingOff(contract: Contract, today: string): CoolingOffResult | null {
  const rules = coolingOffRulesFor(contract.jurisdiction, contract.category, contract.channel)
  let best: CoolingOffResult | null = null
  for (const rule of rules) {
    // Each statute has its own definition of a business day (see businessDays.ts).
    const cal = calendarFor(rule.calendar)
    let start = contract.startDate
    if (rule.anchor === 'after-first-business-day') {
      start = addOpenDays(contract.startDate, 1, cal)
    }
    const endsOn = rule.unit === 'business' ? addOpenDays(start, rule.days, cal) : addDays(start, rule.days)
    const daysLeft = diffDays(today, endsOn)
    if (daysLeft < 0) continue
    if (!best || endsOn > best.endsOn) {
      best = {
        ruleId: rule.id,
        title: rule.title,
        statute: rule.statute,
        url: rule.url,
        endsOn,
        daysLeft,
        active: true,
      }
    }
  }
  return best
}

function describeNonBusiness(iso: string, region: ReturnType<typeof holidayRegion>): string {
  if (isWeekend(iso)) return formatWeekday(iso)
  if (isHoliday(iso, region)) return 'a public holiday'
  return 'a business day'
}

export function computeDeadline(contract: Contract, today: string): DeadlineResult {
  const region = holidayRegion(contract.jurisdiction)
  const { renewalDate, cyclesRolled } = projectRenewal(
    contract.firstRenewalDate,
    contract.cycle,
    contract.autoRenew,
    today,
  )
  const raw = computeWindow(contract, renewalDate)
  const daysLeft = diffDays(today, raw.submitByDate)
  const status = statusForDays(daysLeft)
  const ended = !contract.autoRenew && renewalDate < today

  let nextWindow: Window | null = null
  if (status === 'missed' && contract.autoRenew) {
    const next = addCycle(renewalDate, contract.cycle)
    nextWindow = toWindow(computeWindow(contract, next), today)
  }

  const amount = Number.isFinite(contract.amount) ? contract.amount : 0
  const money = formatMoney(amount, contract.currency)
  const cycleWord = CYCLE_LABEL[contract.cycle]
  const method = METHOD_RULES[contract.noticeMethod]

  const explain: string[] = []
  explain.push(
    contract.isTrial
      ? `The free trial converts to a paid plan on ${formatDate(renewalDate)} (${money} every ${cycleWord}). Trials bill at the start of the end date, so plan to act by the day before.`
      : contract.autoRenew
        ? `Next renewal: ${formatDate(renewalDate)}${cyclesRolled > 0 ? ` (the ${cyclesRolled === 1 ? 'previous' : `last ${cyclesRolled}`} renewal dates were already past, so PostmarkGap rolled the schedule forward)` : ''}, ${money} every ${cycleWord}.`
        : `This agreement ends on ${formatDate(renewalDate)} and does not auto-renew.`,
  )
  const noticeDays = effectiveNoticeDays(contract)
  explain.push(
    noticeDays > 0
      ? `Notice period ${noticeDays} ${noticeDays === 1 ? 'day' : 'days'} back from the renewal, so the notice must arrive by ${formatDate(raw.receiptByDate)}.`
      : `No notice period in the contract, so the notice can arrive on ${formatDate(raw.receiptByDate)}, the renewal day itself.`,
  )
  if (raw.rolled) {
    explain.push(
      `${formatDate(raw.receiptByDate)} falls on ${describeNonBusiness(raw.receiptByDate, region)}, so the notice has to land earlier, on ${formatDate(raw.arrivalByDate)}.`,
    )
  }
  if (method.buffer > 0) {
    explain.push(
      `${METHOD_LABEL[contract.noticeMethod]} adds ${method.buffer} business days in transit, so plan to act by ${formatDate(raw.submitByDate)}.`,
    )
  } else if (method.businessDaysOnly) {
    explain.push(
      `${METHOD_LABEL[contract.noticeMethod]} has to reach someone during business hours, so plan to act by ${formatDate(raw.submitByDate)}.`,
    )
  } else {
    explain.push(
      `${METHOD_LABEL[contract.noticeMethod]} arrives the moment you send it, so you can still do it on ${formatDate(raw.submitByDate)}, any hour of the day.`,
    )
  }
  if (status === 'missed') {
    if (nextWindow) {
      explain.push(
        contract.autoRenew
          ? `That date has passed. The next usable window is for the renewal on ${formatDate(nextWindow.renewalDate)}: plan to act by ${formatDate(nextWindow.submitByDate)}.`
          : `That date has passed and this agreement does not renew.`,
      )
    }
  }

  const coolingOff = computeCoolingOff(contract, today)
  const lastRenewalDate = contract.autoRenew
    ? lastRenewalBefore(contract.firstRenewalDate, contract.cycle, today)
    : null
  const secondChance = secondChancesForContract(contract, { lastRenewalDate }, today)

  return {
    renewalDate,
    receiptByDate: raw.receiptByDate,
    arrivalByDate: raw.arrivalByDate,
    submitByDate: raw.submitByDate,
    daysLeft,
    status,
    bufferBusinessDays: raw.bufferBusinessDays,
    rolled: raw.rolled,
    rolledFrom: raw.rolled ? raw.receiptByDate : null,
    cyclesRolled,
    atRiskAmount: amount,
    annualCost: Math.round(amount * cyclesPerYear(contract.cycle) * 100) / 100,
    nextWindow,
    ended,
    coolingOff,
    lastRenewalDate,
    secondChance,
    explain,
  }
}

export type SortableResult = DeadlineResult

/**
 * A way out is worth leading with when the current window has already been missed (any second
 * chance counts) or when a dated post-renewal window is open right now.
 */
export function hasWayOut(result: Pick<DeadlineResult, 'status' | 'secondChance'>): boolean {
  if (result.status === 'missed') return result.secondChance.length > 0
  return result.secondChance.some((c) => c.daysLeft !== null)
}

function earliestWayOutDays(result: DeadlineResult): number {
  let best = Number.MAX_SAFE_INTEGER
  for (const c of result.secondChance) {
    if (c.daysLeft !== null && c.daysLeft < best) best = c.daysLeft
  }
  return best
}

/**
 * Order the board: a renewal window that is still open after a renewal goes first (it is the
 * most time-sensitive thing on the board), then today, urgent, watch, safe, and finally missed
 * contracts with no way out.
 */
export function sortResults<T extends { id: string; name: string }>(items: { contract: T; result: DeadlineResult }[]): {
  contract: T
  result: DeadlineResult
}[] {
  const rank: Record<DeadlineStatus, number> = { today: 0, urgent: 1, watch: 2, safe: 3, missed: 4 }
  return [...items].sort((a, b) => {
    const aw = hasWayOut(a.result)
    const bw = hasWayOut(b.result)
    if (aw !== bw) return aw ? -1 : 1
    if (aw && bw) {
      const an = earliestWayOutDays(a.result)
      const bn = earliestWayOutDays(b.result)
      if (an !== bn) return an - bn
      return a.contract.name.localeCompare(b.contract.name)
    }
    const r = rank[a.result.status] - rank[b.result.status]
    if (r !== 0) return r
    if (a.result.status === 'missed') {
      const an = a.result.nextWindow?.daysLeft ?? Number.MAX_SAFE_INTEGER
      const bn = b.result.nextWindow?.daysLeft ?? Number.MAX_SAFE_INTEGER
      if (an !== bn) return an - bn
      return a.contract.name.localeCompare(b.contract.name)
    }
    if (a.result.daysLeft !== b.result.daysLeft) return a.result.daysLeft - b.result.daysLeft
    return a.contract.name.localeCompare(b.contract.name)
  })
}

/** The five ways to send a notice that the comparison strip shows, in order. */
export const CHANNEL_METHODS: NoticeMethod[] = ['online', 'email', 'phone', 'in-person', 'mail']

export interface ChannelOption {
  method: NoticeMethod
  label: string
  submitByDate: string
  daysLeft: number
  status: DeadlineStatus
  /** Whole days this channel is earlier than sending online (0 for online, positive for slower channels). */
  daysEarlier: number
  hint: string
}

/**
 * The same contract, five deadlines. Online is the baseline; post loses weekends and transit
 * days. Instant channels (online, email) can be used on any day, so their date is never rolled.
 */
export function channelComparison(contract: Contract, today: string): ChannelOption[] {
  const online = computeDeadline({ ...contract, noticeMethod: 'online' }, today)
  return CHANNEL_METHODS.map((method) => {
    const r = method === 'online' ? online : computeDeadline({ ...contract, noticeMethod: method }, today)
    return {
      method,
      label: METHOD_LABEL[method],
      submitByDate: r.submitByDate,
      daysLeft: r.daysLeft,
      status: r.status,
      daysEarlier: diffDays(r.submitByDate, online.submitByDate),
      hint: METHOD_RULES[method].hint,
    }
  })
}
