// Forward proof: check the answer by going forwards, independently of the backward solver.
//
// The backward engine subtracts notice and transit from the renewal date. This module starts
// from a proposed dispatch date and counts forward, the way time actually passes: the dispatch
// day is day 0, each open day after it is one transit day, and the arrival is rolled forward to
// the next open day when the channel needs someone there. It answers two questions:
//
//   - Does the plan work?  (dispatch on the plan-by date → arrives on or before the cutoff)
//   - What if I send it one day later?  (the next day's arrival misses the cutoff by how much?)

import { addDays, diffDays } from './dates'
import { METHOD_RULES } from './deadline'
import { holidayRegion, isHoliday, isWeekend } from './holidays'
import type { Contract, DeadlineResult } from './types'

export interface ForwardCheck {
  dispatchOn: string
  /** Open days counted after dispatch (the transit buffer). */
  transitDays: number
  /** The day the notice lands, before rolling a closed day forward. */
  arrivalOn: string
  /** The first day someone can actually receive it (equal to arrivalOn for instant channels). */
  effectiveArrivalOn: string
  /** The date the notice must have arrived by. */
  cutoff: string
  /** The raw renewal-minus-notice date, before the business-day roll. */
  rawCutoff: string
  meets: boolean
  /** Days past the cutoff (0 when it meets). */
  daysLate: number
}

export interface ForwardProof {
  /** The planned dispatch date (the result's plan-by date). */
  planned: ForwardCheck
  /** Dispatch one calendar day later than planned. */
  oneDayLater: ForwardCheck
}

function openDay(iso: string, kind: 'US' | 'KR' | 'UK' | 'NONE'): boolean {
  return !isWeekend(iso) && !isHoliday(iso, kind)
}

/** Count forwards from `dispatchOn` to the arrival date for this contract's channel. */
export function forwardCheck(contract: Contract, result: DeadlineResult, dispatchOn: string): ForwardCheck {
  const method = METHOD_RULES[contract.noticeMethod]
  const kind = holidayRegion(contract.jurisdiction)

  let cursor = dispatchOn
  for (let left = method.buffer; left > 0; ) {
    cursor = addDays(cursor, 1)
    if (openDay(cursor, kind)) left -= 1
  }
  const arrivalOn = cursor

  let effectiveArrivalOn = arrivalOn
  if (method.businessDaysOnly) {
    while (!openDay(effectiveArrivalOn, kind)) effectiveArrivalOn = addDays(effectiveArrivalOn, 1)
  }

  const cutoff = method.businessDaysOnly ? result.arrivalByDate : result.receiptByDate
  const meets = effectiveArrivalOn <= cutoff
  const daysLate = meets ? 0 : diffDays(cutoff, effectiveArrivalOn)

  return {
    dispatchOn,
    transitDays: method.buffer,
    arrivalOn,
    effectiveArrivalOn,
    cutoff,
    rawCutoff: result.receiptByDate,
    meets,
    daysLate,
  }
}

/** The forward check for the planned send date and for sending one day later. */
export function proofFor(contract: Contract, result: DeadlineResult): ForwardProof {
  const planned = forwardCheck(contract, result, result.submitByDate)
  const oneDayLater = forwardCheck(contract, result, addDays(result.submitByDate, 1))
  return { planned, oneDayLater }
}
