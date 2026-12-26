import { describe, expect, it } from 'vitest'
import { computeDeadline, hasWayOut } from '../engine/deadline'
import {
  GUEST_STORAGE_KEY,
  STORAGE_KEY,
  copyPersonalInto,
  demoContracts,
  emptyState,
  exportState,
  importState,
  loadState,
  makeContract,
  markCancelled,
  newUserState,
  personalPart,
  removeContract,
  removeExamples,
  restoreActive,
  saveState,
  seedState,
  storageKeyFor,
  summarize,
  toggleCheck,
  upsertContract,
} from './state'

const TODAY = '2026-12-26'

function memoryStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length() {
      return map.size
    },
    clear: () => map.clear(),
    getItem: (k: string) => map.get(k) ?? null,
    key: (i: number) => [...map.keys()][i] ?? null,
    removeItem: (k: string) => void map.delete(k),
    setItem: (k: string, v: string) => void map.set(k, v),
  }
}

describe('local state', () => {
  it('seeds an example board with eight fictional contracts covering every status', () => {
    const state = seedState(TODAY)
    expect(state.contracts).toHaveLength(8)
    expect(state.contracts.every((c) => c.isExample)).toBe(true)
    const results = state.contracts.map((contract) => ({ contract, result: computeDeadline(contract, TODAY) }))
    const statuses = results.map((r) => r.result.status)
    expect(statuses).toContain('urgent')
    expect(statuses).toContain('watch')
    expect(statuses).toContain('safe')
    expect(statuses).toContain('missed')
    expect(new Set(state.contracts.map((c) => c.id)).size).toBe(8)
  })

  it('gives the New York annual gym a post-renewal way out six days after renewal', () => {
    const state = seedState(TODAY)
    const gym = state.contracts.find((c) => c.id === 'example-b-gym-renewal')!
    const result = computeDeadline(gym, TODAY)
    expect(result.lastRenewalDate).toBe('2026-12-20')
    expect(result.secondChance.map((c) => c.ruleId)).toEqual(['us-ny-gym-renewal'])
    expect(result.secondChance[0].lastDay).toBe('2027-01-08')
    expect(hasWayOut(result)).toBe(true)
  })

  it('uses neutral example names, not real or colliding brands', () => {
    const names = demoContracts(TODAY).map((c) => c.name)
    expect(names.every((n) => n.startsWith('Example '))).toBe(true)
    expect(names.join(' ')).not.toMatch(/CloudVault|Peak Fitness|Settle Studio|Harbor Mutual|Lumen|City Gym|PhotoEditor/)
  })

  it('builds demo dates relative to today', () => {
    const a = demoContracts(TODAY)
    const b = demoContracts('2027-03-01')
    expect(a[0].firstRenewalDate).toBe('2026-12-28')
    expect(b[0].firstRenewalDate).toBe('2027-03-03')
  })

  it('round-trips through the guest storage key', () => {
    const storage = memoryStorage()
    const state = seedState(TODAY)
    expect(saveState(storage, GUEST_STORAGE_KEY, state)).toBe(true)
    expect(storage.getItem(STORAGE_KEY)).toContain('example-b-gym-renewal')
    const loaded = loadState(storage, GUEST_STORAGE_KEY, TODAY)
    expect(loaded?.contracts).toHaveLength(8)
    expect(loaded?.contracts[0].name).toBe('Example A · Storage')
    expect(loaded?.contracts[0].isExample).toBe(true)
    expect(loaded?.seeded).toBe(true)
  })

  it('separates the guest key from every user key', () => {
    expect(storageKeyFor(null)).toBe('cancelby:v2:guest')
    expect(storageKeyFor('user-123')).toBe('cancelby:v2:user:user-123')
    expect(storageKeyFor('user-123')).not.toBe(storageKeyFor('user-456'))
    const storage = memoryStorage()
    const guest = seedState(TODAY)
    const user = newUserState()
    saveState(storage, storageKeyFor(null), guest)
    saveState(storage, storageKeyFor('user-123'), user)
    expect(loadState(storage, storageKeyFor('user-123'), TODAY)?.contracts).toHaveLength(0)
    expect(loadState(storage, storageKeyFor('user-456'), TODAY)).toBeNull()
    expect(loadState(storage, storageKeyFor(null), TODAY)?.contracts).toHaveLength(8)
  })

  it('returns null for missing or broken storage', () => {
    const storage = memoryStorage()
    expect(loadState(storage, GUEST_STORAGE_KEY, TODAY)).toBeNull()
    storage.setItem(GUEST_STORAGE_KEY, '{not json')
    expect(loadState(storage, GUEST_STORAGE_KEY, TODAY)).toBeNull()
    expect(loadState(null, GUEST_STORAGE_KEY, TODAY)).toBeNull()
  })

  it('fills defaults for partial stored records and drops unsafe URLs', () => {
    const storage = memoryStorage()
    storage.setItem(
      GUEST_STORAGE_KEY,
      JSON.stringify({
        contracts: [
          { id: 'x', name: 'Old record', firstRenewalDate: '2027-01-01', cancelUrl: 'javascript:alert(1)' },
          { id: 'y', name: 'Bad date', firstRenewalDate: 'not-a-date', startDate: 'nope' },
        ],
      }),
    )
    const loaded = loadState(storage, GUEST_STORAGE_KEY, TODAY)
    expect(loaded?.contracts[0]).toMatchObject({
      id: 'x',
      category: 'subscription',
      noticePeriodDays: 30,
      noticeMethod: 'online',
      jurisdiction: 'US',
      status: 'active',
      isExample: false,
      cancelUrl: '',
    })
    expect(loaded?.contracts[0].channel).toBe('online')
    expect(loaded?.contracts[1].firstRenewalDate).toBe('2027-01-25') // 30 days from today
    expect(loaded?.contracts[1].startDate).toBe(TODAY)
  })

  it('upserts, removes and toggles checks without mutating the old state', () => {
    const state = seedState(TODAY)
    const added = upsertContract(state, makeContract({ name: 'New thing' }, TODAY))
    expect(added.contracts).toHaveLength(9)
    expect(state.contracts).toHaveLength(8)

    const toggled = toggleCheck(added, added.contracts[0].id, 'confirmation')
    expect(toggled.checks[added.contracts[0].id]).toEqual(['confirmation'])
    const untoggled = toggleCheck(toggled, added.contracts[0].id, 'confirmation')
    expect(untoggled.checks[added.contracts[0].id]).toEqual([])

    const removed = removeContract(toggled, added.contracts[0].id)
    expect(removed.contracts).toHaveLength(8)
    expect(removed.checks[added.contracts[0].id]).toBeUndefined()
  })

  it('marks a contract cancelled and can restore it', () => {
    const state = seedState(TODAY)
    const cancelled = markCancelled(state, 'example-b-gym-renewal', TODAY)
    const row = cancelled.contracts.find((c) => c.id === 'example-b-gym-renewal')
    expect(row?.status).toBe('cancelled')
    expect(row?.cancelledOn).toBe(TODAY)
    const restored = restoreActive(cancelled, 'example-b-gym-renewal')
    expect(restored.contracts.find((c) => c.id === 'example-b-gym-renewal')?.status).toBe('active')
  })

  it('removes the example rows on "Start my own" but keeps personal contracts', () => {
    const state = seedState(TODAY)
    const mine = makeContract({ id: 'mine', name: 'My gym' }, TODAY)
    const withMine = upsertContract(state, mine)
    const started = removeExamples(withMine)
    expect(started.contracts.map((c) => c.id)).toEqual(['mine'])
    expect(started.contracts[0].isExample).toBe(false)
  })

  it('copies only the visitor’s own contracts into an account, never example rows', () => {
    const guest = seedState(TODAY)
    const mine = makeContract({ id: 'mine', name: 'My gym' }, TODAY)
    const withMine = toggleCheck(upsertContract(guest, mine), 'mine', 'confirmation')
    expect(personalPart(withMine).contracts).toHaveLength(1)
    const user = newUserState()
    const { state: copied, copied: n } = copyPersonalInto(user, withMine)
    expect(n).toBe(1)
    expect(copied.contracts.map((c) => c.id)).toEqual(['mine'])
    expect(copied.checks['mine']).toEqual(['confirmation'])
    // Copying again does not duplicate.
    expect(copyPersonalInto(copied, withMine).copied).toBe(0)
  })

  it('exports and imports a board', () => {
    const state = seedState(TODAY)
    const json = exportState(state)
    const back = importState(json, TODAY)
    expect(back.contracts).toHaveLength(8)
    expect(back.contracts.every((c) => c.isExample)).toBe(true)
    expect(back.settings.theme).toBe('auto')
    expect(() => importState('nope', TODAY)).toThrow('valid JSON')
    expect(() => importState('{"contracts": 5}', TODAY)).toThrow('PostmarkGap board')
    expect(() => importState('[]', TODAY)).toThrow('PostmarkGap board')
    const huge = JSON.stringify({ contracts: Array.from({ length: 501 }, (_, i) => ({ id: `id${i}`, name: 'x' })) })
    expect(() => importState(huge, TODAY)).toThrow('500')
  })

  it('sanitises imported contracts: drops duplicates and unsafe links', () => {
    const json = JSON.stringify({
      contracts: [
        { id: 'a', name: 'One', firstRenewalDate: '2027-01-10', cancelUrl: 'javascript:alert(1)' },
        { id: 'a', name: 'Duplicate', firstRenewalDate: '2027-01-11' },
        { id: 'b', name: 'Two', firstRenewalDate: '2027-01-12', cancelUrl: 'https://example.com/cancel' },
      ],
    })
    const state = importState(json, TODAY)
    expect(state.contracts.map((c) => c.id)).toEqual(['a', 'b'])
    expect(state.contracts[0].cancelUrl).toBe('')
    expect(state.contracts[1].cancelUrl).toBe('https://example.com/cancel')
  })

  it('summarises the board without adding different currencies together', () => {
    const state = seedState(TODAY)
    const results = state.contracts.map((contract) => ({ contract, result: computeDeadline(contract, TODAY) }))
    const summary = summarize(results)
    expect(summary.active).toBe(8)
    expect(summary.dueSoon).toBeGreaterThanOrEqual(2)
    expect(summary.atRiskCurrency).toBe('USD')
    expect(summary.atRiskOtherCurrencies).toEqual(['KRW'])
    expect(summary.atRiskNow).toBeLessThan(4000) // the KRW 120,000 is not added in
    expect(summary.atRiskNow).toBeGreaterThan(0)
    expect(summary.nextDeadline).not.toBeNull()
    expect(summary.nextDeadline!.daysLeft).toBeLessThanOrEqual(2)
    const missed = results.filter((r) => r.result.status === 'missed')
    expect(missed).toHaveLength(1)
  })

  it('starts empty without seeding when the board was cleared', () => {
    expect(emptyState().contracts).toEqual([])
    expect(emptyState().seeded).toBe(true)
    expect(newUserState().contracts).toEqual([])
  })
})
