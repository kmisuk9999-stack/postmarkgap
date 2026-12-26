import { describe, expect, it } from 'vitest'
import { addDays, localToday } from './dates'
import {
  computeCoolingOff,
  computeDeadline,
  computeWindow,
  effectiveNoticeDays,
  projectRenewal,
  sortResults,
  statusForDays,
} from './deadline'
import { makeContract } from '../store/state'
import type { Contract } from './types'

const TODAY = '2026-12-26' // Saturday

function contract(partial: Partial<Contract>): Contract {
  return makeContract(partial, TODAY)
}

describe('deadline engine', () => {
  it('rolls a renewal forward past today, cycle by cycle', () => {
    expect(projectRenewal('2026-10-31', 'monthly', true, TODAY)).toEqual({
      renewalDate: '2026-12-30',
      cyclesRolled: 2,
    })
    expect(projectRenewal('2027-02-01', 'monthly', true, TODAY)).toEqual({
      renewalDate: '2027-02-01',
      cyclesRolled: 0,
    })
    // A renewal that falls today has already billed
    expect(projectRenewal('2026-12-26', 'monthly', true, TODAY).renewalDate).toBe('2027-01-26')
    // Non-renewing agreements are never projected forward
    expect(projectRenewal('2026-10-31', 'monthly', false, TODAY)).toEqual({
      renewalDate: '2026-10-31',
      cyclesRolled: 0,
    })
  })

  it('online cancellations get no transit time and no business-day roll', () => {
    const c = contract({ firstRenewalDate: '2027-01-10', noticePeriodDays: 0, noticeMethod: 'online' })
    const r = computeDeadline(c, TODAY)
    expect(r.renewalDate).toBe('2027-01-10') // a Sunday
    expect(r.receiptByDate).toBe('2027-01-10')
    expect(r.submitByDate).toBe('2027-01-10')
    expect(r.rolled).toBe(false)
    expect(r.daysLeft).toBe(15)
    expect(r.status).toBe('watch')
  })

  it('in-person cancellations roll back from a weekend', () => {
    const c = contract({ firstRenewalDate: '2027-01-11', noticePeriodDays: 1, noticeMethod: 'in-person' })
    const r = computeDeadline(c, TODAY)
    expect(r.receiptByDate).toBe('2027-01-10') // Sunday
    expect(r.submitByDate).toBe('2027-01-08') // Friday
    expect(r.rolled).toBe(true)
    expect(r.rolledFrom).toBe('2027-01-10')
    expect(r.daysLeft).toBe(13)
  })

  it('rolls a notice deadline off a public holiday', () => {
    const c = contract({ firstRenewalDate: '2026-12-26', noticePeriodDays: 1, noticeMethod: 'phone' })
    const r = computeDeadline(c, '2026-12-20')
    expect(r.renewalDate).toBe('2026-12-26')
    expect(r.receiptByDate).toBe('2026-12-25') // Christmas Day
    expect(r.submitByDate).toBe('2026-12-24')
    expect(r.rolled).toBe(true)
    expect(r.daysLeft).toBe(4)
    expect(r.status).toBe('urgent')
  })

  it('first-class mail adds 3 business days in transit', () => {
    const c = contract({ firstRenewalDate: '2027-01-05', noticePeriodDays: 5, noticeMethod: 'mail' })
    const r = computeDeadline(c, '2026-12-20')
    expect(r.receiptByDate).toBe('2026-12-31')
    expect(r.submitByDate).toBe('2026-12-28')
    expect(r.bufferBusinessDays).toBe(3)
    expect(r.daysLeft).toBe(8)
    expect(r.status).toBe('watch')
  })

  it('certified mail adds 5 business days and skips the New Year holiday', () => {
    const c = contract({ firstRenewalDate: '2027-01-15', noticePeriodDays: 10, noticeMethod: 'certified' })
    const r = computeDeadline(c, TODAY)
    expect(r.receiptByDate).toBe('2027-01-05')
    expect(r.submitByDate).toBe('2026-12-28')
    expect(r.daysLeft).toBe(2)
    expect(r.status).toBe('urgent')
  })

  it('reports a missed window and the next usable one', () => {
    const c = contract({ firstRenewalDate: '2026-12-30', noticePeriodDays: 30, noticeMethod: 'online' })
    const r = computeDeadline(c, TODAY)
    expect(r.receiptByDate).toBe('2026-11-30')
    expect(r.submitByDate).toBe('2026-11-30')
    expect(r.daysLeft).toBe(-26)
    expect(r.status).toBe('missed')
    expect(r.nextWindow).not.toBeNull()
    expect(r.nextWindow?.renewalDate).toBe('2027-01-30')
    expect(r.nextWindow?.submitByDate).toBe('2026-12-31')
    expect(r.nextWindow?.daysLeft).toBe(5)
    expect(r.explain.join(' ')).toContain('next usable window')
  })

  it('treats a free trial as converting on its end date', () => {
    const c = contract({
      firstRenewalDate: '2026-12-30',
      noticePeriodDays: 0,
      noticeMethod: 'online',
      isTrial: true,
      startDate: '2026-12-16',
      jurisdiction: 'EU',
      channel: 'online',
    })
    expect(effectiveNoticeDays(c)).toBe(1)
    const r = computeDeadline(c, TODAY)
    expect(r.submitByDate).toBe('2026-12-29')
    expect(r.daysLeft).toBe(3)
    expect(r.coolingOff?.endsOn).toBe('2026-12-30')
    expect(r.coolingOff?.active).toBe(true)
  })

  it('handles contracts that do not auto-renew', () => {
    const c = contract({
      firstRenewalDate: '2027-03-31',
      noticePeriodDays: 30,
      noticeMethod: 'online',
      autoRenew: false,
    })
    const r = computeDeadline(c, TODAY)
    expect(r.renewalDate).toBe('2027-03-31')
    expect(r.status).toBe('safe')
    expect(r.ended).toBe(false)
    expect(r.explain[0]).toContain('does not auto-renew')

    const past = computeDeadline({ ...c, firstRenewalDate: '2026-12-01' }, TODAY)
    expect(past.ended).toBe(true)
    expect(past.status).toBe('missed')
    expect(past.nextWindow).toBeNull()
  })

  it('computes the money at stake per cycle and per year', () => {
    const r = computeDeadline(contract({ amount: 19.99, cycle: 'monthly' }), TODAY)
    expect(r.atRiskAmount).toBe(19.99)
    expect(r.annualCost).toBe(239.88)
    const y = computeDeadline(contract({ amount: 612, cycle: 'annual' }), TODAY)
    expect(y.annualCost).toBe(612)
  })

  it('bands the status by days remaining', () => {
    expect(statusForDays(-1)).toBe('missed')
    expect(statusForDays(0)).toBe('today')
    expect(statusForDays(1)).toBe('urgent')
    expect(statusForDays(7)).toBe('urgent')
    expect(statusForDays(8)).toBe('watch')
    expect(statusForDays(30)).toBe('watch')
    expect(statusForDays(31)).toBe('safe')
  })

  it('writes the derivation step by step', () => {
    const c = contract({
      firstRenewalDate: '2027-02-11',
      noticePeriodDays: 30,
      noticeMethod: 'certified',
      amount: 94,
    })
    const r = computeDeadline(c, TODAY)
    expect(r.explain.length).toBe(3)
    expect(r.explain[0]).toContain('Next renewal')
    expect(r.explain[1]).toContain('Notice period 30 days')
    expect(r.explain.join(' ')).toContain('Certified mail adds 5 business days')
  })

  it('computeWindow keeps the arrival date separate from the send date', () => {
    const c = contract({ firstRenewalDate: '2027-01-15', noticePeriodDays: 10, noticeMethod: 'certified' })
    const w = computeWindow(c, '2027-01-15')
    expect(w.arrivalByDate).toBe('2027-01-05')
    expect(w.submitByDate).toBe('2026-12-28')
    expect(w.rolled).toBe(false)
  })

  it('handles zero notice periods and same-day renewals', () => {
    const c = contract({ firstRenewalDate: '2026-12-28', noticePeriodDays: 0, noticeMethod: 'email' })
    const r = computeDeadline(c, TODAY)
    expect(r.submitByDate).toBe('2026-12-28')
    expect(r.daysLeft).toBe(2)
    expect(r.status).toBe('urgent')
  })

  it('sorts the board by what needs action first', () => {
    const safe = contract({ id: 'a', name: 'Safe', firstRenewalDate: '2027-06-01', noticePeriodDays: 0 })
    const missed = contract({ id: 'b', name: 'Missed', firstRenewalDate: '2026-12-30', noticePeriodDays: 30 })
    const todayDue = contract({ id: 'c', name: 'Today', firstRenewalDate: addDays(TODAY, 30), noticePeriodDays: 30 })
    const urgent = contract({ id: 'd', name: 'Urgent', firstRenewalDate: addDays(TODAY, 5), noticePeriodDays: 0 })
    const items = [safe, missed, todayDue, urgent].map((c) => ({ contract: c, result: computeDeadline(c, TODAY) }))
    const order = sortResults(items).map((i) => i.contract.id)
    expect(order).toEqual(['c', 'd', 'a', 'b'])
  })
})

