// The regulation dictionary. Every entry was read against the official text of the statute on
// 2026-12-26 and links straight to it. Rules only drive the statutory cooling-off banner and the
// "rule that applies" panel; the contractual deadline itself always comes from the user's own
// notice period, because that is what the contract says.

import type { Category, Region, Rule, SalesChannel } from './types'

export const REGIONS: { id: Region; label: string; hint: string }[] = [
  { id: 'US', label: 'United States (other states)', hint: 'US federal holidays' },
  { id: 'US-CA', label: 'California', hint: 'State + federal holidays' },
  { id: 'US-NY', label: 'New York', hint: 'State + federal holidays' },
  { id: 'US-FL', label: 'Florida', hint: 'State + federal holidays' },
  { id: 'US-IL', label: 'Illinois', hint: 'State + federal holidays' },
  { id: 'EU', label: 'European Union', hint: 'Weekends only' },
  { id: 'UK', label: 'United Kingdom', hint: 'England & Wales bank holidays' },
  { id: 'KR', label: 'South Korea', hint: 'Korean public holidays' },
  { id: 'OTHER', label: 'Somewhere else', hint: 'Weekends only' },
]

export const CATEGORIES: { id: Category; label: string; example: string }[] = [
  { id: 'fitness', label: 'Gym / fitness', example: 'Example B · Gym membership' },
  { id: 'subscription', label: 'Subscription', example: 'Example A · Storage' },
  { id: 'insurance', label: 'Insurance', example: 'Example E · Insurance' },
  { id: 'lease', label: 'Lease / rent', example: 'Example F · Apartment lease' },
  { id: 'membership', label: 'Membership / club', example: 'Example D · Studio pass' },
  { id: 'warranty', label: 'Warranty / service plan', example: 'Appliance Care Plan' },
  { id: 'other', label: 'Something else', example: 'Storage unit' },
]

export const VERIFIED_ON = '2026-12-26'

