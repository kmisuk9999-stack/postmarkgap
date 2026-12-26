import { describe, expect, it } from 'vitest'
import { addDays } from './dates'
import { lastRenewalBefore, secondChancesFor } from './secondChance'

describe('second chance engine', () => {
  it('New York annual gym renewed 4 January 2027 gives until 22 January (Saturdays count)', () => {
    const chances = secondChancesFor(
      {
        region: 'US-NY',
        category: 'fitness',
        cycle: 'annual',
        signedOn: '2026-01-04',
        lastRenewedOn: '2027-01-04',
        wasTrialConversion: false,
      },
      '2027-01-10',
    )
    expect(chances).toHaveLength(1)
    expect(chances[0].ruleId).toBe('us-ny-gym-renewal')
    expect(chances[0].lastDay).toBe('2027-01-22')
    expect(chances[0].daysLeft).toBe(12)
  })

  it('New York annual gym gives nothing once the 15 business days have passed', () => {
    const chances = secondChancesFor(
      {
        region: 'US-NY',
        category: 'fitness',
        cycle: 'annual',
        signedOn: '2026-01-04',
        lastRenewedOn: '2027-01-04',
        wasTrialConversion: false,
      },
      '2027-01-23',
    )
    expect(chances).toEqual([])
  })

  it('New York monthly gym gets 3 business days after the renewal', () => {
    const chances = secondChancesFor(
      {
        region: 'US-NY',
        category: 'fitness',
        cycle: 'monthly',
        signedOn: '2026-06-10',
        lastRenewedOn: '2027-01-05', // Tuesday
        wasTrialConversion: false,
      },
      '2027-01-06',
    )
    // Wed 6 (1), Thu 7 (2), Fri 8 (3)
    expect(chances[0].lastDay).toBe('2027-01-08')
  })

  it('UK renewal cooling-off applies only to contracts signed from 1 January 2027', () => {
    const base = {
      region: 'UK' as const,
      category: 'subscription' as const,
      cycle: 'annual' as const,
      wasTrialConversion: false,
    }
    expect(
      secondChancesFor({ ...base, signedOn: '2026-12-31', lastRenewedOn: '2027-06-01' }, '2027-06-02'),
    ).toEqual([])
    expect(
      secondChancesFor({ ...base, signedOn: null, lastRenewedOn: '2027-06-01' }, '2027-06-02'),
    ).toEqual([])
    const open = secondChancesFor({ ...base, signedOn: '2027-01-01', lastRenewedOn: '2027-06-01' }, '2027-06-02')
    expect(open).toHaveLength(1)
    expect(open[0].ruleId).toBe('uk-dmcc-renewal')
    expect(open[0].lastDay).toBe('2027-06-14') // shown one day early
  })

  it('UK trial conversion opens the window even on a monthly cycle', () => {
    const chances = secondChancesFor(
      {
        region: 'UK',
        category: 'subscription',
        cycle: 'monthly',
        signedOn: '2027-02-01',
        lastRenewedOn: '2027-02-15',
        wasTrialConversion: true,
      },
      '2027-02-16',
    )
    expect(chances.map((c) => c.ruleId)).toEqual(['uk-dmcc-renewal'])
    expect(chances[0].lastDay).toBe(addDays('2027-02-15', 13))
  })

  it('UK monthly contract with no trial gets nothing', () => {
    const chances = secondChancesFor(
      {
        region: 'UK',
        category: 'subscription',
        cycle: 'monthly',
        signedOn: '2027-02-01',
        lastRenewedOn: '2027-02-15',
        wasTrialConversion: false,
      },
      '2027-02-16',
    )
    expect(chances).toEqual([])
  })

  it('Korean gym and membership contracts have a continuing-contract exit with no fixed end', () => {
    const gym = secondChancesFor(
      {
        region: 'KR',
        category: 'fitness',
        cycle: 'monthly',
        signedOn: '2026-06-01',
        lastRenewedOn: null,
        wasTrialConversion: false,
      },
      '2026-12-26',
    )
    expect(gym).toHaveLength(1)
    expect(gym[0].ruleId).toBe('kr-continuing-contract')
    expect(gym[0].lastDay).toBeNull()
    const sub = secondChancesFor(
      {
        region: 'KR',
        category: 'subscription',
        cycle: 'monthly',
        signedOn: '2026-06-01',
        lastRenewedOn: '2026-12-01',
        wasTrialConversion: false,
      },
      '2026-12-26',
    )
    expect(sub).toEqual([])
  })

  it('finds the most recent renewal from the original anchor without month-end drift', () => {
    expect(lastRenewalBefore('2027-01-31', 'monthly', '2027-03-15')).toBe('2027-02-28')
    expect(lastRenewalBefore('2027-01-31', 'monthly', '2027-03-31')).toBe('2027-03-31')
    expect(lastRenewalBefore('2027-01-31', 'monthly', '2027-04-15')).toBe('2027-03-31')
    expect(lastRenewalBefore('2027-05-01', 'annual', '2027-04-15')).toBeNull()
    expect(lastRenewalBefore('2026-12-20', 'annual', '2026-12-26')).toBe('2026-12-20')
  })
})
