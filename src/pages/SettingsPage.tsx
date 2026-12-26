import { useState } from 'react'
import { REGIONS } from '../engine/rules'
import type { Region } from '../engine/types'
import type { AppSettings, AppState } from '../store/state'
import { IconCheck, IconDownload, IconMonitor, IconMoon, IconSun, IconTrash } from '../ui/icons'

export interface SessionInfo {
  userId: string | null
  email: string | null
  loading: boolean
  syncing: boolean
  /** True once the first pull + merge for this account has finished; pushes wait for it. */
  ready: boolean
  error: string | null
}

interface Props {
  state: AppState
  session: SessionInfo
  cloudOn: boolean
  /** How many of the visitor's own (non-example) contracts sit in the guest board on this device. */
  guestPersonalCount: number
  onUpdateSettings: (patch: Partial<AppSettings>) => void
  onExport: () => void
  onImport: (json: string) => string | null
  onLoadExamples: () => void
  onClearBoard: () => void
  onCopyGuest: () => number
  onSignIn: (email: string, password: string) => Promise<string | null>
  onSignUp: (email: string, password: string) => Promise<string | null>
  onSignOut: () => void
}

const THEMES: { id: AppSettings['theme']; label: string; icon: typeof IconSun }[] = [
  { id: 'auto', label: 'System', icon: IconMonitor },
  { id: 'light', label: 'Light', icon: IconSun },
  { id: 'dark', label: 'Dark', icon: IconMoon },
]

const CURRENCIES = ['USD', 'EUR', 'GBP', 'KRW', 'JPY', 'CAD', 'AUD']

