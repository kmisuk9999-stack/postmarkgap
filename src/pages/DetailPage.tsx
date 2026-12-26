import { useMemo } from 'react'
import { buildChecklist } from '../engine/checklist'
import { effectiveNoticeDays, hasWayOut } from '../engine/deadline'
import {
  CATEGORY_LABEL,
  CHANNEL_LABEL,
  CYCLE_LABEL,
  formatDate,
  formatMoney,
  METHOD_LABEL,
  STATUS_META,
} from '../engine/format'
import { buildNotice } from '../engine/notice'
import { proofFor } from '../engine/proof'
import { REGIONS, relevantRules, ruleById, ruleAppliesToChannel } from '../engine/rules'
import { SECOND_CHANCE_RULES } from '../engine/secondChance'
import type { Contract, DeadlineResult, NoticeMethod } from '../engine/types'
import type { AppSettings } from '../store/state'
import { CopyButton, countLabel, regionLabel, StatusBadge, Timeline } from '../ui/bits'
import ChannelStrip from '../ui/ChannelStrip'
import { IconCalendar, IconCheck, IconExternal, IconPrinter, IconShield, IconTrash } from '../ui/icons'

interface Props {
  contract: Contract
  result: DeadlineResult
  checks: string[]
  settings: AppSettings
  today: string
  onToggleCheck: (itemId: string) => void
  onChangeMethod: (method: NoticeMethod) => void
  onMarkCancelled: () => void
  onRestore: () => void
  onDelete: () => void
  onDownloadIcs: () => void
}

function proofLine(label: string, f: { dispatchOn: string; effectiveArrivalOn: string; cutoff: string; meets: boolean; daysLate: number }): string {
  const arrival = formatDate(f.effectiveArrivalOn)
  const cutoff = formatDate(f.cutoff)
  return f.meets
    ? `${label}: sent ${formatDate(f.dispatchOn)} → arrives ${arrival} — meets the ${cutoff} cutoff.`
    : `${label}: sent ${formatDate(f.dispatchOn)} → arrives ${arrival} — ${f.daysLate} ${f.daysLate === 1 ? 'day' : 'days'} past the ${cutoff} cutoff.`
}

