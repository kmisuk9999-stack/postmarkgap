// Local-first state. Every scope has its own localStorage key so boards never mix:
//
//   cancelby:v2:guest       what a visitor builds without an account (includes the example board)
//   cancelby:v2:user:<id>   one signed-in account's board, keyed by the account's user id
//
// Example contracts carry `isExample: true`. They are fictional demo rows, are never pushed to
// the database, and are stripped out before anything is uploaded.

import { addDays, isIsoDate } from '../engine/dates'
import type { Contract, Region } from '../engine/types'

export const GUEST_STORAGE_KEY = 'cancelby:v2:guest'
export const USER_STORAGE_PREFIX = 'cancelby:v2:user:'
export const STORAGE_KEY = GUEST_STORAGE_KEY

/** The localStorage key for a scope: null = guest, a user id = that account's own board. */
export function storageKeyFor(userId: string | null): string {
  return userId ? `${USER_STORAGE_PREFIX}${userId}` : GUEST_STORAGE_KEY
}

export interface AppSettings {
  displayName: string
  defaultJurisdiction: Region
  currency: string
  theme: 'auto' | 'light' | 'dark'
}

export interface AppState {
  version: 2
  contracts: Contract[]
  /** contract id → ids of ticked checklist items */
  checks: Record<string, string[]>
  settings: AppSettings
  /** True once the board has been opened, so an emptied board is not re-seeded. */
  seeded: boolean
}

export const DEFAULT_SETTINGS: AppSettings = {
  displayName: '',
  defaultJurisdiction: 'US',
  currency: 'USD',
  theme: 'auto',
}

export function emptyState(): AppState {
  return { version: 2, contracts: [], checks: {}, settings: { ...DEFAULT_SETTINGS }, seeded: true }
}

let counter = 0
export function newId(): string {
  const c = typeof crypto !== 'undefined' ? crypto : undefined
  if (c && typeof c.randomUUID === 'function') return c.randomUUID()
  counter += 1
  return `c-${Date.now().toString(36)}-${counter}-${Math.random().toString(36).slice(2, 8)}`
}

const CATEGORIES = new Set(['fitness', 'subscription', 'insurance', 'lease', 'membership', 'warranty', 'other'])
const CYCLES = new Set(['weekly', 'monthly', 'quarterly', 'semiannual', 'annual'])
const METHODS = new Set(['online', 'email', 'phone', 'in-person', 'mail', 'certified'])
const SALES_CHANNELS = new Set(['online', 'phone', 'mail', 'in-person', 'at-home'])
const REGIONS = new Set(['US', 'US-CA', 'US-NY', 'US-FL', 'US-IL', 'EU', 'UK', 'KR', 'OTHER'])

export function makeContract(partial: Partial<Contract>, today: string): Contract {
  const nowIso = new Date().toISOString()
  const startDate = typeof partial.startDate === 'string' && isIsoDate(partial.startDate) ? partial.startDate : today
  const firstRenewalDate =
    typeof partial.firstRenewalDate === 'string' && isIsoDate(partial.firstRenewalDate)
      ? partial.firstRenewalDate
      : addDays(today, 30)
  const amount = Number.isFinite(partial.amount) ? Math.max(0, Number(partial.amount)) : 0
  const notice = Number.isFinite(partial.noticePeriodDays)
    ? Math.min(730, Math.max(0, Math.round(Number(partial.noticePeriodDays))))
    : 30
  return {
    id: partial.id ?? newId(),
    name: partial.name ?? '',
    provider: partial.provider ?? '',
    category: partial.category && CATEGORIES.has(partial.category) ? partial.category : 'subscription',
    amount,
    currency: partial.currency ?? 'USD',
    cycle: partial.cycle && CYCLES.has(partial.cycle) ? partial.cycle : 'monthly',
    startDate,
    firstRenewalDate,
    noticePeriodDays: notice,
    noticeMethod: partial.noticeMethod && METHODS.has(partial.noticeMethod) ? partial.noticeMethod : 'online',
    channel: partial.channel && SALES_CHANNELS.has(partial.channel) ? partial.channel : 'online',
    jurisdiction: partial.jurisdiction && REGIONS.has(partial.jurisdiction) ? partial.jurisdiction : 'US',
    autoRenew: partial.autoRenew ?? true,
    isTrial: partial.isTrial ?? false,
    cancelUrl: partial.cancelUrl ?? '',
    accountRef: partial.accountRef ?? '',
    providerAddress: partial.providerAddress ?? '',
    notes: partial.notes ?? '',
    status: partial.status === 'cancelled' ? 'cancelled' : 'active',
    cancelledOn: partial.cancelledOn ?? '',
    isExample: partial.isExample === true,
    createdAt: partial.createdAt ?? nowIso,
    updatedAt: partial.updatedAt ?? nowIso,
  }
}

