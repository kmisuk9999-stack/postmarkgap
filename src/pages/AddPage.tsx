import { useMemo, useState } from 'react'
import { addDays, isIsoDate } from '../engine/dates'
import { computeDeadline, hasWayOut } from '../engine/deadline'
import { proofFor } from '../engine/proof'
import {
  CYCLE_OPTIONS,
  formatDate,
  formatMoney,
  METHOD_OPTIONS,
  STATUS_META,
} from '../engine/format'
import { CATEGORIES, CHANNELS, REGIONS } from '../engine/rules'
import type { Contract } from '../engine/types'
import { makeContract } from '../store/state'
import type { AppSettings } from '../store/state'
import { countLabel, StatusBadge } from '../ui/bits'
import ChannelStrip from '../ui/ChannelStrip'
import { IconArrowRight, IconCheck } from '../ui/icons'

interface Props {
  today: string
  settings: AppSettings
  initial?: Contract
  onSave: (contract: Contract) => void
}

interface Preset {
  id: string
  label: string
  example: string
  patch: Partial<Contract>
}

const PRESETS: Preset[] = [
  {
    id: 'gym',
    label: 'Gym membership',
    example: 'Example B · Gym membership',
    patch: {
      category: 'fitness',
      cycle: 'monthly',
      amount: 80,
      noticePeriodDays: 30,
      noticeMethod: 'certified',
      channel: 'in-person',
      autoRenew: true,
      isTrial: false,
    },
  },
  {
    id: 'streaming',
    label: 'Streaming subscription',
    example: 'Example A · Storage',
    patch: {
      category: 'subscription',
      cycle: 'monthly',
      amount: 15.99,
      noticePeriodDays: 0,
      noticeMethod: 'online',
      channel: 'online',
      autoRenew: true,
      isTrial: false,
    },
  },
  {
    id: 'trial',
    label: 'Free trial',
    example: 'Example C · Photo trial',
    patch: {
      category: 'subscription',
      cycle: 'monthly',
      amount: 11.99,
      noticePeriodDays: 0,
      noticeMethod: 'online',
      channel: 'online',
      autoRenew: true,
      isTrial: true,
    },
  },
  {
    id: 'insurance',
    label: 'Insurance policy',
    example: 'Example E · Insurance',
    patch: {
      category: 'insurance',
      cycle: 'annual',
      amount: 612,
      noticePeriodDays: 30,
      noticeMethod: 'mail',
      channel: 'phone',
      autoRenew: true,
      isTrial: false,
    },
  },
  {
    id: 'lease',
    label: 'Lease / rent',
    example: 'Example F · Apartment lease',
    patch: {
      category: 'lease',
      cycle: 'monthly',
      amount: 1450,
      noticePeriodDays: 60,
      noticeMethod: 'certified',
      channel: 'in-person',
      autoRenew: true,
      isTrial: false,
    },
  },
  {
    id: 'warranty',
    label: 'Warranty plan',
    example: 'Example · Warranty plan',
    patch: {
      category: 'warranty',
      cycle: 'annual',
      amount: 129,
      noticePeriodDays: 30,
      noticeMethod: 'email',
      channel: 'online',
      autoRenew: true,
      isTrial: false,
    },
  },
]

const CURRENCIES = ['USD', 'EUR', 'GBP', 'KRW', 'JPY', 'CAD', 'AUD']
const NOTICE_CHIPS = [0, 7, 14, 30, 60, 90]

