// Core domain types for PostmarkGap. Dates are calendar dates in ISO form (YYYY-MM-DD) and are
// treated as floating dates: the user's local calendar day, never a UTC instant.

export type Category =
  | 'fitness'
  | 'subscription'
  | 'insurance'
  | 'lease'
  | 'membership'
  | 'warranty'
  | 'other'

export type Cycle = 'weekly' | 'monthly' | 'quarterly' | 'semiannual' | 'annual'

export type NoticeMethod = 'online' | 'email' | 'phone' | 'in-person' | 'mail' | 'certified'

/** How the contract was sold. Decides which statutory cooling-off rules can apply. */
export type SalesChannel = 'online' | 'phone' | 'mail' | 'in-person' | 'at-home'

export type Region =
  | 'US'
  | 'US-CA'
  | 'US-NY'
  | 'US-FL'
  | 'US-IL'
  | 'EU'
  | 'UK'
  | 'KR'
  | 'OTHER'

export type DeadlineStatus = 'safe' | 'watch' | 'urgent' | 'today' | 'missed'

/**
 * How a statute counts a "business day". One shared Mon–Fri rule is wrong:
 * the FTC rule and California count Saturdays, Florida does not, and Illinois
 * counts any day the facility is open. When the text is ambiguous we pick the
 * calendar that ends the window sooner.
 */
export type CalendarId = 'us-federal' | 'us-california' | 'us-florida' | 'il-open-days' | 'calendar'

export interface Contract {
  id: string
  name: string
  provider: string
  category: Category
  /** Amount charged each billing cycle, in the contract currency. */
  amount: number
  currency: string
  cycle: Cycle
  /** The day the agreement was signed or the service started (YYYY-MM-DD). */
  startDate: string
  /** The next charge (or end-of-trial) date the user knows about (YYYY-MM-DD). */
  firstRenewalDate: string
  /** Contractual notice period, in calendar days, counted back from the renewal date. */
  noticePeriodDays: number
  noticeMethod: NoticeMethod
  /** How you signed up (online, phone, mail order, in a store, at home). */
  channel: SalesChannel
  jurisdiction: Region
  autoRenew: boolean
  /** A free trial that converts to a paid plan on firstRenewalDate. */
  isTrial: boolean
  cancelUrl: string
  /** Member number, account e-mail or policy number quoted in the notice. */
  accountRef: string
  /** Postal address of the provider, used for mailed and certified notices. */
  providerAddress: string
  notes: string
  status: 'active' | 'cancelled'
  cancelledOn: string
  /** Demo/example contracts are fictional and never synced to an account. */
  isExample: boolean
  createdAt: string
  updatedAt: string
}

export interface Window {
  renewalDate: string
  receiptByDate: string
  submitByDate: string
  daysLeft: number
}

export interface CoolingOffResult {
  ruleId: string
  title: string
  statute: string
  url: string
  /** The last day the statutory right can be exercised. */
  endsOn: string
  daysLeft: number
  active: boolean
}

export interface SecondChance {
  ruleId: string
  title: string
  statute: string
  /** Last day the post-renewal right can be used, or null when it has no fixed end. */
  lastDay: string | null
  daysLeft: number | null
  says: string
  source: string
}

export interface DeadlineResult {
  /** The renewal the deadline is calculated for (rolled forward past today). */
  renewalDate: string
  /** Renewal date minus the notice period: the day the notice must have arrived by. */
  receiptByDate: string
  /** The day the notice must actually land (rolled back for staffed channels). */
  arrivalByDate: string
  /** The day to send the notice (delivery buffer and business-day roll applied). */
  submitByDate: string
  /** Calendar days from today to submitByDate. Negative when the deadline has passed. */
  daysLeft: number
  status: DeadlineStatus
  /** Business days added for the delivery channel (mail 3, certified 5, others 0). */
  bufferBusinessDays: number
  /** True when submitByDate was moved back to a business day. */
  rolled: boolean
  /** The date before the roll, or null when no roll happened. */
  rolledFrom: string | null
  /** The renewal date's cycle has been skipped this many times to get past today. */
  cyclesRolled: number
  atRiskAmount: number
  annualCost: number
  /** When the current cycle's deadline is missed, the next usable window (if any). */
  nextWindow: Window | null
  /** True when autoRenew is off and the end date has already passed. */
  ended: boolean
  coolingOff: CoolingOffResult | null
  /** The most recent renewal that already took effect, when the contract auto-renews. */
  lastRenewalDate: string | null
  /** Post-renewal rights that may still be open after the renewal has happened. */
  secondChance: SecondChance[]
  /** Human-readable derivation, one step per line. */
  explain: string[]
}

export interface Rule {
  id: string
  jurisdiction: Region
  /** Categories the rule applies to, or 'any'. */
  categories: Category[] | 'any'
  kind: 'cooling-off' | 'renewal-window'
  title: string
  short: string
  detail: string
  statute: string
  url: string
  verifiedOn: string
  /** Restricts cooling-off rules to a sales channel. */
  applies?: 'door-to-door' | 'distance-or-off-premises' | 'always'
  /** Days of the right. */
  days: number
  unit: 'calendar' | 'business'
  /** Where the clock starts. */
  anchor: 'contract-date' | 'after-first-business-day' | 'renewal-effective'
  /** Which calendar decides what counts as a business day for this statute. */
  calendar: CalendarId
  /** For renewal-window rules: which cycle they cover. */
  cycles?: Cycle[]
}
