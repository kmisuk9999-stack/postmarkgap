// Cancellation notice templates. One letter for written channels, a call script for the phone and
// the counter, and a Korean notice for contracts governed by Korean law.

import { formatDate } from './format'
import { CATEGORY_LABEL, CYCLE_LABEL, formatMoney } from './format'
import type { Contract, DeadlineResult } from './types'

export interface Notice {
  language: 'en' | 'ko'
  subject: string
  body: string
  /** For phone and in-person cancellations: what to say and ask for. */
  script: string[]
  /** Follow-up email to send after a call or a visit. */
  followUp: string | null
}

export interface NoticeOptions {
  senderName: string
  /** The day the notice is written (YYYY-MM-DD). */
  today: string
}

function orPlaceholder(value: string, placeholder: string): string {
  const trimmed = value.trim()
  return trimmed ? trimmed : placeholder
}

function enLetter(contract: Contract, result: DeadlineResult, opts: NoticeOptions): Notice {
  const renewal = result.renewalDate
  const money = formatMoney(contract.amount, contract.currency)
  const per = CYCLE_LABEL[contract.cycle]
  const subject = `Cancellation request — ${contract.name}${contract.accountRef ? ` (${contract.accountRef})` : ''}`

  const lines: string[] = []
  lines.push(formatDate(opts.today))
  lines.push('')
  if (contract.provider.trim() || contract.providerAddress.trim()) {
    lines.push(orPlaceholder(contract.provider, 'Membership services'))
    if (contract.providerAddress.trim()) {
      for (const row of contract.providerAddress.split(/\r?\n/)) lines.push(row)
    }
    lines.push('')
  }
  lines.push(
    `Re: Cancellation of ${contract.name}${contract.accountRef ? ` — account ${contract.accountRef}` : ''} — agreement dated ${formatDate(contract.startDate)}`,
  )
  lines.push('')
  lines.push(`Dear ${orPlaceholder(contract.provider, 'Sir or Madam')},`)
  lines.push('')
  lines.push(
    `I am writing to cancel the ${CATEGORY_LABEL[contract.category].toLowerCase()} agreement described above, effective immediately. Please stop all further charges and do not renew it${contract.autoRenew ? ' when it comes up for renewal on ' + formatDate(renewal) : ''}.`,
  )
  lines.push('')
  lines.push('Account details:')
  lines.push(`  • Name on the account: ${orPlaceholder(opts.senderName, '[your name]')}`)
  if (contract.accountRef.trim()) lines.push(`  • Member / account / policy number: ${contract.accountRef.trim()}`)
  lines.push(`  • Agreement date: ${formatDate(contract.startDate)}`)
  lines.push(`  • Next scheduled charge: ${formatDate(renewal)} — ${money} per ${per}`)
  lines.push('')
  if (result.coolingOff) {
    lines.push(
      `This cancellation is made within my statutory right to cancel under ${result.coolingOff.statute} (${result.coolingOff.title}). Please treat this notice as an exercise of that right.`,
    )
    lines.push('')
  } else if (result.secondChance.length > 0) {
    const chance = result.secondChance[0]
    lines.push(
      `I am also making this request within the renewal window described in ${chance.statute} (${chance.title}). Please treat this notice as a request to cancel under that rule.`,
    )
    lines.push('')
  }
  lines.push(
    'Please send me written confirmation that the agreement is cancelled, stating the effective date and confirming that no further charges will be made. If any amount is refundable, please return it to the original payment method.',
  )
  lines.push('')
  lines.push('Sincerely,')
  lines.push(orPlaceholder(opts.senderName, '[your name]'))
  if (contract.noticeMethod === 'certified') {
    lines.push('')
    lines.push('Sent by certified mail, return receipt requested.')
  } else if (contract.noticeMethod === 'mail') {
    lines.push('')
    lines.push('Sent by first-class mail.')
  }

  const body = lines.join('\n')

  let followUp: string | null = null
  const script: string[] = []
  if (contract.noticeMethod === 'phone' || contract.noticeMethod === 'in-person') {
    const where =
      contract.noticeMethod === 'phone'
        ? `Call ${orPlaceholder(contract.provider, 'the provider')} and say:`
        : `At the counter of ${orPlaceholder(contract.provider, 'the provider')}, say:`
    script.push(
      `${where} “I'm here to cancel my ${contract.name} agreement${contract.accountRef ? `, account ${contract.accountRef}` : ''}, effective today. Please stop any further charges and do not renew it.”`,
    )
    script.push(
      contract.noticeMethod === 'phone'
        ? 'Write down the representative’s name, the date and time of the call, and the cancellation reference number they give you.'
        : 'Ask for a signed copy of the cancellation form or a receipt showing today’s date, and note the name of the person who took it.',
    )
    script.push(
      `Confirm that the ${money} charge scheduled for ${formatDate(renewal)} will not go through, and ask for a confirmation by email before you hang up.`,
    )
    script.push('Right after, send the follow-up email below so the same request is on record in writing.')

    followUp = [
      `Subject: Confirming my cancellation of ${contract.name}${contract.accountRef ? ` (${contract.accountRef})` : ''} by ${contract.noticeMethod === 'phone' ? 'phone' : 'hand'}`,
      '',
      'Hello,',
      '',
      `Further to my ${contract.noticeMethod === 'phone' ? 'phone call' : 'visit'} today, ${formatDate(opts.today)}, I am cancelling my ${contract.name} agreement${contract.accountRef ? ` (account ${contract.accountRef})` : ''} effective immediately. Please confirm in writing that the agreement is cancelled and that the ${money} charge scheduled for ${formatDate(renewal)} will not be taken.`,
      '',
      'Thank you,',
      orPlaceholder(opts.senderName, '[your name]'),
    ].join('\n')
  }

  return { language: 'en', subject, body, script, followUp }
}