/**
 * The example board: eight fictional contracts, all flagged `isExample: true`.
 * Every name, provider, amount and date is made up. The dates are relative to today so the
 * board shows every state on any day:
 *   A urgent · B renewed 6 days ago, NY way out open · C converting trial · D on the radar
 *   E/F comfortable · G window passed with a next window · H Korean gym (continuing contract)
 */
export function demoContracts(today: string): Contract[] {
  const stamp = new Date().toISOString()
  const base: Partial<Contract> = {
    createdAt: stamp,
    updatedAt: stamp,
    currency: 'USD',
    status: 'active',
    isExample: true,
  }
  return [
    makeContract(
      {
        ...base,
        id: 'example-a-storage',
        name: 'Example A · Storage',
        provider: 'Fictional storage service',
        category: 'subscription',
        amount: 19.99,
        cycle: 'monthly',
        startDate: addDays(today, -412),
        firstRenewalDate: addDays(today, 2),
        noticePeriodDays: 1,
        noticeMethod: 'online',
        channel: 'online',
        jurisdiction: 'US',
        cancelUrl: 'https://example.com/account/billing',
        accountRef: 'EX-A-0001',
        notes: 'Fictional example. Monthly storage plan; cancel from Billing → Plan.',
      },
      today,
    ),
    makeContract(
      {
        ...base,
        id: 'example-b-gym-renewal',
        name: 'Example B · Gym membership (NY, annual)',
        provider: 'Fictional health club',
        category: 'fitness',
        amount: 480,
        cycle: 'annual',
        startDate: addDays(today, -371),
        firstRenewalDate: addDays(today, -6),
        noticePeriodDays: 30,
        noticeMethod: 'mail',
        channel: 'in-person',
        jurisdiction: 'US-NY',
        accountRef: 'EX-B-0002',
        providerAddress: 'P.O. Box 0000\nAlbany, NY 00000',
        notes:
          'Fictional example. An annual New York gym membership that renewed 6 days ago. The pre-renewal notice deadline has passed, but New York law lets a member ask to cancel within 15 business days after an annual renewal.',
      },
      today,
    ),
    makeContract(
      {
        ...base,
        id: 'example-c-photo-trial',
        name: 'Example C · Photo trial',
        provider: 'Fictional photo editor',
        category: 'subscription',
        amount: 11.99,
        cycle: 'monthly',
        startDate: addDays(today, -10),
        firstRenewalDate: addDays(today, 4),
        noticePeriodDays: 0,
        noticeMethod: 'online',
        channel: 'online',
        jurisdiction: 'EU',
        isTrial: true,
        cancelUrl: 'https://example.com/account/subscription',
        accountRef: 'EX-C-0003',
        notes: 'Fictional example. 30-day free trial started online; converts to a paid plan when the trial ends.',
      },
      today,
    ),
    makeContract(
      {
        ...base,
        id: 'example-d-studio-pass',
        name: 'Example D · Studio pass',
        provider: 'Fictional studio',
        category: 'membership',
        amount: 45,
        cycle: 'monthly',
        startDate: addDays(today, -120),
        firstRenewalDate: addDays(today, 30),
        noticePeriodDays: 14,
        noticeMethod: 'email',
        channel: 'online',
        jurisdiction: 'US-IL',
        accountRef: 'EX-D-0004',
        providerAddress: 'membership@example.com',
        notes: 'Fictional example. 14 days written notice by email per the membership terms.',
      },
      today,
    ),
    makeContract(
      {
        ...base,
        id: 'example-e-insurance',
        name: 'Example E · Insurance',
        provider: 'Fictional mutual insurer',
        category: 'insurance',
        amount: 612,
        cycle: 'annual',
        startDate: addDays(today, -270),
        firstRenewalDate: addDays(today, 96),
        noticePeriodDays: 60,
        noticeMethod: 'mail',
        channel: 'phone',
        jurisdiction: 'US-NY',
        accountRef: 'EX-E-0005',
        providerAddress: 'P.O. Box 0000\nAlbany, NY 00000',
        notes: 'Fictional example. Annual policy; cancel at least 60 days before the renewal date by mail.',
      },
      today,
    ),
    makeContract(
      {
        ...base,
        id: 'example-f-lease',
        name: 'Example F · Apartment lease',
        provider: 'Fictional property co.',
        category: 'lease',
        amount: 1450,
        cycle: 'monthly',
        startDate: addDays(today, -305),
        firstRenewalDate: addDays(today, 110),
        noticePeriodDays: 60,
        noticeMethod: 'certified',
        channel: 'in-person',
        jurisdiction: 'US',
        accountRef: 'Unit 0X',
        providerAddress: 'Fictional property co.\nAttn: Leasing office\nP.O. Box 0000',
        notes: 'Fictional example. Notice of non-renewal 60 days before the lease end date.',
      },
      today,
    ),
    makeContract(
      {
        ...base,
        id: 'example-g-gym-missed',
        name: 'Example G · Gym membership (missed)',
        provider: 'Fictional gym LLC',
        category: 'fitness',
        amount: 59,
        cycle: 'monthly',
        startDate: addDays(today, -400),
        firstRenewalDate: addDays(today, 4),
        noticePeriodDays: 30,
        noticeMethod: 'email',
        channel: 'online',
        jurisdiction: 'US-CA',
        accountRef: 'EX-G-0007',
        providerAddress: 'cancel@example.com',
        notes: 'Fictional example. The deadline for this cycle has already passed.',
      },
      today,
    ),
    makeContract(
      {
        ...base,
        id: 'example-h-korean-gym',
        name: 'Example H · 헬스장 회원권 (KR)',
        provider: '예시 헬스장',
        category: 'fitness',
        amount: 120000,
        currency: 'KRW',
        cycle: 'monthly',
        startDate: addDays(today, -200),
        firstRenewalDate: addDays(today, 20),
        noticePeriodDays: 7,
        noticeMethod: 'email',
        channel: 'online',
        jurisdiction: 'KR',
        accountRef: 'EX-H-0008',
        providerAddress: 'cancel@example.com',
        notes: 'Fictional example. Korean monthly gym membership; continuing contracts can generally be ended mid-term with a capped fee.',
      },
      today,
    ),
  ]
}