export default function SettingsPage({
  state,
  session,
  cloudOn,
  guestPersonalCount,
  onUpdateSettings,
  onExport,
  onImport,
  onLoadExamples,
  onClearBoard,
  onCopyGuest,
  onSignIn,
  onSignUp,
  onSignOut,
}: Props) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState<'in' | 'up' | null>(null)
  const [authError, setAuthError] = useState<string | null>(null)
  const [dataMsg, setDataMsg] = useState<string | null>(null)

  const active = state.contracts.filter((c) => c.status === 'active').length
  const examples = state.contracts.filter((c) => c.isExample).length

  async function submit(kind: 'in' | 'up') {
    setAuthError(null)
    if (!email.trim() || password.length < 8) {
      setAuthError('Enter your email and a password of at least 8 characters.')
      return
    }
    setBusy(kind)
    const err = kind === 'in' ? await onSignIn(email.trim(), password) : await onSignUp(email.trim(), password)
    setBusy(null)
    if (err) setAuthError(err)
    else setPassword('')
  }

  return (
    <main className="page page--settings">
      <a className="back" href="#/">
        ← Board
      </a>
      <header className="page-head">
        <p className="eyebrow">Settings</p>
        <h1>Your name, your theme, your data.</h1>
      </header>

      <div className="settings">
        <section className="panel">
          <h2>You</h2>
          <p className="panel__lead">The name goes at the bottom of every notice letter.</p>
          <div className="field">
            <label htmlFor="s-name">Name on notices</label>
            <input
              id="s-name"
              type="text"
              value={state.settings.displayName}
              placeholder="e.g. Jordan Lee"
              onChange={(e) => onUpdateSettings({ displayName: e.target.value })}
              autoComplete="name"
            />
          </div>
          <div className="field">
            <label htmlFor="s-juris">Default jurisdiction for new contracts</label>
            <select
              id="s-juris"
              value={state.settings.defaultJurisdiction}
              onChange={(e) => onUpdateSettings({ defaultJurisdiction: e.target.value as Region })}
            >
              {REGIONS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="s-currency">Default currency</label>
            <select
              id="s-currency"
              value={state.settings.currency}
              onChange={(e) => onUpdateSettings({ currency: e.target.value })}
            >
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </section>

        <section className="panel">
          <h2>Appearance</h2>
          <p className="panel__lead">PostmarkGap follows your system theme unless you pick one.</p>
          <div className="segmented" role="radiogroup" aria-label="Theme">
            {THEMES.map((t) => {
              const Icon = t.icon
              const on = state.settings.theme === t.id
              return (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  className={`segmented__btn ${on ? 'is-active' : ''}`}
                  onClick={() => onUpdateSettings({ theme: t.id })}
                >
                  <Icon size={17} /> {t.label}
                </button>
              )
            })}
          </div>
        </section>

        <section className="panel">
          <h2>Your data</h2>
          <p className="panel__lead">
            {state.contracts.length} contracts ({active} live{examples > 0 ? `, ${examples} fictional examples` : ''})
            are stored in this browser under{' '}
            <code>{session.userId ? `cancelby:v2:user:${session.userId}` : 'cancelby:v2:guest'}</code>
            {session.email ? ' and synced to your account.' : ' — guest boards never leave this device.'} Example
            contracts are fictional and are never synced. Export everything as a JSON file any time.
          </p>
          <div className="settings__actions">
            <button type="button" className="btn btn--ghost" onClick={onExport}>
              <IconDownload size={16} /> Export JSON
            </button>
            <label className="btn btn--ghost file-btn">
              Import JSON
              <input
                type="file"
                accept="application/json,.json"
                onChange={async (e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (!file) return
                  const text = await file.text()
                  const err = onImport(text)
                  setDataMsg(err ?? 'Board imported.')
                }}
              />
            </label>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => {
                onLoadExamples()
                setDataMsg('Example board loaded. Fictional rows stay on this device and never sync.')
              }}
            >
              Load example board
            </button>
            <button
              type="button"
              className="btn btn--danger"
              onClick={() => {
                if (window.confirm('Clear every contract from this board? This cannot be undone.')) {
                  onClearBoard()
                  setDataMsg('Board cleared.')
                }
              }}
            >
              <IconTrash size={16} /> Clear all
            </button>
          </div>
          {dataMsg && (
            <p className="settings__msg" role="status">
              {dataMsg}
            </p>
          )}
        </section>

        <section className="panel" id="sync">
          <h2>Sync with AWS Amplify</h2>
          {cloudOn ? (
            session.email ? (
              <>
                <p className="panel__lead">
                  <span className="sync-dot is-on" aria-hidden="true" /> Signed in as <strong>{session.email}</strong>.
                  Contracts and ticked checklists sync to the app’s Postgres database through the Amplify data API.
                  Row level security keeps every row to its owner, and the primary key is the owner plus the
                  contract id, so two accounts can hold the same client ids without colliding.
                </p>
                {session.syncing && <p className="settings__msg">Syncing…</p>}
                {session.error && (
                  <p className="settings__msg settings__msg--error" role="alert">
                    {session.error}
                  </p>
                )}
                {guestPersonalCount > 0 && (
                  <div className="settings__copy">
                    <p className="panel__lead panel__lead--small">
                      This browser also holds {guestPersonalCount}{' '}
                      {guestPersonalCount === 1 ? 'contract' : 'contracts'} from before you signed in. They stay on
                      the guest board until you copy them into this account.
                    </p>
                    <button
                      type="button"
                      className="btn btn--ghost"
                      onClick={() => {
                        const n = onCopyGuest()
                        setDataMsg(
                          n > 0
                            ? `Copied ${n} guest ${n === 1 ? 'contract' : 'contracts'} into this account.`
                            : 'Nothing left to copy from the guest board.',
                        )
                      }}
                    >
                      Copy {guestPersonalCount} guest {guestPersonalCount === 1 ? 'contract' : 'contracts'} into this
                      account
                    </button>
                  </div>
                )}
                <button type="button" className="btn btn--ghost" onClick={onSignOut}>
                  Sign out
                </button>
              </>
            ) : (
              <>
                <p className="panel__lead">
                  Create an account to keep your board on every device. Signing in opens that account’s own board:
                  example rows and the guest board on this device are not mixed into it, and a different account
                  gets its own separate board.
                </p>
                <form
                  className="auth"
                  onSubmit={(e) => {
                    e.preventDefault()
                    void submit('in')
                  }}
                >
                  <div className="field">
                    <label htmlFor="s-email">Email</label>
                    <input
                      id="s-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      autoComplete="email"
                      placeholder="you@example.com"
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="s-password">Password</label>
                    <input
                      id="s-password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="current-password"
                      placeholder="At least 8 characters"
                      minLength={8}
                    />
                  </div>
                  {authError && (
                    <p className="settings__msg settings__msg--error" role="alert">
                      {authError}
                    </p>
                  )}
                  {session.error && !authError && <p className="settings__msg settings__msg--error">{session.error}</p>}
                  <div className="settings__actions">
                    <button type="submit" className="btn btn--primary" disabled={busy !== null}>
                      {busy === 'in' ? 'Signing in…' : 'Sign in'}
                    </button>
                    <button
                      type="button"
                      className="btn btn--ghost"
                      disabled={busy !== null}
                      onClick={() => void submit('up')}
                    >
                      {busy === 'up' ? 'Creating account…' : 'Create account'}
                    </button>
                  </div>
                </form>
                <p className="panel__lead panel__lead--small">
                  <IconCheck size={14} /> Guests keep working without an account. Everything is saved in this browser.
                </p>
              </>
            )
          ) : (
            <>
              <p className="panel__lead">
                This build is running in guest mode: contracts stay in this browser under{' '}
                <code>cancelby:v2:guest</code>. On an AWS Amplify deployment, the backend URL and publishable key
                are injected at build time and the same screen becomes a sign-in for the app’s Postgres database.
              </p>
              <p className="panel__lead panel__lead--small">
                <span className="sync-dot" aria-hidden="true" /> Backend not configured in this build.
              </p>
            </>
          )}
        </section>
      </div>
    </main>
  )
}