function koLetter(contract: Contract, result: DeadlineResult, opts: NoticeOptions): Notice {
  const renewal = result.renewalDate
  const money = formatMoney(contract.amount, contract.currency)
  const per = CYCLE_LABEL[contract.cycle]
  const subject = `${contract.name} 해지 요청${contract.accountRef ? ` (${contract.accountRef})` : ''}`
  const lines: string[] = []
  lines.push(formatDate(opts.today))
  lines.push('')
  if (contract.provider.trim()) {
    lines.push(contract.provider)
    lines.push('')
  }
  lines.push(`제목: ${subject} — 계약일 ${formatDate(contract.startDate)}`)
  lines.push('')
  lines.push(`${orPlaceholder(contract.provider, '담당자')} 귀하,`)
  lines.push('')
  lines.push(
    `본인 명의로 체결한 위 ${CATEGORY_LABEL[contract.category]} 계약을 오늘자로 해지하고자 합니다. 즉시 해지 처리해 주시고, ${formatDate(renewal)} 예정된 ${money} 결제를 포함해 이후 결제와 갱신을 중단해 주세요.`,
  )
  lines.push('')
  lines.push('계약 내용')
  lines.push(`  • 계약명: ${contract.name}`)
  lines.push(`  • 계약자: ${orPlaceholder(opts.senderName, '[성명]')}`)
  if (contract.accountRef.trim()) lines.push(`  • 회원·계약·증권 번호: ${contract.accountRef.trim()}`)
  lines.push(`  • 계약일: ${formatDate(contract.startDate)}`)
  lines.push(`  • 다음 결제 예정일: ${formatDate(renewal)} (${money} / ${per})`)
  lines.push('')
  if (result.coolingOff) {
    lines.push(
      `이 해지는 ${result.coolingOff.statute}에 따른 청약철회(해지) 기한 안에 행사하는 것입니다. 청약철회 의사표시로 접수해 주시기 바랍니다.`,
    )
    lines.push('')
  } else if (result.secondChance.length > 0) {
    const chance = result.secondChance[0]
    lines.push(
      `이 해지는 ${chance.statute}에 따른 해지 사유에 해당하는 것으로 보아 접수해 주시기 바랍니다. 위 법령의 해지 제한을 확인해 주세요.`,
    )
    lines.push('')
  }
  lines.push(
    '해지 사실과 해지 효력 발생일을 서면(이메일)으로 회신해 주시고, 환불받을 금액이 있으면 결제에 사용한 수단으로 환불해 주세요.',
  )
  lines.push('')
  lines.push('감사합니다.')
  lines.push(orPlaceholder(opts.senderName, '[성명]'))
  if (contract.noticeMethod === 'certified') {
    lines.push('')
    lines.push('내용증명으로 발송합니다.')
  }
  return { language: 'ko', subject, body: lines.join('\n'), script: [], followUp: null }
}

export function buildNotice(contract: Contract, result: DeadlineResult, opts: NoticeOptions): Notice {
  return contract.jurisdiction === 'KR' ? koLetter(contract, result, opts) : enLetter(contract, result, opts)
}