export function seedState(today: string): AppState {
  return {
    version: 2,
    contracts: demoContracts(today),
    checks: {},
    settings: { ...DEFAULT_SETTINGS },
    seeded: true,
  }
}

/** A fresh, empty personal board for a signed-in account (examples are never auto-loaded here). */
export function newUserState(): AppState {
  return emptyState()
}

function isContractLike(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object') return false
  const c = value as Record<string, unknown>
  return typeof c.id === 'string' && c.id.length > 0 && c.id.length <= 80 && typeof c.name === 'string'
}

function safeUrl(value: unknown): string {
  if (typeof value !== 'string') return ''
  const trimmed = value.trim()
  if (!/^https?:\/\//i.test(trimmed)) return ''
  try {
    const url = new URL(trimmed)
    if (url.username || url.password) return ''
    return url.toString()
  } catch {
    return ''
  }
}

function text(value: unknown, max = 2000): string {
  return typeof value === 'string' ? value.slice(0, max) : ''
}

/** Coerce a stored (possibly older, partial or hostile) record into a complete Contract. */
export function normalizeContract(raw: unknown, today: string): Contract | null {
  if (!isContractLike(raw)) return null
  const c = raw as Partial<Contract> & Record<string, unknown>
  const contract = makeContract(
    {
      ...c,
      id: c.id as string,
      name: text(c.name, 120),
      provider: text(c.provider, 120),
      amount: Number(c.amount),
      currency: typeof c.currency === 'string' && /^[A-Z]{3}$/.test(c.currency) ? c.currency : 'USD',
      noticePeriodDays: Number(c.noticePeriodDays ?? 30),
      cancelUrl: safeUrl(c.cancelUrl),
      accountRef: text(c.accountRef, 120),
      providerAddress: text(c.providerAddress, 300),
      notes: text(c.notes, 2000),
      isExample: c.isExample === true,
    },
    today,
  )
  if (!contract.name.trim()) return null
  return contract
}

function parseStored(raw: string, today: string): AppState | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
  const data = parsed as Partial<AppState>
  if (!Array.isArray(data.contracts)) return null
  if (data.contracts.length > 500) return null
  const seen = new Set<string>()
  const contracts: Contract[] = []
  for (const item of data.contracts) {
    const c = normalizeContract(item, today)
    if (!c || seen.has(c.id)) continue
    seen.add(c.id)
    contracts.push(c)
  }
  const checks: Record<string, string[]> = {}
  if (data.checks && typeof data.checks === 'object') {
    for (const [key, val] of Object.entries(data.checks)) {
      if (Array.isArray(val)) checks[key] = val.filter((v): v is string => typeof v === 'string').slice(0, 50)
    }
  }
  const settings: AppSettings = { ...DEFAULT_SETTINGS, ...(data.settings ?? {}) }
  if (!['auto', 'light', 'dark'].includes(settings.theme)) settings.theme = 'auto'
  return { version: 2, contracts, checks, settings, seeded: data.seeded !== false }
}

