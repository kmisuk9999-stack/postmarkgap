import { describe, expect, it } from 'vitest'
import { channelComparison, computeDeadline } from './deadline'
import { makeContract } from '../store/state'
import type { Contract } from './types'

const TODAY = '2027-01-10'

function contract(partial: Partial<Contract>): Contract {
  return makeContract(partial, TODAY)
}

describe('same contract, five dates', () => {
  it('shows online, email, phone, in person and post with the April fixture', () => {
    const c = contract({
      firstRenewalDate: '2027-04-18',
      noticePeriodDays: 7,
      noticeMethod: 'email',
      jurisdiction: 'US',
    })
    const rows = channelComparison(c, TODAY)
    expect(rows.map((r) => r.method)).toEqual(['online', 'email', 'phone', 'in-person', 'mail'])
    const byMethod = Object.fromEntries(rows.map((r) => [r.method, r]))
    expect(byMethod.online.submitByDate).toBe('2027-04-11') // Sunday counts for instant channels
    expect(byMethod.email.submitByDate).toBe('2027-04-11')
    expect(byMethod.phone.submitByDate).toBe('2027-04-09') // rolled back to Friday
    expect(byMethod['in-person'].submitByDate).toBe('2027-04-09')
    expect(byMethod.mail.submitByDate).toBe('2027-04-06')
    expect(byMethod.mail.daysEarlier).toBe(5)
    expect(byMethod.online.daysEarlier).toBe(0)
    // Post is never later than online
    expect(byMethod.mail.submitByDate <= byMethod.online.submitByDate).toBe(true)
  })

  it('previewing another channel does not change the saved contract result', () => {
    const c = contract({ firstRenewalDate: '2027-04-18', noticePeriodDays: 7, noticeMethod: 'email' })
    const before = computeDeadline(c, TODAY).submitByDate
    channelComparison(c, TODAY)
    expect(computeDeadline(c, TODAY).submitByDate).toBe(before)
  })
})