export const RULES: Rule[] = [
  {
    id: 'us-ftc-cooling-off',
    jurisdiction: 'US',
    categories: 'any',
    kind: 'cooling-off',
    title: 'FTC Cooling-Off Rule: 3 business days after a door-to-door sale',
    short:
      'If a seller sold to you at your home (or a hotel, workplace, fair), you can cancel until midnight of the 3rd business day.',
    detail:
      'Covers a sale, lease or rental of consumer goods or services of $25 or more made at your home, or $130 or more at a temporary location, when the seller solicits the sale in person and you agree away from the seller’s permanent place of business. Business days exclude Sundays and federal holidays. The seller must give you a cancellation form in duplicate; a refund is due within 10 business days of the seller receiving your notice. Insurance, securities and real estate are excluded.',
    statute: '16 CFR § 429.0–429.1',
    url: 'https://www.govinfo.gov/content/pkg/CFR-2026-title16-vol1/xhtml/CFR-2026-title16-vol1-part429.html',
    verifiedOn: VERIFIED_ON,
    applies: 'door-to-door',
    days: 3,
    unit: 'business',
    anchor: 'contract-date',
    calendar: 'us-federal',
  },
  {
    id: 'us-ca-health-studio',
    jurisdiction: 'US-CA',
    categories: ['fitness'],
    kind: 'cooling-off',
    title: 'California health studio: 5 business days to change your mind',
    short:
      'Cancel any gym or health studio contract for any reason before midnight of the 5th business day after signing.',
    detail:
      'Every health studio contract must say on its face that the buyer may cancel before midnight of the fifth business day, excluding Sundays and holidays. Send a signed and dated notice by first-class mail, by email from an address on file with the studio, or in person. Money is refunded within 10 days, less the pro-rated value of services already used. Bigger contracts carry longer windows: a total price of $1,500–$2,000 gives 20 days, $2,001–$2,500 gives 30 days, and $2,501 or more gives 45 days (Civil Code § 1812.85(d)).',
    statute: 'Cal. Civ. Code § 1812.85(b)–(e)',
    url: 'https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=CIV&sectionNum=1812.85.',
    verifiedOn: VERIFIED_ON,
    applies: 'always',
    days: 5,
    unit: 'business',
    anchor: 'contract-date',
    calendar: 'us-california',
  },
  {
    id: 'us-ny-health-club',
    jurisdiction: 'US-NY',
    categories: ['fitness'],
    kind: 'cooling-off',
    title: 'New York health club: 3 business days from receiving the contract',
    short: 'Cancel a health club contract without penalty within 3 business days of getting your copy.',
    detail:
      'The contract must be cancellable within three business days after you receive a copy of the written contract. Notice is in writing, signed by the buyer, and mailed by US mail or emailed to the address in the contract, with membership cards and contract forms returned. Money is refunded within 10 business days of the club receiving the notice. You may also cancel after that if you move more than 25 miles from a club, become significantly disabled for more than three months, or the club stops offering the services in the contract (GBL § 624(3)).',
    statute: 'N.Y. Gen. Bus. Law § 624(2)',
    url: 'https://www.nysenate.gov/legislation/laws/GBS/624',
    verifiedOn: VERIFIED_ON,
    applies: 'always',
    days: 3,
    unit: 'business',
    anchor: 'contract-date',
    calendar: 'us-federal',
  },
  {
    id: 'us-ny-renewal-annual',
    jurisdiction: 'US-NY',
    categories: ['fitness'],
    kind: 'renewal-window',
    title: 'New York: 15 business days after an annual gym renewal',
    short:
      'After the first term, a member can cancel an annually renewing gym contract within 15 business days after the renewal takes effect.',
    detail:
      'Where a health club contract renews annually, the contract must let you cancel the renewal if the request is made within 15 business days after the renewal takes effect. The club must accept cancellation by website, email, telephone, mail or in person, and must accept it through the website if you signed up there.',
    statute: 'N.Y. Gen. Bus. Law § 624(4)(b)–(d)',
    url: 'https://www.nysenate.gov/legislation/laws/GBS/624',
    verifiedOn: VERIFIED_ON,
    applies: 'always',
    days: 15,
    unit: 'business',
    anchor: 'renewal-effective',
    calendar: 'us-federal',
    cycles: ['annual'],
  },
  {
    id: 'us-ny-renewal-monthly',
    jurisdiction: 'US-NY',
    categories: ['fitness'],
    kind: 'renewal-window',
    title: 'New York: 3 business days after a monthly gym renewal',
    short:
      'After the first term, a member can cancel a monthly gym renewal within 3 business days after it takes effect.',
    detail:
      'Where a health club contract renews monthly, the contract must accept a cancellation of the renewal if the request is made within three business days after the renewal takes effect. A request made later cancels the next month instead.',
    statute: 'N.Y. Gen. Bus. Law § 624(4)(b)',
    url: 'https://www.nysenate.gov/legislation/laws/GBS/624',
    verifiedOn: VERIFIED_ON,
    applies: 'always',
    days: 3,
    unit: 'business',
    anchor: 'renewal-effective',
    calendar: 'us-federal',
    cycles: ['monthly'],
  },
  {
    id: 'us-fl-health-studio',
    jurisdiction: 'US-FL',
    categories: ['fitness'],
    kind: 'cooling-off',
    title: 'Florida health studio: 3 days, weekends and holidays excluded',
    short: 'Cancel a Florida health studio contract penalty-free within 3 days, excluding weekends and legal holidays.',
    detail:
      'Each health studio contract must allow penalty-free cancellation within 3 days, exclusive of holidays and weekends, of its making, by mailing or delivering written notice. The studio may keep the pro-rated value of any days already used, and refunds are issued within 30 days after the notice.',
    statute: 'Fla. Stat. § 501.017(1)(a)',
    url: 'https://www.flsenate.gov/Laws/Statutes/2026/501.017',
    verifiedOn: VERIFIED_ON,
    applies: 'always',
    days: 3,
    unit: 'business',
    anchor: 'contract-date',
    calendar: 'us-florida',
  },
  {
    id: 'us-il-physical-fitness',
    jurisdiction: 'US-IL',
    categories: ['fitness'],
    kind: 'cooling-off',
    title: 'Illinois physical fitness: 3 business days after the first business day',
    short: 'Cancel an Illinois gym contract within 3 business days after the first business day following signing.',
    detail:
      'Every physical fitness contract may be cancelled within 3 business days after the first business day after it is signed, with all money refunded. A plan bought at a facility that has not yet opened, or away from an existing facility, gets 7 calendar days. Notice is in writing, by certified or registered mail, online if you signed up online, or by the email address in the contract. Refunds are due within 30 days of receipt.',
    statute: '815 ILCS 645/6',
    url: 'https://www.ilga.gov/legislation/ilcs/fulltext.asp?DocName=081506450K6',
    verifiedOn: VERIFIED_ON,
    applies: 'always',
    days: 3,
    unit: 'business',
    anchor: 'after-first-business-day',
    calendar: 'il-open-days',
  },
  {
    id: 'eu-consumer-rights-directive',
    jurisdiction: 'EU',
    categories: 'any',
    kind: 'cooling-off',
    title: 'EU right of withdrawal: 14 days for distance and off-premises contracts',
    short: 'Bought online, by phone or at your door? You can withdraw for any reason within 14 days.',
    detail:
      'For a distance contract (online, phone, mail order) or an off-premises contract, the consumer has 14 days to withdraw without giving a reason. For service contracts the period runs from the day the contract is concluded (Art. 9(2)(a)). A clear statement or the model withdrawal form is enough, and it is enough to send the communication before the period ends (Art. 11). If the trader never told you about the right, the period extends by 12 months (Art. 10). Member States may extend the period to 30 days for unsolicited home visits (Art. 9(1a)).',
    statute: 'Directive 2011/83/EU, Art. 9–11',
    url: 'https://eur-lex.europa.eu/eli/dir/2011/83/oj/eng',
    verifiedOn: VERIFIED_ON,
    applies: 'distance-or-off-premises',
    days: 14,
    unit: 'calendar',
    anchor: 'contract-date',
    calendar: 'calendar',
  },
  {
    id: 'uk-consumer-contracts',
    jurisdiction: 'UK',
    categories: 'any',
    kind: 'cooling-off',
    title: 'UK right to cancel: 14 days for distance and off-premises contracts',
    short: 'You can cancel a distance or off-premises contract at any time in the 14-day cancellation period.',
    detail:
      'The cancellation period for a service contract or digital content ends 14 days after the day the contract is entered into (reg 30(2)). You cancel by telling the trader clearly; using the model cancellation form is optional. You are treated as cancelling in time if you send the communication before the period ends (reg 32(5)). If the trader did not give you the right-to-cancel information, the period is extended: by 14 days from when you do receive it, or otherwise to 12 months (reg 31).',
    statute: 'Consumer Contracts Regulations 2013, regs 29–32',
    url: 'https://www.legislation.gov.uk/uksi/2013/3134/regulation/29',
    verifiedOn: VERIFIED_ON,
    applies: 'distance-or-off-premises',
    days: 14,
    unit: 'calendar',
    anchor: 'contract-date',
    calendar: 'calendar',
  },
  {
    id: 'kr-ecommerce-act',
    jurisdiction: 'KR',
    categories: 'any',
    kind: 'cooling-off',
    title: '전자상거래법 청약철회: 계약 내용을 받은 날부터 7일',
    short: '온라인으로 산 상품·서비스는 계약 내용에 관한 서면을 받은 날부터 7일 안에 청약철회할 수 있습니다.',
    detail:
      '통신판매업자와 계약을 체결한 소비자는 계약 내용에 관한 서면을 받은 날부터 7일 이내에 청약철회를 할 수 있습니다. 아직 제공이 시작되지 않은 용역·디지털콘텐츠 부분은 철회할 수 있고, 표시·광고와 다르게 이행된 경우에는 3개월 이내, 알게 된 날부터 30일 이내에 철회할 수 있습니다. 서면으로 철회하면 그 의사표시를 담은 서면을 발송한 날에 효력이 생깁니다(제17조④).',
    statute: '전자상거래 등에서의 소비자보호에 관한 법률 제17조',
    url: 'https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EC%A0%84%EC%9E%90%EC%83%81%EA%B1%B0%EB%9E%98%EB%93%B1%EC%97%90%EC%84%9C%EC%9D%98%EC%86%8C%EB%B9%84%EC%9E%90%EB%B3%B4%ED%98%B8%EC%97%90%EA%B4%80%ED%95%9C%EB%B2%95%EB%A5%A0',
    verifiedOn: VERIFIED_ON,
    applies: 'distance-or-off-premises',
    days: 7,
    unit: 'calendar',
    anchor: 'contract-date',
    calendar: 'calendar',
  },
  {
    id: 'kr-door-to-door-act',
    jurisdiction: 'KR',
    categories: 'any',
    kind: 'cooling-off',
    title: '방문판매법 청약철회: 계약서를 받은 날부터 14일',
    short: '방문판매나 전화권유판매로 산 경우에는 계약서를 받은 날부터 14일 안에 청약철회할 수 있습니다.',
    detail:
      '방문판매 또는 전화권유판매의 방법으로 계약을 체결한 소비자는 계약서를 받은 날부터 14일 이내에 청약철회를 할 수 있습니다. 계약서를 받지 못했거나 사업자 주소를 알 수 없는 경우 등에는 주소를 안 날, 청약철회를 방해받은 경우에는 방해 행위가 끝난 날부터 14일입니다. 서면으로 철회하면 발송한 날에 효력이 생깁니다(제8조④).',
    statute: '방문판매 등에 관한 법률 제8조',
    url: 'https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EB%B0%A9%EB%AC%B8%ED%8C%90%EB%A7%A4%20%EB%93%B1%EC%97%90%20%EA%B4%80%ED%95%9C%20%EB%B2%95%EB%A5%A0',
    verifiedOn: VERIFIED_ON,
    applies: 'door-to-door',
    days: 14,
    unit: 'calendar',
    anchor: 'contract-date',
    calendar: 'calendar',
  },
]