export function loadState(storage: Pick<Storage, 'getItem'> | null, key: string, today: string): AppState | null {
  if (!storage) return null
  try {
    const raw = storage.getItem(key)
    if (!raw) return null
    return parseStored(raw, today)
  } catch {
    return null
  }
}

export function saveState(storage: Pick<Storage, 'setItem'> | null, key: string, state: AppState): boolean {
  if (!storage) return false
  try {
    storage.setItem(key, JSON.stringify(state))
    return true
  } catch {
    // Quota or private-mode failures leave the in-memory state intact.
    return false
  }
}

export function upsertContract(state: AppState, contract: Contract): AppState {
  const exists = state.contracts.some((c) => c.id === contract.id)
  const contracts = exists
    ? state.contracts.map((c) => (c.id === contract.id ? contract : c))
    : [...state.contracts, contract]
  return { ...state, contracts }
}

export function removeContract(state: AppState, id: string): AppState {
  const checks = { ...state.checks }
  delete checks[id]
  return { ...state, contracts: state.contracts.filter((c) => c.id !== id), checks }
}

/** Remove the fictional example rows (and their ticks), keeping the visitor's own contracts. */
export function removeExamples(state: AppState): AppState {
  const checks: Record<string, string[]> = {}
  const contracts = state.contracts.filter((c) => {
    if (c.isExample) {
      delete checks[c.id]
      return false
    }
    return true
  })
  for (const c of contracts) {
    if (state.checks[c.id]) checks[c.id] = state.checks[c.id]
  }
  return { ...state, contracts, checks }
}

/** The visitor's own (non-example) contracts and their ticks — what can be copied into an account. */
export function personalPart(state: AppState): { contracts: Contract[]; checks: Record<string, string[]> } {
  const contracts = state.contracts.filter((c) => !c.isExample)
  const checks: Record<string, string[]> = {}
  for (const c of contracts) {
    if (state.checks[c.id]) checks[c.id] = state.checks[c.id]
  }
  return { contracts, checks }
}