describe('statutory cooling-off', () => {
  it('California gym: 5 business days from signing, skipping Thanksgiving and the weekend', () => {
    const c = contract({
      category: 'fitness',
      jurisdiction: 'US-CA',
      startDate: '2026-11-23', // Monday before Thanksgiving
      channel: 'in-person',
      firstRenewalDate: '2027-02-01',
    })
    // California counts Saturdays and closes for state holidays: Nov 24 (1), 25 (2), 26 Thanksgiving,
    // 27 day after Thanksgiving (CA state holiday), 28 Sat (3), 29 Sun, 30 (4), Dec 1 (5)
    const r = computeCoolingOff(c, TODAY)
    expect(r).toBeNull() // window ended 2026-12-01
    const during = computeCoolingOff(c, '2026-11-30')
    expect(during?.endsOn).toBe('2026-12-01')
    expect(during?.statute).toBe('Cal. Civ. Code § 1812.85(b)–(e)')
    expect(during?.daysLeft).toBe(1)
  })

  it('California gym: a December signing rolls over Christmas', () => {
    const c = contract({
      category: 'fitness',
      jurisdiction: 'US-CA',
      startDate: '2026-12-21', // Monday
      channel: 'in-person',
    })
    // Dec 22 (1), 23 (2), 24 (3), 25 Christmas, 26 Sat (4), 27 Sun, 28 (5)
    const r = computeCoolingOff(c, TODAY)
    expect(r?.endsOn).toBe('2026-12-28')
    expect(r?.daysLeft).toBe(2)
    expect(r?.active).toBe(true)
  })

  it('EU 14-day withdrawal right depends on how the contract was sold', () => {
    const online = contract({
      jurisdiction: 'EU',
      startDate: '2026-12-16',
      channel: 'online',
      category: 'subscription',
    })
    expect(computeCoolingOff(online, TODAY)?.endsOn).toBe('2026-12-30')

    const inStore = { ...online, channel: 'in-person' as const }
    expect(computeCoolingOff(inStore, TODAY)).toBeNull()
  })

  it('Korean online purchase: 7 days', () => {
    const c = contract({ jurisdiction: 'KR', startDate: '2026-12-20', channel: 'online' })
    const r = computeCoolingOff(c, TODAY)
    expect(r?.endsOn).toBe('2026-12-27')
    expect(r?.daysLeft).toBe(1)
    expect(r?.statute).toContain('전자상거래')
  })

  it('Korean door-to-door sale: 14 days', () => {
    const c = contract({ jurisdiction: 'KR', startDate: '2026-12-18', channel: 'at-home' })
    const r = computeCoolingOff(c, TODAY)
    expect(r?.endsOn).toBe('2027-01-01')
    expect(r?.statute).toContain('방문판매')
  })

  it('Illinois fitness: clock starts the first business day after signing', () => {
    const c = contract({
      jurisdiction: 'US-IL',
      category: 'fitness',
      startDate: '2026-12-21', // Monday
      channel: 'in-person',
    })
    // Illinois counts any day the facility is open (the safe reading): first day after signing is
    // Dec 22, then Dec 23 (1), 24 (2), 25 (3) → Dec 25. The window is already closed on Dec 26.
    expect(computeCoolingOff(c, TODAY)).toBeNull()
    expect(computeCoolingOff(c, '2026-12-24')?.endsOn).toBe('2026-12-25')
  })

  it('Federal Cooling-Off Rule only covers sales made at home', () => {
    const atHome = contract({ jurisdiction: 'US', startDate: '2026-12-23', channel: 'at-home' })
    const atHomeRule = computeCoolingOff(atHome, TODAY)
    expect(atHomeRule?.ruleId).toBe('us-ftc-cooling-off')
    const inStore = { ...atHome, channel: 'in-person' as const }
    expect(computeCoolingOff(inStore, TODAY)).toBeNull()
  })

  it('New York gyms: 3 business days', () => {
    const c = contract({ jurisdiction: 'US-NY', category: 'fitness', startDate: '2026-12-24', channel: 'in-person' })
    // New York counts Saturdays (earlier date): Dec 25 holiday, 26 Sat (1), 27 Sun, 28 (2), 29 (3)
    expect(computeCoolingOff(c, TODAY)?.endsOn).toBe('2026-12-29')
  })
})

describe('localToday', () => {
  it('formats the local calendar day', () => {
    const d = new Date(2026, 11, 26, 23, 30)
    expect(localToday(d)).toBe('2026-12-26')
  })
})
