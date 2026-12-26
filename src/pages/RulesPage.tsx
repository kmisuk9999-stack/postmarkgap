import { calendarFor } from '../engine/businessDays'
import { RULES, REGIONS } from '../engine/rules'
import { SECOND_CHANCE_RULES } from '../engine/secondChance'
import type { Rule } from '../engine/types'
import { IconExternal } from '../ui/icons'

const KIND_LABEL: Record<Rule['kind'], string> = {
  'cooling-off': 'Statutory cooling-off',
  'renewal-window': 'Renewal window',
}

const APPLIES_LABEL: Record<NonNullable<Rule['applies']>, string> = {
  always: 'Applies to every contract of this type',
  'distance-or-off-premises': 'Distance or off-premises contracts (online, phone, mail order, at home)',
  'door-to-door': 'Sales made at your home or away from the seller’s office',
}

function RuleCard({ rule }: { rule: Rule }) {
  const cal = calendarFor(rule.calendar)
  return (
    <article className="rule">
      <header className="rule__head">
        <span className="rule__kicker">
          {KIND_LABEL[rule.kind]} · {rule.days} {rule.unit} {rule.days === 1 ? 'day' : 'days'}
        </span>
        <h3 className="rule__title">{rule.title}</h3>
      </header>
      <p className="rule__short">{rule.short}</p>
      <p className="rule__detail">{rule.detail}</p>
      {rule.applies && <p className="rule__applies">When it applies: {APPLIES_LABEL[rule.applies]}.</p>}
      <p className="rule__calendar">
        <strong>Business day here:</strong> {cal.label}. <span className="rule__calendar-note">{cal.note}</span>
      </p>
      <footer className="rule__foot">
        <span className="rule__statute">{rule.statute}</span>
        <a className="rule__link" href={rule.url} target="_blank" rel="noreferrer">
          Official text <IconExternal size={13} />
        </a>
        <span className="rule__verified">Rule text last read on {rule.verifiedOn}</span>
      </footer>
    </article>
  )
}

export default function RulesPage() {
  const regionsWithRules = REGIONS.filter((r) => RULES.some((rule) => rule.jurisdiction === r.id))
  const unlisted = REGIONS.filter((r) => !regionsWithRules.includes(r))
  return (
    <main className="page page--rules">
      <a className="back" href="#/">
        ← Board
      </a>
      <header className="page-head">
        <p className="eyebrow">The rulebook</p>
        <h1>What the law already gives you.</h1>
        <p className="page-head__sub">
          Every rule below was read against the official text on 2026-12-26 and links straight to it. The
          contractual deadline always comes from the notice period on your own contract; these statutes add the
          cooling-off window you can still use, and the renewal rights you can lean on when a contract renews or has
          just renewed. Each statute keeps its own definition of a business day. When a rule is unclear, PostmarkGap
          picks the earlier date.
        </p>
      </header>

      {regionsWithRules.map((region) => (
        <section key={region.id} className="rule-group" aria-labelledby={`rg-${region.id}`}>
          <header className="rule-group__head">
            <h2 id={`rg-${region.id}`}>{region.label}</h2>
            <span className="rule-group__hint">{region.hint}</span>
          </header>
          <div className="rule-grid">
            {RULES.filter((r) => r.jurisdiction === region.id).map((rule) => (
              <RuleCard key={rule.id} rule={rule} />
            ))}
          </div>
        </section>
      ))}

      <section className="rule-group" aria-labelledby="rg-second-chance">
        <header className="rule-group__head">
          <h2 id="rg-second-chance">After the renewal: second chance</h2>
          <span className="rule-group__hint">Used when the notice deadline has passed or the renewal just happened</span>
        </header>
        <div className="rule-grid">
          {SECOND_CHANCE_RULES.map((r) => (
            <article className="rule rule--chance" key={r.ruleId}>
              <header className="rule__head">
                <span className="rule__kicker">Post-renewal right</span>
                <h3 className="rule__title">{r.title}</h3>
              </header>
              <p className="rule__detail">{r.summary}</p>
              <footer className="rule__foot">
                <span className="rule__statute">{r.statute}</span>
                <a className="rule__link" href={r.url} target="_blank" rel="noreferrer">
                  Official text <IconExternal size={13} />
                </a>
              </footer>
            </article>
          ))}
        </div>
      </section>

      <section className="rule-group rule-group--note">
        <h2>Not in the rulebook yet</h2>
        <p>
          {unlisted.map((r) => r.label).join(', ')}: PostmarkGap still calculates your contractual deadline there,
          using weekends only for the business-day roll. Send at least one extra day early if a public holiday
          falls in the final week.
        </p>
        <p className="rule-group__caveat">
          Statutes change and courts interpret them. The official link on each card is the text to trust. PostmarkGap
          does date arithmetic and explains public rules. It is not legal advice, and it does not cancel anything
          for you.
        </p>
      </section>
    </main>
  )
}