export default function DetailPage({
  contract,
  result,
  checks,
  settings,
  today,
  onToggleCheck,
  onChangeMethod,
  onMarkCancelled,
  onRestore,
  onDelete,
  onDownloadIcs,
}: Props) {
  const notice = useMemo(
    () => buildNotice(contract, result, { senderName: settings.displayName, today }),
    [contract, result, settings.displayName, today],
  )
  const checklist = useMemo(() => buildChecklist(contract, result), [contract, result])
  const proof = useMemo(() => proofFor(contract, result), [contract, result])
  const count = countLabel(result)
  const target = result.status === 'missed' && result.nextWindow ? result.nextWindow : result
  const checkedCount = checklist.filter((i) => checks.includes(i.id)).length

  const wayOut = hasWayOut(result)
  const wayOuts = result.status === 'missed' || result.lastRenewalDate !== null ? result.secondChance : []
  const firstWayOut = result.secondChance.find((c) => c.daysLeft !== null) ?? result.secondChance[0]

  const region = REGIONS.find((r) => r.id === contract.jurisdiction)
  const coolingRule = result.coolingOff ? ruleById(result.coolingOff.ruleId) : undefined
  const rules = relevantRules(contract.jurisdiction)
    .filter(
      (r) =>
        r.categories === 'any' ||
        r.categories.includes(contract.category) ||
        r.jurisdiction === contract.jurisdiction,
    )
    .sort((a, b) => Number(b.jurisdiction === contract.jurisdiction) - Number(a.jurisdiction === contract.jurisdiction))
  const chanceRules = SECOND_CHANCE_RULES.filter((r) => {
    if (r.ruleId === 'us-ny-gym-renewal') return contract.jurisdiction === 'US-NY' && contract.category === 'fitness'
    if (r.ruleId === 'uk-dmcc-renewal') return contract.jurisdiction === 'UK'
    if (r.ruleId === 'kr-continuing-contract')
      return contract.jurisdiction === 'KR' && (contract.category === 'fitness' || contract.category === 'membership')
    return false
  })
  const noticeText = `Subject: ${notice.subject}\n\n${notice.body}`
  const isCall = notice.script.length > 0

  const headCount = wayOut && firstWayOut && firstWayOut.daysLeft !== null
    ? { value: String(firstWayOut.daysLeft), unit: firstWayOut.daysLeft === 1 ? 'day left in your window' : 'days left in your window' }
    : wayOut
      ? { value: 'Open', unit: 'no fixed end date' }
      : count

  return (
    <main className={`page page--detail detail--${wayOut ? 'urgent' : result.status}`}>
      <div className="detail__top">
        <a className="back" href="#/">
          ← Board
        </a>
        <a className="btn btn--ghost btn--small" href={`#/c/${contract.id}/edit`}>
          Edit details
        </a>
      </div>

      <header className="detail__head">
        <div className="detail__title">
          <p className="eyebrow">
            {CATEGORY_LABEL[contract.category]} <span className="eyebrow__sep">/</span> {regionLabel(contract.jurisdiction)}
            {contract.status === 'cancelled' && (
              <>
                {' '}
                <span className="eyebrow__sep">/</span> Cancelled {contract.cancelledOn ? formatDate(contract.cancelledOn) : ''}
              </>
            )}
          </p>
          <h1>{contract.name}</h1>
          <p className="detail__meta">
            {contract.provider ? `${contract.provider} · ` : ''}
            {formatMoney(contract.amount, contract.currency)} / {CYCLE_LABEL[contract.cycle]} ·{' '}
            {contract.isTrial ? 'trial ends' : 'renews'} {formatDate(result.renewalDate)}
          </p>
          <div className="detail__badges">
            {wayOut ? (
              <span className="badge badge--wayout"><span className="badge__dot" aria-hidden="true" />Way out open</span>
            ) : (
              <StatusBadge result={result} />
            )}
            <span className="tag">{METHOD_LABEL[contract.noticeMethod]}</span>
            <span className="tag">Signed up {CHANNEL_LABEL[contract.channel].toLowerCase()}</span>
            {contract.isTrial && <span className="tag tag--accent">Free trial</span>}
            {!contract.autoRenew && <span className="tag">Ends, no renewal</span>}
            {contract.isExample && <span className="chip-example">Example · fictional</span>}
          </div>
        </div>
        <div className="detail__count" aria-label={`${headCount.value} ${headCount.unit}`}>
          <span className="detail__num">{headCount.value}</span>
          <span className="detail__unit">{headCount.unit}</span>
          <span className="detail__count-note">
            {wayOut && firstWayOut
              ? firstWayOut.lastDay
                ? `You may still have until ${formatDate(firstWayOut.lastDay)}.`
                : 'You may still be able to end this contract mid-term.'
              : result.status === 'missed' && result.nextWindow
                ? `Next window: plan to act by ${formatDate(result.nextWindow.submitByDate)}.`
                : STATUS_META[result.status].sentence}
          </span>
        </div>
      </header>

      {result.coolingOff && (
        <div className="callout callout--cool" role="status">
          <IconShield size={20} />
          <div>
            <p className="callout__title">
              Statutory cooling-off may still apply until {formatDate(result.coolingOff.endsOn)} ({' '}
              {result.coolingOff.daysLeft === 0 ? 'today is the last day' : `${result.coolingOff.daysLeft} ${result.coolingOff.daysLeft === 1 ? 'day' : 'days'} left`}).
            </p>
            <p className="callout__text">
              <strong>{result.coolingOff.title}</strong> ({result.coolingOff.statute}). {coolingRule?.short}{' '}
              <a href={result.coolingOff.url} target="_blank" rel="noreferrer">
                Read the statute <IconExternal size={13} />
              </a>
            </p>
          </div>
        </div>
      )}

      {wayOuts.length > 0 && (
        <section className="wayout" aria-labelledby="wayout-heading">
          <p className="eyebrow">Second chance</p>
          <h2 id="wayout-heading">
            {result.status === 'missed'
              ? 'You missed it. You may still have a way out.'
              : `Renewed ${result.lastRenewalDate ? formatDate(result.lastRenewalDate) : ''}. You may still have a way out.`}
          </h2>
          <ul className="wayout__list">
            {wayOuts.map((c) => (
              <li key={c.ruleId} className="wayout__item">
                <div className="wayout__head">
                  <h3 className="wayout__title">{c.title}</h3>
                  <span className="wayout__when">
                    {c.lastDay
                      ? `Until ${formatDate(c.lastDay)}${c.daysLeft !== null ? ` · ${c.daysLeft} ${c.daysLeft === 1 ? 'day' : 'days'} left` : ''}`
                      : 'No fixed end date'}
                  </span>
                </div>
                <p className="wayout__says">{c.says}</p>
                <p className="wayout__source">
                  <span>{c.statute}</span>{' '}
                  <a href={c.source} target="_blank" rel="noreferrer">
                    Official text <IconExternal size={13} />
                  </a>
                </p>
              </li>
            ))}
          </ul>
          <p className="wayout__fine">
            Check this against your contract. PostmarkGap explains the rule but cannot tell you whether it covers
            you, and it does not cancel anything for you.
          </p>
          {!isCall && (
            <a className="btn btn--primary btn--small" href="#letter-heading">
              Write the notice
            </a>
          )}
        </section>
      )}

      {result.status === 'missed' && wayOuts.length === 0 && (
        <div className="callout callout--missed" role="status">
          <div>
            <p className="callout__title">
              This window has closed.
              {result.nextWindow
                ? ` The next one opens in ${result.nextWindow.daysLeft} ${result.nextWindow.daysLeft === 1 ? 'day' : 'days'} — plan to act by ${formatDate(result.nextWindow.submitByDate)}.`
                : ' This agreement does not renew.'}
            </p>
            <p className="callout__text">
              No post-renewal right in the rulebook covers this contract. Contact the provider now if you still want
              to cancel.
            </p>
          </div>
        </div>
      )}

      {contract.status === 'active' && (
        <section className="panel panel--channels" aria-label="Compare how to send the notice">
          <ChannelStrip contract={contract} today={today} onPick={onChangeMethod} />
        </section>
      )}

      <Timeline result={result} today={today} />

      <div className="detail__grid">
        <section className="panel panel--math" aria-labelledby="math-heading">
          <h2 id="math-heading">The math</h2>
          <p className="panel__lead">
            {result.status === 'missed'
              ? `This cycle's window closed on ${formatDate(result.submitByDate)}.`
              : `Plan to act by ${formatDate(target.submitByDate)}. Here is how that date was reached, step by step.`}
          </p>
          <ol className="steps">
            {result.explain.map((line, i) => (
              <li key={i}>
                <span className="steps__n" aria-hidden="true">
                  {i + 1}
                </span>
                <span className="steps__text">{line}</span>
              </li>
            ))}
          </ol>
          <div className="math__grid">
            <div className="math__cell">
              <span>Renewal</span>
              <strong>{formatDate(result.renewalDate)}</strong>
            </div>
            <div className="math__cell">
              <span>Notice must arrive by</span>
              <strong>{formatDate(result.receiptByDate)}</strong>
            </div>
            <div className="math__cell math__cell--result">
              <span>Plan to act by</span>
              <strong>{formatDate(result.submitByDate)}</strong>
            </div>
            <div className="math__cell">
              <span>At stake this cycle</span>
              <strong>{formatMoney(result.atRiskAmount, contract.currency)}</strong>
            </div>
          </div>
          <p className="math__inputs">
            Inputs: notice period {effectiveNoticeDays(contract)} {effectiveNoticeDays(contract) === 1 ? 'day' : 'days'} ·{' '}
            {contract.noticeMethod === 'certified'
              ? 'certified mail adds 5 business days'
              : contract.noticeMethod === 'mail'
                ? 'first-class mail adds 3 business days'
                : `${METHOD_LABEL[contract.noticeMethod].toLowerCase()} has no transit time`}
            {contract.noticeMethod !== 'online' && contract.noticeMethod !== 'email'
              ? ' · needs a business day'
              : ' · any day of the week counts'}{' '}
            · holidays: {region?.hint.toLowerCase()}.
          </p>
          <p className="math__disclaimer">
            Based on your terms and our calendar assumptions. Check the provider’s cutoff and accepted method.
          </p>
          {result.status !== 'missed' && (
            <details className="proof">
              <summary>What if I send it one day later?</summary>
              <div className="proof__body">
                <p className="proof__ok">
                  Forward check ✓ {proofLine('As planned', proof.planned)}
                </p>
                <p className={proof.oneDayLater.meets ? 'proof__warn' : 'proof__bad'}>
                  {proofLine('One day later', proof.oneDayLater)}
                  {proof.oneDayLater.meets
                    ? ' That still lands in time, so the plan has a spare day.'
                    : ' Sending one day later would miss this window.'}
                </p>
                <p className="proof__note">
                  Estimated from the dates you entered, counting from the dispatch day: the day of posting is day 0
                  and each open day after it is one transit day. It is not a delivery guarantee.
                </p>
              </div>
            </details>
          )}
          {contract.notes.trim() && (
            <p className="math__notes">
              <span className="math__notes-label">Your note</span> {contract.notes}
            </p>
          )}
        </section>

        <section className="panel panel--letter" aria-labelledby="letter-heading">
          <div className="panel__head">
            <h2 id="letter-heading">{isCall ? 'What to say' : 'Your notice'}</h2>
            <div className="panel__actions no-print">
              <CopyButton text={noticeText} label="Copy" />
              <button type="button" className="btn btn--ghost btn--small" onClick={() => window.print()}>
                <IconPrinter size={16} /> Print
              </button>
            </div>
          </div>
          <p className="letter__hint">A draft notice. Read it before you send it — you send it, not PostmarkGap.</p>

          {isCall && (
            <div className="script">
              <h3 className="script__title">
                {contract.noticeMethod === 'phone' ? 'On the call' : 'At the counter'}
              </h3>
              <ol className="script__list">
                {notice.script.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ol>
              <h3 className="script__title">Follow-up email to send the same day</h3>
              <pre className="letter__body letter__body--small">{notice.followUp}</pre>
              <div className="no-print">
                <CopyButton text={notice.followUp ?? ''} label="Copy follow-up email" />
              </div>
              <h3 className="script__title">If you still want it in writing</h3>
            </div>
          )}

          <p className="letter__subject">Subject: {notice.subject}</p>
          <pre className="letter__body" lang={notice.language}>
            {notice.body}
          </pre>
        </section>

        <section className="panel panel--checklist" aria-labelledby="checklist-heading">
          <div className="panel__head">
            <h2 id="checklist-heading">Evidence checklist</h2>
            <span className="panel__count">
              {checkedCount} / {checklist.length} kept
            </span>
          </div>
          <p className="panel__lead">
            What to keep so a provider cannot say the notice never arrived. Ticks are saved with this contract.
          </p>
          <ul className="checklist">
            {checklist.map((item) => {
              const on = checks.includes(item.id)
              return (
                <li key={item.id} className={on ? 'checklist__item is-done' : 'checklist__item'}>
                  <label>
                    <input type="checkbox" checked={on} onChange={() => onToggleCheck(item.id)} />
                    <span className="checklist__box" aria-hidden="true">
                      {on && <IconCheck size={14} />}
                    </span>
                    <span className="checklist__text">
                      <span className="checklist__title">
                        {item.title}
                        <span className="checklist__when">{item.when === 'before' ? 'when sending' : 'after'}</span>
                      </span>
                      <span className="checklist__detail">{item.detail}</span>
                    </span>
                  </label>
                </li>
              )
            })}
          </ul>
        </section>

        <aside className="panel panel--side">
          <h2>Send it</h2>
          <div className="side__actions">
            {contract.cancelUrl && (
              <a className="btn btn--primary btn--block" href={contract.cancelUrl} target="_blank" rel="noreferrer">
                Open cancellation page <IconExternal size={16} />
              </a>
            )}
            <button type="button" className="btn btn--ghost btn--block" onClick={onDownloadIcs}>
              <IconCalendar size={17} /> Add to calendar (.ics)
            </button>
          </div>
          <dl className="facts">
            <div>
              <dt>{result.status === 'missed' && result.nextWindow ? 'Next window: plan to act by' : 'Plan to act by'}</dt>
              <dd className="facts__strong">{formatDate(target.submitByDate)}</dd>
            </div>
            <div>
              <dt>Notice must arrive by</dt>
              <dd>{formatDate(target.receiptByDate)}</dd>
            </div>
            <div>
              <dt>Next renewal</dt>
              <dd>
                {formatDate(result.renewalDate)} · {formatMoney(contract.amount, contract.currency)}
              </dd>
            </div>
            <div>
              <dt>Yearly cost if you do nothing</dt>
              <dd>{formatMoney(result.annualCost, contract.currency)}</dd>
            </div>
            {contract.accountRef && (
              <div>
                <dt>Account reference</dt>
                <dd>{contract.accountRef}</dd>
              </div>
            )}
            {contract.cancelUrl && (
              <div>
                <dt>Cancel page</dt>
                <dd className="facts__url">{contract.cancelUrl}</dd>
              </div>
            )}
          </dl>

          <h3 className="side__h3">Rules that may apply</h3>
          <ul className="mini-rules">
            {rules.map((r) => (
              <li key={r.id}>
                <a href={r.url} target="_blank" rel="noreferrer">
                  <span className="mini-rules__title">{r.title}</span>
                  <span className="mini-rules__statute">{r.statute}</span>
                </a>
                {r.kind === 'cooling-off' && !ruleAppliesToChannel(r, contract.channel) && (
                  <span className="mini-rules__note">Needs a different sales channel</span>
                )}
              </li>
            ))}
            {chanceRules.map((r) => (
              <li key={r.ruleId}>
                <a href={r.url} target="_blank" rel="noreferrer">
                  <span className="mini-rules__title">{r.title}</span>
                  <span className="mini-rules__statute">{r.statute} · after a renewal</span>
                </a>
              </li>
            ))}
          </ul>
          <p className="side__disclaimer">
            PostmarkGap does date arithmetic and explains public rules. It is not legal advice, and it does not
            cancel anything for you. Rule text last read on 26 December 2026.
          </p>

          <div className="danger">
            {contract.status === 'active' ? (
              <button type="button" className="btn btn--ghost btn--block" onClick={onMarkCancelled}>
                <IconCheck size={16} /> Mark as cancelled
              </button>
            ) : (
              <button type="button" className="btn btn--ghost btn--block" onClick={onRestore}>
                Put back on the board
              </button>
            )}
            <button
              type="button"
              className="btn btn--danger btn--block"
              onClick={() => {
                if (window.confirm(`Delete “${contract.name}” from PostmarkGap?`)) onDelete()
              }}
            >
              <IconTrash size={16} /> Delete contract
            </button>
          </div>
        </aside>
      </div>
    </main>
  )
}
