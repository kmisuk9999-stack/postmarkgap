import { describe, expect, it } from 'vitest'
import { computeDeadline } from './deadline'
import { buildNotice } from './notice'
import { buildChecklist } from './checklist'
import { makeContract } from '../store/state'
import type { Contract } from './types'

const TODAY = '2026-12-26'

function contract(partial: Partial<Contract>): Contract {
  return makeContract(partial, TODAY)
}

describe('notice templates', () => {
  it('writes a cancellation letter with account details and dates', () => {
    const c = contract({
      name: 'Peak Fitness Club',
      provider: 'Peak Fitness Club',
      providerAddress: '1420 Broadway\nOakland, CA 94612',
      category: 'fitness',
      amount: 94,
      firstRenewalDate: '2027-02-11',
      noticePeriodDays: 30,
      noticeMethod: 'certified',
      startDate: '2026-05-30',
      accountRef: 'PK-40821',
    })
    const r = computeDeadline(c, TODAY)
    const notice = buildNotice(c, r, { senderName: 'Jordan Lee', today: TODAY })
    expect(notice.language).toBe('en')
    expect(notice.subject).toBe('Cancellation request — Peak Fitness Club (PK-40821)')
    expect(notice.body).toContain('Re: Cancellation of Peak Fitness Club — account PK-40821')
    expect(notice.body).toContain('account PK-40821')
    expect(notice.body).toContain('$94 per month')
    expect(notice.body).toContain('Feb 11, 2027')
    expect(notice.body).toContain('Sent by certified mail, return receipt requested.')
    expect(notice.body).toContain('Jordan Lee')
    expect(notice.script).toEqual([])
    expect(notice.followUp).toBeNull()
  })

  it('cites the cooling-off statute when the window is still open', () => {
    const c = contract({
      name: 'PhotoEditor Pro',
      jurisdiction: 'EU',
      channel: 'online',
      startDate: '2026-12-16',
      firstRenewalDate: '2026-12-30',
      noticeMethod: 'online',
      category: 'subscription',
    })
    const r = computeDeadline(c, TODAY)
    const notice = buildNotice(c, r, { senderName: '', today: TODAY })
    expect(notice.body).toContain('Directive 2011/83/EU')
    expect(notice.body).toContain('[your name]')
  })

  it('gives a call script and a follow-up email for phone cancellations', () => {
    const c = contract({
      name: 'Harbor Renters Insurance',
      provider: 'Harbor Mutual',
      noticeMethod: 'phone',
      accountRef: 'HM-7741203',
      amount: 612,
      cycle: 'annual',
      firstRenewalDate: '2027-03-15',
      noticePeriodDays: 60,
    })
    const r = computeDeadline(c, TODAY)
    const notice = buildNotice(c, r, { senderName: 'Jordan Lee', today: TODAY })
    expect(notice.script.length).toBe(4)
    expect(notice.script[0]).toContain("I'm here to cancel my Harbor Renters Insurance agreement")
    expect(notice.script.join(' ')).toContain('HM-7741203')
    expect(notice.followUp).toContain('Subject: Confirming my cancellation of Harbor Renters Insurance (HM-7741203) by phone')
    expect(notice.followUp).toContain('Jordan Lee')
  })

  it('writes a Korean notice for Korean contracts', () => {
    const c = contract({
      name: '헬스장 6개월권',
      provider: '바디랩 피트니스',
      jurisdiction: 'KR',
      channel: 'online',
      startDate: '2026-12-22',
      firstRenewalDate: '2027-01-22',
      noticePeriodDays: 7,
      noticeMethod: 'email',
      category: 'fitness',
      amount: 300000,
      currency: 'KRW',
      accountRef: 'M-7781',
    })
    const r = computeDeadline(c, TODAY)
    const notice = buildNotice(c, r, { senderName: '박재윤', today: TODAY })
    expect(notice.language).toBe('ko')
    expect(notice.subject).toBe('헬스장 6개월권 해지 요청 (M-7781)')
    expect(notice.body).toContain('청약철회')
    expect(notice.body).toContain('전자상거래')
    expect(notice.body).toContain('M-7781')
    expect(notice.body).toContain('박재윤')
  })
})

describe('evidence checklist', () => {
  it('lists channel-specific proof for certified mail', () => {
    const c = contract({ noticeMethod: 'certified', firstRenewalDate: '2027-02-11', noticePeriodDays: 30 })
    const r = computeDeadline(c, TODAY)
    const items = buildChecklist(c, r)
    const ids = items.map((i) => i.id)
    expect(ids).toContain('cert-receipt')
    expect(ids).toContain('cert-return')
    expect(ids).toContain('confirmation')
    expect(ids).toContain('statement')
    expect(items.find((i) => i.id === 'statement')?.detail).toContain('$')
  })

  it('lists a screenshot and a reference number for online cancellations', () => {
    const c = contract({ noticeMethod: 'online', firstRenewalDate: '2027-01-10', noticePeriodDays: 0 })
    const ids = buildChecklist(c, computeDeadline(c, TODAY)).map((i) => i.id)
    expect(ids).toEqual(expect.arrayContaining(['online-confirm', 'online-ref', 'confirmation', 'statement']))
  })

  it('adds a cooling-off item when a statutory right applies', () => {
    const c = contract({
      jurisdiction: 'US-CA',
      category: 'fitness',
      startDate: '2026-12-21',
      channel: 'in-person',
      noticeMethod: 'in-person',
    })
    const items = buildChecklist(c, computeDeadline(c, TODAY))
    const cooling = items.find((i) => i.id === 'cooling-off')
    expect(cooling?.detail).toContain('Cal. Civ. Code § 1812.85')
    expect(items.map((i) => i.id)).toEqual(expect.arrayContaining(['inperson-form', 'inperson-name']))
  })

  it('uses the next window date for a missed deadline', () => {
    const c = contract({ name: 'City Gym', firstRenewalDate: '2026-12-30', noticePeriodDays: 30, amount: 59 })
    const r = computeDeadline(c, TODAY)
    const items = buildChecklist(c, r)
    const statement = items.find((i) => i.id === 'statement')
    expect(statement?.detail).toContain('$59')
    // next window renewal is 30 Jan 2027
    expect(statement?.detail).toMatch(/Jan 30, 2027|Jan 29, 2027/)
  })
})
