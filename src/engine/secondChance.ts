// Second chance: what you can still do after the renewal has already happened.
//
// Every other step in the engine works back from the next renewal date. This file handles the
// other direction: the renewal went through, the contractual deadline is gone, and a public rule
// may still open a window to get out. Three rules are modelled, each with its source:
//
//   1. New York health clubs — 15 business days after an annual renewal (3 after a monthly one).
//      GBL § 624(4)(b)–(d). New York does not define "business day" in the section, so we count
//      Saturdays and federal holidays are excluded: the earlier date wins.
//   2. UK subscription contracts — a 14-day renewal cooling-off period after a trial turns paid
//      or an annual (12-month-or-longer) term renews. DMCCA 2024 s.265; the rules apply to
//      contracts entered into on or after 1 January 2027 (SI 2026/1275). Shown one day early.
//   3. South Korea — a continuing contract (gym, membership) can generally be ended mid-term
//      with a capped exit fee: 방문판매 등에 관한 법률 제31조·제32조. No fixed end date.

import { addCycle, addDays, diffDays } from './dates'
import { calendarFor, nthOpenDayAfter } from './businessDays'
import type { Category, Contract, Cycle, DeadlineResult, Region, SecondChance } from './types'

export interface SecondChanceInput {
  region: Region
  category: Category
  cycle: Cycle
  /** The day the agreement was entered into (YYYY-MM-DD), or null when unknown. */
  signedOn: string | null
  /** The renewal that has just taken effect, or null when none has happened yet. */
  lastRenewedOn: string | null
  /** True when this was a free or discounted trial that turned into a paid plan. */
  wasTrialConversion: boolean
}

export interface SecondChanceRuleInfo {
  ruleId: string
  title: string
  statute: string
  url: string
  summary: string
}

export const SECOND_CHANCE_RULES: SecondChanceRuleInfo[] = [
  {
    ruleId: 'us-ny-gym-renewal',
    title: 'New York health club renewal window',
    statute: 'N.Y. Gen. Bus. Law § 624(4)(b)–(d)',
    url: 'https://www.nysenate.gov/legislation/laws/GBS/624',
    summary:
      'After a health club contract renews, a member may ask to cancel within 15 business days of an annual renewal (3 business days of a monthly renewal). The club must accept notice by website, email, phone, mail or in person.',
  },
  {
    ruleId: 'uk-dmcc-renewal',
    title: 'UK renewal cooling-off period',
    statute: 'DMCCA 2024 s.265 · SI 2026/1275',
    url: 'https://www.legislation.gov.uk/uksi/2026/1275/made',
    summary:
      'For subscription contracts entered into on or after 1 January 2027, a 14-day cooling-off period starts when a trial turns paid or a contract renews onto a term of 12 months or more.',
  },
  {
    ruleId: 'kr-continuing-contract',
    title: 'Korean continuing-contract exit',
    statute: '방문판매 등에 관한 법률 제31조·제32조',
    url: 'https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EB%B0%A9%EB%AC%B8%ED%8C%90%EB%A7%A4%20%EB%93%B1%EC%97%90%20%EA%B4%80%ED%95%9C%20%EB%B2%95%EB%A5%A0',
    summary:
      'A continuing contract (such as a gym or membership paid for a month or more) can generally be ended mid-term even with a refund limit or exit fee. A penalty capped by law may apply.',
  },
]

export function secondChanceRuleById(id: string): SecondChanceRuleInfo | undefined {
  return SECOND_CHANCE_RULES.find((r) => r.ruleId === id)
}

/** The most recent scheduled renewal on or before `today`, or null when none has happened yet. */
export function lastRenewalBefore(firstRenewalDate: string, cycle: Cycle, today: string): string | null {
  if (firstRenewalDate > today) return null
  // Always count from the original anchor so month-end clamping never drifts (Jan 31 → Feb 28 → Mar 31).
  let last = firstRenewalDate
  for (let n = 1; n < 5000; n += 1) {
    const next = addCycle(firstRenewalDate, cycle, n)
    if (next > today) break
    last = next
  }
  return last
}

export function secondChancesFor(input: SecondChanceInput, today: string): SecondChance[] {
  const out: SecondChance[] = []

  if (
    input.region === 'US-NY' &&
    input.category === 'fitness' &&
    (input.cycle === 'annual' || input.cycle === 'monthly') &&
    input.lastRenewedOn !== null
  ) {
    const annual = input.cycle === 'annual'
    const days = annual ? 15 : 3
    const lastDay = nthOpenDayAfter(input.lastRenewedOn, days, calendarFor('us-federal'))
    const daysLeft = diffDays(today, lastDay)
    if (daysLeft >= 0) {
      out.push({
        ruleId: 'us-ny-gym-renewal',
        title: 'New York health club renewal window',
        statute: 'N.Y. Gen. Bus. Law § 624(4)(b)–(d)',
        lastDay,
        daysLeft,
        says: `New York law lets members ask to cancel within ${days} business days after ${annual ? 'an annual' : 'a monthly'} renewal takes effect. Saturdays count as business days; Sundays and federal holidays do not.`,
        source: 'https://www.nysenate.gov/legislation/laws/GBS/624',
      })
    }
  }

  if (
    input.region === 'UK' &&
    input.lastRenewedOn !== null &&
    input.signedOn !== null &&
    input.signedOn >= '2027-01-01' &&
    (input.wasTrialConversion || input.cycle === 'annual')
  ) {
    // 14 days beginning the day after the renewal; shown one day early on purpose.
    const lastDay = addDays(input.lastRenewedOn, 13)
    const daysLeft = diffDays(today, lastDay)
    if (daysLeft >= 0) {
      out.push({
        ruleId: 'uk-dmcc-renewal',
        title: 'UK renewal cooling-off period',
        statute: 'DMCCA 2024 s.265 · SI 2026/1275',
        lastDay,
        daysLeft,
        says: input.wasTrialConversion
          ? 'For covered subscriptions entered into on or after 1 January 2027, a trial that turned paid opens a 14-day cooling-off period.'
          : 'For covered subscriptions entered into on or after 1 January 2027, a renewal onto a term of 12 months or more opens a 14-day cooling-off period.',
        source: 'https://www.legislation.gov.uk/uksi/2026/1275/made',
      })
    }
  }

  if (input.region === 'KR' && (input.category === 'fitness' || input.category === 'membership')) {
    out.push({
      ruleId: 'kr-continuing-contract',
      title: 'Korean continuing-contract exit',
      statute: '방문판매 등에 관한 법률 제31조·제32조',
      lastDay: null,
      daysLeft: null,
      says: 'A contract for a month or more with a refund limit or exit fee can generally be ended mid-term. A capped fee may apply.',
      source:
        'https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EB%B0%A9%EB%AC%B8%ED%8C%90%EB%A7%A4%20%EB%93%B1%EC%97%90%20%EA%B4%80%ED%95%9C%20%EB%B2%95%EB%A5%A0',
    })
  }

  return out
}

/** Second-chance windows for a contract, given the last renewal that took effect. */
export function secondChancesForContract(
  contract: Contract,
  result: Pick<DeadlineResult, 'lastRenewalDate'>,
  today: string,
): SecondChance[] {
  if (contract.status !== 'active') return []
  return secondChancesFor(
    {
      region: contract.jurisdiction,
      category: contract.category,
      cycle: contract.cycle,
      signedOn: contract.startDate || null,
      lastRenewedOn: result.lastRenewalDate,
      wasTrialConversion: contract.isTrial,
    },
    today,
  )
}