export function rulesForRegion(region: Region): Rule[] {
  return RULES.filter((r) => r.jurisdiction === region)
}

export function ruleById(id: string): Rule | undefined {
  return RULES.find((r) => r.id === id)
}

export const CHANNELS: { id: SalesChannel; label: string }[] = [
  { id: 'online', label: 'Online or in an app' },
  { id: 'phone', label: 'By phone' },
  { id: 'mail', label: 'By mail order' },
  { id: 'in-person', label: 'In a store or at their office' },
  { id: 'at-home', label: 'At my home' },
]

/** Whether a rule's sales-channel condition is met. */
export function ruleAppliesToChannel(rule: Rule, channel: SalesChannel): boolean {
  if (!rule.applies || rule.applies === 'always') return true
  if (rule.applies === 'door-to-door') return channel === 'at-home'
  // distance-or-off-premises: anything except walking into their place of business
  return channel !== 'in-person'
}

/** Cooling-off rules that match a contract's jurisdiction, category and sales channel. */
export function coolingOffRulesFor(region: Region, category: Category, channel: SalesChannel): Rule[] {
  return RULES.filter(
    (r) =>
      r.kind === 'cooling-off' &&
      (r.jurisdiction === region || (r.jurisdiction === 'US' && region.startsWith('US'))) &&
      (r.categories === 'any' || r.categories.includes(category)) &&
      ruleAppliesToChannel(r, channel),
  )
}

/** Every rule printed for a contract's jurisdiction (for the "rules that may apply" panel). */
export function relevantRules(region: Region): Rule[] {
  return RULES.filter(
    (r) => r.jurisdiction === region || (r.jurisdiction === 'US' && region.startsWith('US')),
  )
}
