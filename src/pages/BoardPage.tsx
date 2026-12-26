import {
  CATEGORY_LABEL,
  formatDate,
  formatMoney,
  formatShortDate,
  CYCLE_LABEL,
} from '../engine/format'
import { hasWayOut } from '../engine/deadline'
import type { Contract, DeadlineResult } from '../engine/types'
import type { BoardSummary } from '../store/state'
import { countLabel, deadlineLine, StatusBadge, Timeline } from '../ui/bits'
import { IconArrowRight, IconCalendar, IconDownload, IconPlus } from '../ui/icons'

interface Props {
  today: string
  sorted: { contract: Contract; result: DeadlineResult }[]
  cancelled: { contract: Contract; result: DeadlineResult }[]
  summary: BoardSummary
  /** True while the fictional example rows are on the board. */
  hasExamples: boolean
  onStartOwn: () => void
  onLoadExamples: () => void
  onDownloadAll: () => void
}

function ContractCard({ contract, result, today }: { contract: Contract; result: DeadlineResult; today: string }) {
  const wayOut = hasWayOut(result)
  const chance = result.secondChance.find((c) => c.daysLeft !== null) ?? result.secondChance[0]
  const count = wayOut && chance && chance.daysLeft !== null
    ? { value: String(chance.daysLeft), unit: chance.daysLeft === 1 ? 'day left in your window' : 'days left in your window' }
    : wayOut
      ? { value: 'Open', unit: 'no fixed end date' }
      : countLabel(result)
  const target = result.status === 'missed' && result.nextWindow ? result.nextWindow : result
  const eta = contract.isTrial ? 'Trial ends' : 'Renews'
  return (
    <li className={`card card--${wayOut ? 'urgent' : result.status}`}>
      <a
        className="card__link"
        href={`#/c/${contract.id}`}
        aria-label={`${contract.isExample ? 'Example: ' : ''}${contract.name}: ${count.value} ${count.unit}`}
      >
        <div className="card__count">
          <span className="card__num">{count.value}</span>
          <span className="card__unit">{count.unit}</span>
        </div>
        <div className="card__body">
          <div className="card__title-row">
            <h3 className="card__name">{contract.name}</h3>
            {contract.isExample && <span className="chip-example">Example</span>}
            {wayOut ? <span className="badge badge--wayout"><span className="badge__dot" aria-hidden="true" />Way out open</span> : <StatusBadge result={result} />}
          </div>
          <p className="card__meta">
            {contract.provider ? `${contract.provider} · ` : ''}
            {CATEGORY_LABEL[contract.category]} · {formatMoney(contract.amount, contract.currency)} / {CYCLE_LABEL[contract.cycle]}
          </p>
          <Timeline result={result} today={today} />
          {wayOut && chance ? (
            <p className="card__line card__line--wayout">
              {chance.lastDay ? (
                <>
                  The pre-renewal deadline has passed — you may still have until{' '}
                  <strong>{formatDate(chance.lastDay)}</strong>. {chance.title}.
                </>
              ) : (
                <>You may still be able to end this contract mid-term. {chance.title}.</>
              )}
            </p>
          ) : result.status === 'missed' ? (
            <p className="card__line">
              Window closed for the {formatShortDate(result.renewalDate)} renewal.{' '}
              {result.nextWindow ? (
                <>
                  Next one: {result.nextWindow.daysLeft} {result.nextWindow.daysLeft === 1 ? 'day' : 'days'} (plan to act by{' '}
                  <strong>{formatDate(result.nextWindow.submitByDate)}</strong>).
                </>
              ) : (
                'This agreement does not renew.'
              )}
            </p>
          ) : (
            <p className="card__line">
              <span>
                Plan to act by <strong>{formatDate(target.submitByDate)}</strong>
              </span>
              <span className="card__dot" aria-hidden="true">
                ·
              </span>
              <span>{deadlineLine(contract)}</span>
            </p>
          )}
        </div>
        <div className="card__side">
          <span className="card__renew">{eta} {formatShortDate(result.renewalDate)}</span>
          <span className="card__amount">{formatMoney(contract.amount, contract.currency)}</span>
          <span className="card__go">
            Open <IconArrowRight size={15} />
          </span>
        </div>
      </a>
    </li>
  )
}

