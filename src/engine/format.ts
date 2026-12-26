import type { Category, Cycle, DeadlineStatus, NoticeMethod, SalesChannel } from './types'
import { parseIso } from './dates'

const DATE_FMT = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
})

const DATE_SHORT_FMT = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
})

const WEEKDAY_FMT = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'UTC' })

/** "Fri, Dec 12, 2026" */
export function formatDate(iso: string): string {
  return DATE_FMT.format(parseIso(iso))
}

/** "Dec 12" */
export function formatShortDate(iso: string): string {
  return DATE_SHORT_FMT.format(parseIso(iso))
}

/** "Friday" */
export function formatWeekday(iso: string): string {
  return WEEKDAY_FMT.format(parseIso(iso))
}

export function formatMoney(amount: number, currency: string): string {
  const value = Number.isFinite(amount) ? amount : 0
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(value)
  } catch {
    return `${currency} ${value.toFixed(2)}`
  }
}

export function formatSignedDays(days: number): string {
  if (days === 0) return 'today'
  if (days === 1) return 'tomorrow'
  if (days === -1) return 'yesterday'
  if (days > 0) return `in ${days} days`
  return `${Math.abs(days)} days ago`
}

export const STATUS_META: Record<DeadlineStatus, { label: string; sentence: string }> = {
  safe: { label: 'Comfortable', sentence: 'More than 30 days of runway.' },
  watch: { label: 'On the radar', sentence: 'Inside 30 days: pick a day to send the notice.' },
  urgent: { label: 'Act this week', sentence: 'Seven days or less. Send the notice now.' },
  today: { label: 'Day to act', sentence: 'Today is the day to act on the notice.' },
  missed: { label: 'Window passed', sentence: 'The notice deadline for this cycle has passed.' },
}

export const CATEGORY_LABEL: Record<Category, string> = {
  fitness: 'Gym / fitness',
  subscription: 'Subscription',
  insurance: 'Insurance',
  lease: 'Lease / rent',
  membership: 'Membership',
  warranty: 'Warranty plan',
  other: 'Other',
}

export const CYCLE_LABEL: Record<Cycle, string> = {
  weekly: 'week',
  monthly: 'month',
  quarterly: 'quarter',
  semiannual: '6 months',
  annual: 'year',
}

export const CYCLE_OPTIONS: { id: Cycle; label: string }[] = [
  { id: 'weekly', label: 'Every week' },
  { id: 'monthly', label: 'Every month' },
  { id: 'quarterly', label: 'Every 3 months' },
  { id: 'semiannual', label: 'Every 6 months' },
  { id: 'annual', label: 'Every year' },
]

export const METHOD_LABEL: Record<NoticeMethod, string> = {
  online: 'Online',
  email: 'Email',
  phone: 'Phone',
  'in-person': 'In person',
  mail: 'First-class mail',
  certified: 'Certified mail',
}

export const CHANNEL_LABEL: Record<SalesChannel, string> = {
  online: 'Online',
  phone: 'By phone',
  mail: 'By mail order',
  'in-person': 'In a store',
  'at-home': 'At home',
}

export const METHOD_OPTIONS: { id: NoticeMethod; label: string; hint: string }[] = [
  { id: 'online', label: 'Online / in the app', hint: 'Sent the moment you click, with no transit time.' },
  { id: 'email', label: 'Email', hint: 'Counted on the day you send it.' },
  { id: 'phone', label: 'Phone', hint: 'Call during their office hours; follow up in writing.' },
  { id: 'in-person', label: 'In person', hint: 'Hand it over during opening hours and get a receipt.' },
  { id: 'mail', label: 'First-class mail', hint: 'Allow 3 business days in the post.' },
  { id: 'certified', label: 'Certified mail', hint: 'Allow 5 business days in the post, with a signed receipt.' },
]
