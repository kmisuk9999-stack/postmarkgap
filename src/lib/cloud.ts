// AWS Amplify (Gen 3) backend adapter.
//
// Amplify injects AMPLIFY_BACKEND_URL and AMPLIFY_BACKEND_PUBLISHABLE_KEY at build time
// (see vite.config.ts). The URL points at the app's own backend branch, which serves a
// BetterAuth sign-in service and a PostgREST-compatible data API on top of Postgres.
//
// Row level security on `public.contracts` (migrations/20261226090000_create_contracts.sql) keeps
// every row to its owner: auth.uid() = owner_id. The table's primary key is (owner_id, id), so
// two users can hold rows with the same client id (for example the same example-board id) and an
// upsert is always scoped to the signed-in owner: onConflict: 'owner_id,id'.
//
// When the two build values are empty — a local checkout or the guest demo — the app runs on
// localStorage alone.

import { createClient } from '@aws-amplifygen3/backend-client-js'
import type { Contract } from '../engine/types'
import { makeContract } from '../store/state'

declare const __AMPLIFY_BACKEND_URL__: string
declare const __AMPLIFY_BACKEND_PUBLISHABLE_KEY__: string

const BACKEND_URL = typeof __AMPLIFY_BACKEND_URL__ === 'string' ? __AMPLIFY_BACKEND_URL__ : ''
const PUBLISHABLE_KEY =
  typeof __AMPLIFY_BACKEND_PUBLISHABLE_KEY__ === 'string' ? __AMPLIFY_BACKEND_PUBLISHABLE_KEY__ : ''

export function isCloudConfigured(): boolean {
  return Boolean(BACKEND_URL && PUBLISHABLE_KEY)
}

export interface CloudError {
  code: string
  message: string
}

export interface CloudSession {
  userId: string
  email: string | null
}

/* eslint-disable @typescript-eslint/no-explicit-any */
interface AuthResult {
  data?: any
  error?: { code?: string; message?: string; status?: number } | null
}

interface CloudClient {
  from(table: string): any
  auth: {
    signUp: { email(input: { email: string; password: string; name?: string }): Promise<AuthResult> }
    signIn: { email(input: { email: string; password: string }): Promise<AuthResult> }
    signOut(): Promise<AuthResult>
    getSession(): Promise<AuthResult>
  }
}

let cached: CloudClient | null = null

function cloud(): CloudClient {
  if (!isCloudConfigured()) throw new Error('Cloud sync is not configured in this build.')
  if (!cached) cached = createClient(BACKEND_URL, PUBLISHABLE_KEY) as unknown as CloudClient
  return cached
}

const TEXT: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: 'That email and password do not match.',
  invalid_credential: 'That email and password do not match.',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'That email already has an account. Sign in instead.',
  USER_ALREADY_EXISTS: 'That email already has an account. Sign in instead.',
  PASSWORD_TOO_SHORT: 'Use at least 8 characters.',
  EMAIL_NOT_VERIFIED: 'Check your inbox to verify the email, then sign in.',
  over_request_rate_limit: 'Too many tries. Wait a minute, then try again.',
  EMAIL_PASSWORD_DISABLED: 'Email sign-in is turned off for this app.',
  EMAIL_PASSWORD_SIGN_UP_DISABLED: 'New accounts are turned off for this app.',
}
const OFFLINE = 'Sync is unavailable right now. Everything is still saved on this device.'

function toError(e: { code?: string; message?: string; status?: number } | null | undefined): CloudError {
  if (!e) return { code: 'unknown', message: OFFLINE }
  const code = e.code ?? (e.status === 401 ? 'invalid_credential' : 'unknown')
  const message = TEXT[code] ?? OFFLINE
  return { code, message }
}

function sessionFromResult(data: any): CloudSession | null {
  const user = data?.session?.user ?? data?.user ?? null
  const id = user?.id ?? user?.userId ?? null
  if (!id) return null
  return { userId: String(id), email: user?.email ?? null }
}

export interface CloudRow {
  id: string
  name: string
  provider: string | null
  category: string
  amount: number | string
  currency: string
  cycle: string
  start_date: string
  first_renewal_date: string
  notice_period_days: number
  notice_method: string
  channel: string
  jurisdiction: string
  auto_renew: boolean
  is_trial: boolean
  cancel_url: string | null
  account_ref: string | null
  provider_address: string | null
  notes: string | null
  status: string
  cancelled_on: string | null
  checklist: string[] | null
  created_at: string | null
  updated_at: string | null
}

/**
 * One row for the `contracts` table. `owner_id` is always the signed-in user's own id, so the
 * composite primary key (owner_id, id) and the upsert conflict target both have a value.
 * Example rows are never passed here.
 */
