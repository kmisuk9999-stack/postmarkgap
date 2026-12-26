// The evidence checklist: what to keep so a provider cannot claim the notice never arrived.

import { formatDate } from './format'
import { formatMoney } from './format'
import type { Contract, DeadlineResult } from './types'

export interface ChecklistItem {
  id: string
  title: string
  detail: string
  /** 'before' = do it while sending, 'after' = in the days after. */
  when: 'before' | 'after'
}

export function buildChecklist(contract: Contract, result: DeadlineResult): ChecklistItem[] {
  const items: ChecklistItem[] = []
  const target = result.status === 'missed' && result.nextWindow ? result.nextWindow : result
  const renewalLabel = formatDate(target.renewalDate)
  const money = formatMoney(contract.amount, contract.currency)

  switch (contract.noticeMethod) {
    case 'online':
      items.push({
        id: 'online-confirm',
        title: 'Screenshot the confirmation page',
        detail: 'Capture the page showing the date, the contract name and the word “cancelled”.',
        when: 'before',
      })
      items.push({
        id: 'online-ref',
        title: 'Save the confirmation number',
        detail: 'Copy the cancellation reference or confirmation number into the notes of this contract.',
        when: 'before',
      })
      break
    case 'email':
      items.push({
        id: 'email-sent',
        title: 'Keep the sent message',
        detail: 'Save or forward the sent email to yourself. It shows the date, time and recipient address.',
        when: 'before',
      })
      items.push({
        id: 'email-ack',
        title: 'Keep the provider’s reply',
        detail: 'File the acknowledgement that confirms the cancellation and its effective date.',
        when: 'after',
      })
      break
    case 'phone':
      items.push({
        id: 'phone-log',
        title: 'Log the call',
        detail: 'Write down the representative’s name, the date and time, and any cancellation reference number.',
        when: 'before',
      })
      items.push({
        id: 'phone-followup',
        title: 'Send the follow-up email',
        detail: 'Email the same request right after the call so the cancellation exists in writing.',
        when: 'before',
      })
      break
    case 'in-person':
      items.push({
        id: 'inperson-form',
        title: 'Take a signed copy of the form',
        detail: 'Ask for a copy of the cancellation form or a dated receipt before you leave.',
        when: 'before',
      })
      items.push({
        id: 'inperson-name',
        title: 'Note who took it',
        detail: 'Record the name and title of the person who accepted the notice.',
        when: 'before',
      })
      break
    case 'mail':
      items.push({
        id: 'mail-copy',
        title: 'Keep a full copy of the letter',
        detail: 'Sign and date the letter, then copy or photograph every page before it goes in the envelope.',
        when: 'before',
      })
      items.push({
        id: 'mail-postmark',
        title: 'Keep the postal receipt',
        detail: 'The postmark proves the send date. Keep the receipt with your copy of the letter.',
        when: 'after',
      })
      break
    case 'certified':
      items.push({
        id: 'cert-receipt',
        title: 'Keep the certified mail receipt',
        detail: 'Keep the postal receipt (PS Form 3800 in the US) with the tracking number and your copy of the letter.',
        when: 'before',
      })
      items.push({
        id: 'cert-return',
        title: 'Keep the delivery record',
        detail: 'Track the item and file the return receipt or delivery confirmation showing who signed for it.',
        when: 'after',
      })
      break
  }

  if (result.coolingOff) {
    items.push({
      id: 'cooling-off',
      title: 'Name the cooling-off statute in your notice',
      detail: `Your notice already cites ${result.coolingOff.statute}. Keep the wording: it puts the statutory right on record.`,
      when: 'before',
    })
  }

  items.push({
    id: 'confirmation',
    title: 'Get written confirmation of the cancellation',
    detail: 'Ask for a confirmation with the effective date. If nothing arrives within 3 business days, follow up in writing.',
    when: 'after',
  })
  items.push({
    id: 'statement',
    title: `Check the statement after ${renewalLabel}`,
    detail: `Make sure the ${money} charge does not post after ${renewalLabel}. If it does, dispute it in writing with your confirmation attached.`,
    when: 'after',
  })

  return items
}
