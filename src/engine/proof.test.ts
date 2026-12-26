import { describe, expect, it } from 'vitest'
import { computeDeadline } from './deadline'
import { forwardCheck, proofFor } from './proof'
import { makeContract } from '../store/state'
import type { Contract } from './types'

const TODAY = '2027-01-10'

function contract(partial: Partial<Contract>): Contract {
  return makeContract(partial, TODAY)
}

describe('forward proof', () => {
  // The shared fixture: renewal Sunday 18 April 2027, 7 days' notice, office takes mail on
  // weekdays only, 3 business days in transit.
  const fixture = contract({
    name: 'Gym membership',
    firstRenewalDate: '2027-04-18',
    noticePeriodDays: 7,
    noticeMethod: 'mail',
    jurisdiction: 'US',
    channel: 'in-person',
  })

  it('the backward plan matches the independent forward count', () => {
    const r = computeDeadline(fixture, TODAY)
    expect(r.receiptByDate).toBe('2027-04-11') // Sunday
    expect(r.arrivalByDate).toBe('2027-04-09') // Friday
    expect(r.submitByDate).toBe('2027-04-06') // Tuesday

    const proof = proofFor(fixture, r)
    expect(proof.planned.dispatchOn).toBe('2027-04-06')
    expect(proof.planned.arrivalOn).toBe('2027-04-09')
    expect(proof.planned.effectiveArrivalOn).toBe('2027-04-09')
    expect(proof.planned.cutoff).toBe('2027-04-09')
    expect(proof.planned.meets).toBe(true)
    expect(proof.planned.daysLate).toBe(0)
  })

  it('one day later arrives Monday 12 April and misses the window', () => {
    const r = computeDeadline(fixture, TODAY)
    const proof = proofFor(fixture, r)
    expect(proof.oneDayLater.dispatchOn).toBe('2027-04-07')
    expect(proof.oneDayLater.arrivalOn).toBe('2027-04-12') // Thu, Fri, Mon
    expect(proof.oneDayLater.effectiveArrivalOn).toBe('2027-04-12')
    expect(proof.oneDayLater.meets).toBe(false)
    expect(proof.oneDayLater.daysLate).toBe(3)
    expect(proof.oneDayLater.rawCutoff).toBe('2027-04-11')
  })

  it('email on the same agreement is counted on the day it is sent, even on Sunday', () => {
    const email = { ...fixture, noticeMethod: 'email' as const }
    const r = computeDeadline(email, TODAY)
    expect(r.submitByDate).toBe('2027-04-11') // Sunday counts
    const proof = proofFor(email, r)
    expect(proof.planned.dispatchOn).toBe('2027-04-11')
    expect(proof.planned.effectiveArrivalOn).toBe('2027-04-11')
    expect(proof.planned.cutoff).toBe('2027-04-11')
    expect(proof.planned.meets).toBe(true)
    expect(proof.oneDayLater.dispatchOn).toBe('2027-04-12')
    expect(proof.oneDayLater.meets).toBe(false)
    expect(proof.oneDayLater.daysLate).toBe(1)
  })

  it('skips a federal holiday in the forward transit count', () => {
    const c = contract({ firstRenewalDate: '2027-02-01', noticePeriodDays: 30, noticeMethod: 'mail' })
    const r = computeDeadline(c, '2027-01-10')
    // Force a dispatch on Friday 15 January; MLK Day is Monday 18 January.
    const check = forwardCheck(c, r, '2027-01-15')
    expect(check.arrivalOn).toBe('2027-01-21') // Tue 19 (1), Wed 20 (2), Thu 21 (3)
    expect(check.transitDays).toBe(3)
  })

  it('rolls a closed dispatch day forward for phone and in person', () => {
    const c = contract({
      firstRenewalDate: '2027-01-12',
      noticePeriodDays: 2,
      noticeMethod: 'phone',
      jurisdiction: 'US',
    })
    const r = computeDeadline(c, '2027-01-10')
    expect(r.receiptByDate).toBe('2027-01-10') // Sunday
    expect(r.arrivalByDate).toBe('2027-01-08') // rolled back to Friday
    const check = forwardCheck(c, r, '2027-01-09') // Saturday
    expect(check.arrivalOn).toBe('2027-01-09')
    expect(check.effectiveArrivalOn).toBe('2027-01-11') // next open day: Monday
    expect(check.meets).toBe(false)
    expect(check.daysLate).toBe(3)
  })

  it('zero transit online: dispatch day is arrival day', () => {
    const c = contract({ firstRenewalDate: '2027-02-10', noticePeriodDays: 0, noticeMethod: 'online' })
    const r = computeDeadline(c, TODAY)
    const check = forwardCheck(c, r, r.submitByDate)
    expect(check.arrivalOn).toBe('2027-02-10')
    expect(check.effectiveArrivalOn).toBe('2027-02-10')
    expect(check.cutoff).toBe('2027-02-10')
    expect(check.meets).toBe(true)
  })
})