export default function BoardPage({ today, sorted, cancelled, summary, hasExamples, onStartOwn, onLoadExamples, onDownloadAll }: Props) {
  const next = summary.nextDeadline
  const wayOutCount = sorted.filter((i) => hasWayOut(i.result)).length
  return (
    <main className="page page--board">
      <section className="hero">
        <div className="hero__copy">
          <p className="eyebrow">
            Deadline ledger <span className="eyebrow__sep">/</span> {formatDate(today)}
          </p>
          <h1 className="hero__title">
            Plan to act by,
            <br /> not the <em>renewal date.</em>
          </h1>
          <p className="hero__sub">
            Enter what you signed up for and when it renews. PostmarkGap subtracts the notice period, the mail
            transit and the weekends, compares five ways to send it, and checks whether a public rule may still
            give you a way out after the date has passed.
          </p>
          <div className="hero__actions">
            <a className="btn btn--primary" href="#/new">
              <IconPlus size={18} /> Add a contract
            </a>
            <a className="btn btn--ghost" href="#/rules">
              Browse the rulebook
            </a>
          </div>
          <p className="hero__fineprint">
            Planning estimate based on the dates you enter and our calendar assumptions. Check your agreement and
            the provider’s cutoff. Not legal advice.
          </p>
        </div>
        <aside className="hero__stamp" aria-label="Next deadline">
          <div className="stamp">
            <span className="stamp__label">Next deadline</span>
            {next ? (
              <>
                <span className="stamp__num">{Math.max(0, next.daysLeft)}</span>
                <span className="stamp__unit">{next.daysLeft === 1 ? 'day left' : 'days left'}</span>
                <span className="stamp__name">{next.name}</span>
                <span className="stamp__date">
                  <IconCalendar size={14} /> {formatDate(next.submitByDate)}
                </span>
              </>
            ) : (
              <>
                <span className="stamp__num">—</span>
                <span className="stamp__unit">nothing scheduled</span>
                <span className="stamp__name">Add your first contract to start the count.</span>
              </>
            )}
          </div>
        </aside>
      </section>

      <section className="stats" aria-label="Board summary">
        <div className="stat">
          <span className="stat__label">At stake this cycle</span>
          <span className="stat__value">{formatMoney(summary.atRiskNow, summary.atRiskCurrency)}</span>
          <span className="stat__note">
            across {summary.active} live contracts · {summary.atRiskCurrency} only
            {summary.atRiskOtherCurrencies.length > 0 ? ` (${summary.atRiskOtherCurrencies.join(', ')} not added)` : ''}
          </span>
        </div>
        <div className="stat">
          <span className="stat__label">Due within 7 days</span>
          <span className="stat__value">{summary.dueSoon}</span>
          <span className="stat__note">{summary.dueSoon === 1 ? 'notice to send now' : 'notices to send now'}</span>
        </div>
        <div className="stat">
          <span className="stat__label">Way out open</span>
          <span className="stat__value">{wayOutCount}</span>
          <span className="stat__note">renewals where a public rule may still let you cancel</span>
        </div>
      </section>

      <section className="board" id="ledger" aria-labelledby="live-heading">
        {hasExamples && (
          <div className="example-bar" role="note">
            <div>
              <p className="example-bar__title">Example board · fictional dates and amounts</p>
              <p className="example-bar__text">
                Every company, amount and date on this board is made up. Try the cards, then clear them and add
                your own contracts.
              </p>
            </div>
            <div className="example-bar__actions">
              <button type="button" className="btn btn--primary btn--small" onClick={onStartOwn}>
                Start my own
              </button>
              <a className="btn btn--ghost btn--small" href="#ledger">
                Keep exploring
              </a>
            </div>
          </div>
        )}
        <header className="board__head">
          <h2 id="live-heading">Live deadlines</h2>
          <button type="button" className="btn btn--ghost btn--small" onClick={onDownloadAll} disabled={sorted.length === 0}>
            <IconDownload size={16} /> Download all (.ics)
          </button>
        </header>
        {sorted.length === 0 ? (
          <div className="empty">
            <p className="empty__title">Nothing on the ledger yet.</p>
            <p className="empty__text">
              Add a gym membership, a subscription or a lease and PostmarkGap will work out the day to act.
            </p>
            <div className="empty__actions">
              <a className="btn btn--primary" href="#/new">
                <IconPlus size={18} /> Add a contract
              </a>
              <button type="button" className="btn btn--ghost" onClick={onLoadExamples}>
                Load the example board
              </button>
            </div>
          </div>
        ) : (
          <ol className="ledger">
            {sorted.map(({ contract, result }) => (
              <ContractCard key={contract.id} contract={contract} result={result} today={today} />
            ))}
          </ol>
        )}

        {cancelled.length > 0 && (
          <details className="cancelled">
            <summary>
              Cancelled <span className="cancelled__count">{cancelled.length}</span>
            </summary>
            <ul className="cancelled__list">
              {cancelled.map(({ contract, result }) => (
                <li key={contract.id}>
                  <a href={`#/c/${contract.id}`}>
                    <span className="cancelled__name">{contract.name}</span>
                    <span className="cancelled__date">
                      {contract.cancelledOn ? `cancelled ${formatDate(contract.cancelledOn)}` : 'cancelled'} · was{' '}
                      {formatMoney(contract.amount, contract.currency)} / {CYCLE_LABEL[contract.cycle]}
                      {result.daysLeft < 0 ? '' : ''}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      <section className="formula-band" aria-labelledby="idea-heading">
        <p className="eyebrow">Worked example · illustration</p>
        <h2 id="idea-heading">A renewal on April 18 can mean mailing your notice on April 6.</h2>
        <div
          className="formula"
          role="img"
          aria-label="April 18 renewal minus 7 days notice lands on Sunday April 11; the office receives mail on weekdays so it must arrive by Friday April 9, and minus 3 business days in transit the letter is posted on Tuesday April 6"
        >
          <div className="formula__cell">
            <span className="formula__label">Renews</span>
            <span className="formula__value">Apr 18</span>
          </div>
          <span className="formula__op" aria-hidden="true">
            −
          </span>
          <div className="formula__cell">
            <span className="formula__label">7 days’ notice</span>
            <span className="formula__value">Apr 11 · Sun</span>
          </div>
          <span className="formula__op" aria-hidden="true">
            →
          </span>
          <div className="formula__cell">
            <span className="formula__label">Office day</span>
            <span className="formula__value">Apr 9 · Fri</span>
          </div>
          <span className="formula__op" aria-hidden="true">
            −
          </span>
          <div className="formula__cell formula__cell--result">
            <span className="formula__label">Post by</span>
            <span className="formula__value">Apr 6</span>
          </div>
        </div>
        <p className="formula__note">
          The 7-day mark lands on Sunday April 11. The office only takes delivery on weekdays, so the letter has to
          arrive by Friday April 9; three working days in the post puts the post date on Tuesday April 6. Send it
          by email and the same agreement lets you count to April 11 — five days later. One agreement, two dates,
          and the only thing that changed is how it is sent.
        </p>
      </section>
    </main>
  )
}
