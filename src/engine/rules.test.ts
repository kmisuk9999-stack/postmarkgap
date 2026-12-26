import { describe, expect, it } from 'vitest'
import { RULES, coolingOffRulesFor, relevantRules, ruleAppliesToChannel, ruleById, rulesForRegion } from './rules'

describe('regulation dictionary', () => {
  it('gives every rule an official https source and a verification date', () => {
    expect(RULES.length).toBeGreaterThanOrEqual(10)
    for (const rule of RULES) {
      expect(rule.url.startsWith('https://')).toBe(true)
      expect(rule.statute.length).toBeGreaterThan(3)
      expect(rule.verifiedOn).toBe('2026-12-26')
      expect(rule.days).toBeGreaterThan(0)
      expect(['calendar', 'business']).toContain(rule.unit)
      expect(['us-federal', 'us-california', 'us-florida', 'il-open-days', 'calendar']).toContain(rule.calendar)
    }
  })

  it('gives each statute its own definition of a business day', () => {
    expect(ruleById('us-ftc-cooling-off')?.calendar).toBe('us-federal') // Saturdays count
    expect(ruleById('us-ca-health-studio')?.calendar).toBe('us-california') // Saturdays count
    expect(ruleById('us-fl-hydration')?.calendar).toBeUndefined()
    expect(ruleById('us-fl-health-studio')?.calendar).toBe('us-florida') // no weekends
    expect(ruleById('us-il-physical-fitness')?.calendar).toBe('il-open-days') // every day counts
    expect(ruleById('eu-consumer-rights-directive')?.calendar).toBe('calendar')
  })

  it('has unique ids', () => {
    expect(new Set(RULES.map((r) => r.id)).size).toBe(RULES.length)
    expect(ruleById('us-ca-health-studio')?.jurisdiction).toBe('US-CA')
    expect(ruleById('nope')).toBeUndefined()
  })

  it('matches the sales channel a rule covers', () => {
    const door = ruleById('us-ftc-cooling-off')!
    expect(ruleAppliesToChannel(door, 'at-home')).toBe(true)
    expect(ruleAppliesToChannel(door, 'online')).toBe(false)
    const eu = ruleById('eu-consumer-rights-directive')!
    expect(ruleAppliesToChannel(eu, 'online')).toBe(true)
    expect(ruleAppliesToChannel(eu, 'phone')).toBe(true)
    expect(ruleAppliesToChannel(eu, 'at-home')).toBe(true)
    expect(ruleAppliesToChannel(eu, 'in-person')).toBe(false)
  })

  it('returns California gym rules for a California gym', () => {
    const rules = coolingOffRulesFor('US-CA', 'fitness', 'in-person')
    expect(rules.map((r) => r.id)).toContain('us-ca-health-studio')
    expect(rules.map((r) => r.id)).not.toContain('us-ny-health-club')
    expect(rules.map((r) => r.id)).not.toContain('us-ftc-cooling-off')
  })

  it('keeps state rules out of other states', () => {
    const rules = coolingOffRulesFor('US', 'fitness', 'in-person')
    expect(rules).toEqual([])
    expect(coolingOffRulesFor('US-CA', 'subscription', 'online')).toEqual([])
    expect(coolingOffRulesFor('US-CA', 'fitness', 'at-home').map((r) => r.id)).toEqual([
      'us-ftc-cooling-off',
      'us-ca-health-studio',
    ])
  })

  it('lists the rules printed for a region, including federal ones for states', () => {
    const ca = relevantRules('US-CA').map((r) => r.id)
    expect(ca).toContain('us-ca-health-studio')
    expect(ca).toContain('us-ftc-cooling-off')
    expect(ca).not.toContain('uk-consumer-contracts')
    expect(rulesForRegion('KR').map((r) => r.id)).toEqual(['kr-ecommerce-act', 'kr-door-to-door-act'])
  })
})