export default function AddPage({ today, settings, initial, onSave }: Props) {
  const editing = Boolean(initial)
  const [draft, setDraft] = useState<Contract>(
    () =>
      initial ??
      makeContract(
        { currency: settings.currency, jurisdiction: settings.defaultJurisdiction },
        today,
      ),
  )
  const [submitted, setSubmitted] = useState(false)

  const patch = (p: Partial<Contract>) => setDraft((d) => ({ ...d, ...p }))

  const errors = useMemo(() => {
    const e: Record<string, string> = {}
    if (!draft.name.trim()) e.name = 'Give the contract a name you will recognise.'
    if (!isIsoDate(draft.firstRenewalDate)) e.firstRenewalDate = 'Pick the next renewal date.'
    if (!isIsoDate(draft.startDate)) e.startDate = 'Pick the day you signed up.'
    if (!Number.isFinite(draft.noticePeriodDays) || draft.noticePeriodDays < 0 || draft.noticePeriodDays > 730)
      e.noticePeriodDays = 'Enter a notice period between 0 and 730 days.'
    if (!Number.isFinite(draft.amount) || draft.amount < 0) e.amount = 'Enter an amount of 0 or more.'
    if (isIsoDate(draft.startDate) && isIsoDate(draft.firstRenewalDate) && draft.firstRenewalDate < draft.startDate)
      e.firstRenewalDate = 'The renewal date cannot be before the start date.'
    return e
  }, [draft])

  const preview = useMemo(() => {
    if (!draft.name.trim() || !isIsoDate(draft.firstRenewalDate) || !isIsoDate(draft.startDate)) return null
    if (draft.firstRenewalDate < draft.startDate) return null
    return computeDeadline(draft, today)
  }, [draft, today])
  const proof = useMemo(() => (preview && preview.status !== 'missed' ? proofFor(draft, preview) : null), [draft, preview])

  function applyPreset(preset: Preset) {
    setDraft((d) => ({
      ...d,
      ...preset.patch,
      name: d.name.trim() ? d.name : preset.example,
      firstRenewalDate:
        preset.id === 'trial' && d.firstRenewalDate === addDays(today, 30) ? addDays(today, 14) : d.firstRenewalDate,
    }))
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitted(true)
    if (Object.keys(errors).length > 0) return
    onSave({
      ...draft,
      name: draft.name.trim(),
      provider: draft.provider.trim(),
      amount: Number(draft.amount) || 0,
      noticePeriodDays: Math.round(Number(draft.noticePeriodDays) || 0),
      updatedAt: new Date().toISOString(),
    })
  }

  return (
    <main className="page page--add">
      <a className="back" href={editing ? `#/c/${draft.id}` : '#/'}>
        ← {editing ? 'Back to contract' : 'Back to the board'}
      </a>
      <header className="page-head">
        <p className="eyebrow">{editing ? 'Edit contract' : 'New contract'}</p>
        <h1>{editing ? `Edit ${draft.name || 'contract'}` : 'What did you sign up for?'}</h1>
        <p className="page-head__sub">
          Fill in what the contract says. The date to act on the right recalculates with every keystroke, and no
          account is needed to see the date. It is a planning estimate based on your terms, not legal advice.
        </p>
      </header>

      <div className="add__grid">
        <form className="form" onSubmit={submit} noValidate>
          {!editing && (
            <div className="presets" role="group" aria-label="Typical contracts">
              <span className="presets__label">Start with a typical one</span>
              <div className="presets__row">
                {PRESETS.map((p) => (
                  <button key={p.id} type="button" className="chip-btn" onClick={() => applyPreset(p)}>
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <fieldset className="form__group">
            <legend>The contract</legend>
            <div className="field field--wide">
              <label htmlFor="f-name">Name</label>
              <input
                id="f-name"
                type="text"
                value={draft.name}
                placeholder="e.g. Gym membership"
                onChange={(e) => patch({ name: e.target.value })}
                aria-invalid={submitted && Boolean(errors.name)}
                autoComplete="off"
              />
              {submitted && errors.name && <p className="field__error">{errors.name}</p>}
            </div>
            <div className="field">
              <label htmlFor="f-provider">Provider</label>
              <input
                id="f-provider"
                type="text"
                value={draft.provider}
                placeholder="Company or club name"
                onChange={(e) => patch({ provider: e.target.value })}
                autoComplete="off"
              />
            </div>
            <div className="field">
              <label htmlFor="f-category">Type</label>
              <select id="f-category" value={draft.category} onChange={(e) => patch({ category: e.target.value as Contract['category'] })}>
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="f-amount">Amount charged each time</label>
              <div className="field__row">
                <input
                  id="f-amount"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="0.01"
                  value={Number.isFinite(draft.amount) ? draft.amount : ''}
                  onChange={(e) => patch({ amount: e.target.value === '' ? 0 : Number(e.target.value) })}
                  aria-invalid={submitted && Boolean(errors.amount)}
                />
                <select
                  aria-label="Currency"
                  value={draft.currency}
                  onChange={(e) => patch({ currency: e.target.value })}
                >
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              {submitted && errors.amount && <p className="field__error">{errors.amount}</p>}
            </div>
            <div className="field">
              <label htmlFor="f-cycle">Billing cycle</label>
              <select id="f-cycle" value={draft.cycle} onChange={(e) => patch({ cycle: e.target.value as Contract['cycle'] })}>
                {CYCLE_OPTIONS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </fieldset>

          <fieldset className="form__group">
            <legend>Dates and notice</legend>
            <div className="field">
              <label htmlFor="f-start">Signed / started on</label>
              <input
                id="f-start"
                type="date"
                value={draft.startDate}
                onChange={(e) => patch({ startDate: e.target.value })}
                aria-invalid={submitted && Boolean(errors.startDate)}
              />
              {submitted && errors.startDate && <p className="field__error">{errors.startDate}</p>}
            </div>
            <div className="field">
              <label htmlFor="f-renewal">{draft.isTrial ? 'Trial ends (first charge) on' : 'Next renewal date'}</label>
              <input
                id="f-renewal"
                type="date"
                value={draft.firstRenewalDate}
                onChange={(e) => patch({ firstRenewalDate: e.target.value })}
                aria-invalid={submitted && Boolean(errors.firstRenewalDate)}
              />
              {submitted && errors.firstRenewalDate && <p className="field__error">{errors.firstRenewalDate}</p>}
              <p className="field__hint">The date the contract charges you next. If it has passed, PostmarkGap rolls it forward by the cycle.</p>
            </div>
            <div className="field field--wide">
              <label htmlFor="f-notice">Notice period the contract requires (days before renewal)</label>
              <div className="field__row">
                <input
                  id="f-notice"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={730}
                  step={1}
                  value={Number.isFinite(draft.noticePeriodDays) ? draft.noticePeriodDays : ''}
                  onChange={(e) => patch({ noticePeriodDays: e.target.value === '' ? 0 : Number(e.target.value) })}
                  aria-invalid={submitted && Boolean(errors.noticePeriodDays)}
                />
                <div className="chips" role="group" aria-label="Common notice periods">
                  {NOTICE_CHIPS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      className={`chip-btn chip-btn--sm ${draft.noticePeriodDays === n ? 'is-active' : ''}`}
                      onClick={() => patch({ noticePeriodDays: n })}
                    >
                      {n}d
                    </button>
                  ))}
                </div>
              </div>
              {submitted && errors.noticePeriodDays && <p className="field__error">{errors.noticePeriodDays}</p>}
            </div>
            <div className="field">
              <label htmlFor="f-method">How the contract says to cancel</label>
              <select
                id="f-method"
                value={draft.noticeMethod}
                onChange={(e) => patch({ noticeMethod: e.target.value as Contract['noticeMethod'] })}
              >
                {METHOD_OPTIONS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
              <p className="field__hint">{METHOD_OPTIONS.find((m) => m.id === draft.noticeMethod)?.hint}</p>
            </div>
            <div className="field">
              <label htmlFor="f-jurisdiction">Where the contract is governed</label>
              <select
                id="f-jurisdiction"
                value={draft.jurisdiction}
                onChange={(e) => patch({ jurisdiction: e.target.value as Contract['jurisdiction'] })}
              >
                {REGIONS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
              <p className="field__hint">{REGIONS.find((r) => r.id === draft.jurisdiction)?.hint}</p>
            </div>
            <div className="field">
              <label htmlFor="f-channel">How you signed up</label>
              <select id="f-channel" value={draft.channel} onChange={(e) => patch({ channel: e.target.value as Contract['channel'] })}>
                {CHANNELS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
              <p className="field__hint">Decides which statutory cooling-off rights can apply.</p>
            </div>
            <div className="field field--checks">
              <label className="check">
                <input type="checkbox" checked={draft.autoRenew} onChange={(e) => patch({ autoRenew: e.target.checked })} />
                <span>It renews automatically</span>
              </label>
              <label className="check">
                <input type="checkbox" checked={draft.isTrial} onChange={(e) => patch({ isTrial: e.target.checked })} />
                <span>This is a free trial that converts to paid</span>
              </label>
            </div>
          </fieldset>

          <fieldset className="form__group">
            <legend>Cancelling it</legend>
            <div className="field field--wide">
              <label htmlFor="f-url">Cancellation page (optional)</label>
              <input
                id="f-url"
                type="url"
                inputMode="url"
                value={draft.cancelUrl}
                placeholder="https://…"
                onChange={(e) => patch({ cancelUrl: e.target.value })}
                autoComplete="off"
              />
            </div>
            <div className="field">
              <label htmlFor="f-ref">Member / account / policy number</label>
              <input
                id="f-ref"
                type="text"
                value={draft.accountRef}
                placeholder="Quoted in the notice"
                onChange={(e) => patch({ accountRef: e.target.value })}
                autoComplete="off"
              />
            </div>
            <div className="field">
              <label htmlFor="f-address">Provider’s postal address (for mailed notices)</label>
              <textarea
                id="f-address"
                rows={2}
                value={draft.providerAddress}
                placeholder="Street, city, state, ZIP"
                onChange={(e) => patch({ providerAddress: e.target.value })}
              />
            </div>
            <div className="field field--wide">
              <label htmlFor="f-notes">Notes</label>
              <textarea
                id="f-notes"
                rows={2}
                value={draft.notes}
                placeholder="Where the notice clause is, who you spoke to, anything you want to remember."
                onChange={(e) => patch({ notes: e.target.value })}
              />
            </div>
          </fieldset>

          <div className="form__actions">
            <button type="submit" className="btn btn--primary">
              <IconCheck size={18} /> {editing ? 'Save changes' : 'Save contract'}
            </button>
            <a className="btn btn--ghost" href={editing ? `#/c/${draft.id}` : '#/'}>
              Cancel
            </a>
            {submitted && Object.keys(errors).length > 0 && (
              <span className="form__error" role="alert">
                Fix the highlighted fields to save.
              </span>
            )}
          </div>
        </form>

        <aside className="preview">
          <p className="eyebrow">Live preview</p>
          <p className="sr-only" role="status">
            {preview
              ? preview.status === 'missed'
                ? preview.nextWindow
                  ? `Window passed. Next plan-by date ${formatDate(preview.nextWindow.submitByDate)}, ${preview.nextWindow.daysLeft} days away.`
                  : 'Window passed. This agreement does not renew.'
                : `Plan to act by ${formatDate(preview.submitByDate)}, ${preview.daysLeft} days left.`
              : 'Enter a name and a renewal date to see the date.'}
          </p>
          {preview ? (
            <div className={`preview__card preview__card--${preview.status}`}>
              <div className="preview__top">
                <span className="preview__name">{draft.name.trim() || 'Untitled contract'}</span>
                <StatusBadge result={preview} />
              </div>
              <div className="preview__count">
                <span className="preview__num">{countLabel(preview).value}</span>
                <span className="preview__unit">{countLabel(preview).unit}</span>
              </div>
              <p className="preview__verdict">
                {preview.status === 'missed'
                  ? preview.nextWindow
                    ? `This cycle is gone. Plan to act by ${formatDate(preview.nextWindow.submitByDate)} to stop the ${formatDate(preview.nextWindow.renewalDate)} renewal.`
                    : 'The end date has passed.'
                  : preview.status === 'today'
                    ? 'Today is the day to act on the notice.'
                    : `Plan to act by ${formatDate(preview.submitByDate)} to stop the ${formatMoney(preview.atRiskAmount, draft.currency)} renewal on ${formatDate(preview.renewalDate)}.`}
              </p>
              <p className="preview__status-note">{STATUS_META[preview.status].sentence}</p>
              <ol className="preview__steps">
                {preview.explain.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ol>
              {preview.coolingOff && (
                <p className="preview__cool">
                  Statutory cooling-off may still apply until {formatDate(preview.coolingOff.endsOn)} ({' '}
                  {preview.coolingOff.statute}).
                </p>
              )}
              {hasWayOut(preview) && preview.secondChance[0] && (
                <p className="preview__cool">
                  You missed it. You may still have a way out
                  {preview.secondChance[0].lastDay ? ` until ${formatDate(preview.secondChance[0].lastDay)}` : ''}.
                </p>
              )}
              {proof && (
                <p className="preview__proof">
                  Forward check ✓ {proof.planned.meets ? 'arrives in time' : 'does not arrive in time'}
                  {proof.oneDayLater.meets
                    ? ' · one day later still works'
                    : ` · one day later arrives ${proof.oneDayLater.daysLate} ${proof.oneDayLater.daysLate === 1 ? 'day' : 'days'} late`}
                </p>
              )}
            </div>
          ) : (
            <div className="preview__empty">
              <p>Start typing a name and a renewal date. The date to act on appears here as you go.</p>
            </div>
          )}
          {preview && isIsoDate(draft.startDate) && (
            <ChannelStrip contract={draft} today={today} onPick={(method) => patch({ noticeMethod: method })} />
          )}
          <p className="preview__foot">
            Planning estimate based on your terms and our calendar assumptions. Check the provider’s cutoff and
            accepted method. Nothing is uploaded while you type: saving keeps the contract in this browser, and in
            your account if you are signed in.
          </p>
          <a className="preview__back" href="#/rules">
            Not sure about the notice period? Check the rulebook <IconArrowRight size={14} />
          </a>
        </aside>
      </div>
    </main>
  )
}