/** Copy the visitor's own contracts into account state (never the example rows). */
export function copyPersonalInto(target: AppState, guest: AppState): { state: AppState; copied: number } {
  const { contracts, checks } = personalPart(guest)
  let state = target
  let copied = 0
  for (const c of contracts) {
    if (state.contracts.some((x) => x.id === c.id)) continue
    state = { ...state, contracts: [...state.contracts, { ...c, isExample: false }] }
    if (checks[c.id]) state = { ...state, checks: { ...state.checks, [c.id]: checks[c.id] } }
    copied += 1
  }
  return { state, copied }
}

export function toggleCheck(state: AppState, contractId: string, itemId: string): AppState {
  const current = state.checks[contractId] ?? []
  const next = current.includes(itemId) ? current.filter((i) => i !== itemId) : [...current, itemId]
  return { ...state, checks: { ...state.checks, [contractId]: next } }
}

export function markCancelled(state: AppState, id: string, today: string): AppState {
  return {
    ...state,
    contracts: state.contracts.map((c) =>
      c.id === id ? { ...c, status: 'cancelled', cancelledOn: today, updatedAt: new Date().toISOString() } : c,
    ),
  }
}

export function restoreActive(state: AppState, id: string): AppState {
  return {
    ...state,
    contracts: state.contracts.map((c) =>
      c.id === id ? { ...c, status: 'active', cancelledOn: '', updatedAt: new Date().toISOString() } : c,
    ),
  }
}

export function exportState(state: AppState): string {
  return JSON.stringify(state, null, 2)
}

/** Validate and load an exported board. Never trusts the file: bad fields are dropped, not merged. */
export function importState(json: string, today: string): AppState {
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    throw new Error('That file is not valid JSON.')
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('That file does not contain a PostmarkGap board.')
  }
  const data = parsed as Partial<AppState>
  if (!Array.isArray(data.contracts)) throw new Error('That file does not contain a PostmarkGap board.')
  if (data.contracts.length > 500) throw new Error('That file has more than 500 contracts.')
  const state = parseStored(JSON.stringify({ ...data, seeded: true }), today)
  if (!state) throw new Error('That file does not contain a PostmarkGap board.')
  // Example rows keep their flag and stay local; only the importer's own rows can sync.
  return state
}

export interface BoardSummary {
  active: number
  dueSoon: number
  atRiskNow: number
  /** The currency the at-risk total is expressed in (the most common one on the board). */
  atRiskCurrency: string
  /** Other currencies present on the board that are NOT added into atRiskNow. */
  atRiskOtherCurrencies: string[]
  nextDeadline: { contractId: string; name: string; daysLeft: number; submitByDate: string } | null
}

export function summarize(results: { contract: Contract; result: import('../engine/types').DeadlineResult }[]): BoardSummary {
  const active = results.filter((r) => r.contract.status === 'active')
  const dueSoon = active.filter((r) => ['urgent', 'today'].includes(r.result.status)).length
  // Never add different currencies together: total only the most common one.
  const currencyCounts = new Map<string, number>()
  for (const r of active) currencyCounts.set(r.contract.currency, (currencyCounts.get(r.contract.currency) ?? 0) + 1)
  let atRiskCurrency = 'USD'
  let bestCount = 0
  for (const [cur, n] of currencyCounts) {
    if (n > bestCount) {
      atRiskCurrency = cur
      bestCount = n
    }
  }
  const atRiskNow = active.reduce(
    (sum, r) =>
      r.result.status === 'missed' || r.contract.currency !== atRiskCurrency ? sum : sum + r.result.atRiskAmount,
    0,
  )
  const atRiskOtherCurrencies = [...currencyCounts.keys()].filter((c) => c !== atRiskCurrency)
  let nextDeadline: BoardSummary['nextDeadline'] = null
  for (const { contract, result } of active) {
    if (result.status === 'missed') continue
    if (!nextDeadline || result.daysLeft < nextDeadline.daysLeft) {
      nextDeadline = { contractId: contract.id, name: contract.name, daysLeft: result.daysLeft, submitByDate: result.submitByDate }
    }
  }
  return { active: active.length, dueSoon, atRiskNow, atRiskCurrency, atRiskOtherCurrencies, nextDeadline }
}