export function toRow(contract: Contract, checks: string[], ownerId: string): Record<string, unknown> {
  return {
    owner_id: ownerId,
    id: contract.id,
    name: contract.name,
    provider: contract.provider || null,
    category: contract.category,
    amount: contract.amount,
    currency: contract.currency,
    cycle: contract.cycle,
    start_date: contract.startDate,
    first_renewal_date: contract.firstRenewalDate,
    notice_period_days: contract.noticePeriodDays,
    notice_method: contract.noticeMethod,
    channel: contract.channel,
    jurisdiction: contract.jurisdiction,
    auto_renew: contract.autoRenew,
    is_trial: contract.isTrial,
    cancel_url: contract.cancelUrl || null,
    account_ref: contract.accountRef || null,
    provider_address: contract.providerAddress || null,
    notes: contract.notes || null,
    status: contract.status,
    cancelled_on: contract.cancelledOn || null,
    checklist: checks,
    created_at: contract.createdAt,
    updated_at: contract.updatedAt,
  }
}

export function fromRow(row: CloudRow, today: string): { contract: Contract; checks: string[] } {
  const contract = makeContract(
    {
      id: row.id,
      name: row.name ?? '',
      provider: row.provider ?? '',
      category: (row.category as Contract['category']) ?? 'subscription',
      amount: Number(row.amount ?? 0),
      currency: row.currency ?? 'USD',
      cycle: (row.cycle as Contract['cycle']) ?? 'monthly',
      startDate: row.start_date,
      firstRenewalDate: row.first_renewal_date,
      noticePeriodDays: Number(row.notice_period_days ?? 0),
      noticeMethod: (row.notice_method as Contract['noticeMethod']) ?? 'online',
      channel: (row.channel as Contract['channel']) ?? 'online',
      jurisdiction: (row.jurisdiction as Contract['jurisdiction']) ?? 'US',
      autoRenew: row.auto_renew ?? true,
      isTrial: row.is_trial ?? false,
      cancelUrl: row.cancel_url ?? '',
      accountRef: row.account_ref ?? '',
      providerAddress: row.provider_address ?? '',
      notes: row.notes ?? '',
      status: (row.status as Contract['status']) ?? 'active',
      cancelledOn: row.cancelled_on ?? '',
      isExample: false,
      createdAt: row.created_at ?? new Date().toISOString(),
      updatedAt: row.updated_at ?? new Date().toISOString(),
    },
    today,
  )
  return { contract, checks: Array.isArray(row.checklist) ? row.checklist : [] }
}

export interface ContractPayload {
  contract: Contract
  checks: string[]
}

export const cloudApi = {
  /** The signed-in user, or null. Reads the session, never throws. */
  async getSession(): Promise<CloudSession | null> {
    if (!isCloudConfigured()) return null
    try {
      const { data } = await cloud().auth.getSession()
      return sessionFromResult(data)
    } catch {
      return null
    }
  },

  async signUp(email: string, password: string): Promise<CloudError | null> {
    try {
      const { error } = await cloud().auth.signUp.email({
        email,
        password,
        name: email.split('@')[0] ?? email,
      })
      return error ? toError(error) : null
    } catch {
      return { code: 'network', message: OFFLINE }
    }
  },

  async signIn(email: string, password: string): Promise<CloudError | null> {
    try {
      const { error } = await cloud().auth.signIn.email({ email, password })
      return error ? toError(error) : null
    } catch {
      return { code: 'network', message: OFFLINE }
    }
  },

  async signOut(): Promise<CloudError | null> {
    try {
      const { error } = await cloud().auth.signOut()
      return error ? toError(error) : null
    } catch {
      return { code: 'network', message: OFFLINE }
    }
  },

  /** Every contract row this user owns (RLS filters to the signed-in user). Example rows never sync. */
  async pullContracts(today: string): Promise<{ rows: ContractPayload[]; error: CloudError | null }> {
    try {
      const { data, error } = await cloud()
        .from('contracts')
        .select('*')
        .order('created_at', { ascending: true })
      if (error) return { rows: [], error: toError(error) }
      const rows = ((data ?? []) as CloudRow[]).map((row) => fromRow(row, today))
      return { rows: rows.filter((r) => !r.contract.isExample), error: null }
    } catch {
      return { rows: [], error: { code: 'network', message: OFFLINE } }
    }
  },

  /**
   * Upsert personal contracts owned by `ownerId`. The composite conflict target is
   * (owner_id, id); example rows are filtered out here as a second line of defence.
   */
  async pushContracts(payloads: ContractPayload[], ownerId: string): Promise<CloudError | null> {
    const rows = payloads.filter((p) => !p.contract.isExample).map((p) => toRow(p.contract, p.checks, ownerId))
    if (rows.length === 0) return null
    try {
      const { error } = await cloud().from('contracts').upsert(rows, { onConflict: 'owner_id,id' })
      return error ? toError(error) : null
    } catch {
      return { code: 'network', message: OFFLINE }
    }
  },

  async deleteContract(id: string): Promise<CloudError | null> {
    try {
      const { error } = await cloud().from('contracts').delete().eq('id', id)
      return error ? toError(error) : null
    } catch {
      return { code: 'network', message: OFFLINE }
    }
  },
}

export type CloudApi = typeof cloudApi
