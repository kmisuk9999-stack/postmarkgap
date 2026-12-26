import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { localToday } from './engine/dates'
import { computeDeadline, sortResults } from './engine/deadline'
import { buildCalendar, icsFileName } from './engine/ics'
import { cloudApi, isCloudConfigured, type ContractPayload, type CloudSession } from './lib/cloud'
import { downloadText } from './lib/download'
import AddPage from './pages/AddPage'
import BoardPage from './pages/BoardPage'
import DetailPage from './pages/DetailPage'
import RulesPage from './pages/RulesPage'
import SettingsPage, { type SessionInfo } from './pages/SettingsPage'
import {
  GUEST_STORAGE_KEY,
  copyPersonalInto,
  demoContracts,
  exportState,
  importState,
  loadState,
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
  type AppSettings,
  type AppState,
} from './store/state'
import type { Contract, NoticeMethod } from './engine/types'
import { IconMark, IconMoon, IconSun } from './ui/icons'

type Route =
  | { name: 'board' }
  | { name: 'add' }
  | { name: 'detail'; id: string }
  | { name: 'edit'; id: string }
  | { name: 'rules' }
  | { name: 'settings' }

function parseHash(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean)
  if (parts[0] === 'new') return { name: 'add' }
  if (parts[0] === 'rules') return { name: 'rules' }
  if (parts[0] === 'settings') return { name: 'settings' }
  if (parts[0] === 'c' && parts[1]) {
    const id = decodeURIComponent(parts[1])
    return parts[2] === 'edit' ? { name: 'edit', id } : { name: 'detail', id }
  }
  return { name: 'board' }
}

function safeStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null
  } catch {
    return null
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/**
 * Merge the cloud copy into one account's local board: newer wins, unknown rows are added, and
 * rows the cloud does not have (or that are newer locally) are queued for upload.
 * Example rows never leave the browser.
 */
function mergeBoards(local: AppState, remote: ContractPayload[]): { state: AppState; toPush: ContractPayload[] } {
  const remoteById = new Map(remote.map((r) => [r.contract.id, r]))
  const localById = new Map(local.contracts.map((c) => [c.id, c]))
  const contracts: Contract[] = []
  const checks: Record<string, string[]> = {}
  const toPush: ContractPayload[] = []

  for (const c of local.contracts) {
    if (c.isExample) {
      contracts.push(c)
      if (local.checks[c.id]) checks[c.id] = local.checks[c.id]
      continue
    }
    const r = remoteById.get(c.id)
    if (r && r.contract.updatedAt > c.updatedAt) {
      contracts.push(r.contract)
      checks[c.id] = r.checks
      continue
    }
    const localChecks = local.checks[c.id] ?? []
    contracts.push(c)
    checks[c.id] = localChecks
    const sameChecks = r && JSON.stringify([...r.checks].sort()) === JSON.stringify([...localChecks].sort())
    if (!r || r.contract.updatedAt < c.updatedAt || !sameChecks) {
      toPush.push({ contract: c, checks: localChecks })
    }
  }
  for (const r of remote) {
    if (r.contract.isExample) continue
    if (!localById.has(r.contract.id)) {
      contracts.push(r.contract)
      checks[r.contract.id] = r.checks
    }
  }
  return { state: { ...local, contracts, checks }, toPush }
}

export default function App() {
  const cloudOn = isCloudConfigured()
  const [today, setToday] = useState(() => localToday())
  const [state, setState] = useState<AppState>(() => {
    const stored = loadState(safeStorage(), GUEST_STORAGE_KEY, localToday())
    return stored ?? seedState(localToday())
  })
  const stateRef = useRef(state)
  stateRef.current = state
  /** The scope the current board belongs to: null = guest, or the signed-in user's id. */
  const scopeRef = useRef<string | null>(null)
  /** Bumped on every sign-in/sign-out so a late pull can never land in the wrong account. */
  const generationRef = useRef(0)
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash))
  const [session, setSession] = useState<SessionInfo>({
    userId: null,
    email: null,
    loading: cloudOn,
    syncing: false,
    ready: false,
    error: null,
  })
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false,
  )

  /** Load the board for a scope (guest or one account) from its own storage key. */
  const activateScope = useCallback((userId: string | null) => {
    scopeRef.current = userId
    const storage = safeStorage()
    const key = storageKeyFor(userId)
    const loaded = userId
      ? (loadState(storage, key, today) ?? newUserState())
      : (loadState(storage, GUEST_STORAGE_KEY, today) ?? seedState(today))
    stateRef.current = loaded
    setState(loaded)
  }, [today])

  const persist = useCallback((next: AppState) => {
    stateRef.current = next
    setState(next)
    saveState(safeStorage(), storageKeyFor(scopeRef.current), next)
  }, [])

  useEffect(() => {
    const onHash = () => {
      setRoute(parseHash(window.location.hash))
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  // A tab left open past midnight should not keep showing yesterday's count.
  useEffect(() => {
    const refresh = () => {
      const t = localToday()
      setToday((prev) => (prev === t ? prev : t))
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', refresh)
    const id = window.setInterval(refresh, 60_000)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', refresh)
      window.clearInterval(id)
    }
  }, [])

  // Theme: explicit light/dark, or follow the system.
  const dark = state.settings.theme === 'dark' || (state.settings.theme === 'auto' && systemDark)
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
  }, [dark])
  useEffect(() => {
    if (!window.matchMedia) return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => setSystemDark(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  /**
   * Pull the account's rows and merge them into that account's own board, then upload anything
   * that is newer locally. Runs only for the generation it was started in.
   */
  const syncAccount = useCallback(async (account: CloudSession) => {
    const gen = generationRef.current
    setSession((s) => ({ ...s, syncing: true, error: null }))
    const { rows, error } = await cloudApi.pullContracts(today)
    if (gen !== generationRef.current || scopeRef.current !== account.userId) return
    if (error) {
      setSession((s) => ({ ...s, syncing: false, error: error.message }))
      return
    }
    const merged = mergeBoards(stateRef.current, rows)
    persist(merged.state)
    let pushError = null as string | null
    if (merged.toPush.length > 0) {
      const err = await cloudApi.pushContracts(merged.toPush, account.userId)
      if (err) pushError = err.message
    }
    if (gen !== generationRef.current) return
    setSession((s) => ({ ...s, syncing: false, ready: true, error: pushError }))
  }, [persist, today])

  // On boot: if a session is stored, switch to that account's own board and sync it.
  useEffect(() => {
    if (!cloudOn) return
    let cancelled = false
    void (async () => {
      const account = await cloudApi.getSession()
      if (cancelled) return
      if (!account) {
        setSession((s) => ({ ...s, loading: false }))
        return
      }
      generationRef.current += 1
      activateScope(account.userId)
      setSession((s) => ({ ...s, userId: account.userId, email: account.email, loading: false }))
      await syncAccount(account)
    })()
    return () => {
      cancelled = true
    }
  }, [cloudOn, activateScope, syncAccount])

  const pushOne = useCallback((next: AppState, id: string) => {
    const userId = session.userId
    if (!userId || !session.ready) return
    const contract = next.contracts.find((c) => c.id === id)
    if (!contract || contract.isExample) return
    void cloudApi.pushContracts([{ contract, checks: next.checks[id] ?? [] }], userId).then((err) => {
      if (err) setSession((s) => ({ ...s, error: `Could not sync: ${err.message}` }))
    })
  }, [session.userId, session.ready])

  const pushMany = useCallback((next: AppState, ids: string[]) => {
    const userId = session.userId
    if (!userId || !session.ready) return
    const payloads = ids
      .map((id) => next.contracts.find((c) => c.id === id))
      .filter((c): c is Contract => c !== undefined && !c.isExample)
      .map((contract) => ({ contract, checks: next.checks[contract.id] ?? [] }))
    if (payloads.length === 0) return
    void cloudApi.pushContracts(payloads, userId).then((err) => {
      if (err) setSession((s) => ({ ...s, error: `Could not sync: ${err.message}` }))
    })
  }, [session.userId, session.ready])

  const handleSaveContract = useCallback((contract: Contract) => {
    const next = upsertContract(stateRef.current, contract)
    persist(next)
    pushOne(next, contract.id)
    window.location.hash = `#/c/${encodeURIComponent(contract.id)}`
  }, [persist, pushOne])

  const handleChangeMethod = useCallback((contract: Contract, method: NoticeMethod) => {
    const updated: Contract = { ...contract, noticeMethod: method, updatedAt: new Date().toISOString() }
    const next = upsertContract(stateRef.current, updated)
    persist(next)
    pushOne(next, contract.id)
  }, [persist, pushOne])

  const handleDelete = useCallback((id: string) => {
    const target = stateRef.current.contracts.find((c) => c.id === id)
    const next = removeContract(stateRef.current, id)
    persist(next)
    if (target && !target.isExample && session.userId) {
      void cloudApi.deleteContract(id).then((err) => {
        if (err) setSession((s) => ({ ...s, error: err.message }))
      })
    }
    window.location.hash = '#/'
  }, [persist, session.userId])

  const handleMarkCancelled = useCallback((id: string) => {
    const next = markCancelled(stateRef.current, id, today)
    persist(next)
    pushOne(next, id)
  }, [persist, pushOne, today])

  const handleRestore = useCallback((id: string) => {
    const next = restoreActive(stateRef.current, id)
    persist(next)
    pushOne(next, id)
  }, [persist, pushOne])

  const handleToggleCheck = useCallback((contractId: string, itemId: string) => {
    const base = toggleCheck(stateRef.current, contractId, itemId)
    const now = new Date().toISOString()
    const next: AppState = {
      ...base,
      contracts: base.contracts.map((c) => (c.id === contractId ? { ...c, updatedAt: now } : c)),
    }
    persist(next)
    pushOne(next, contractId)
  }, [persist, pushOne])

  const handleUpdateSettings = useCallback((patch: Partial<AppSettings>) => {
    const current = stateRef.current
    persist({ ...current, settings: { ...current.settings, ...patch } })
  }, [persist])

  const handleExport = useCallback(() => {
    downloadText('postmarkgap-board.json', exportState(stateRef.current), 'application/json;charset=utf-8')
  }, [])

  const handleImport = useCallback((json: string): string | null => {
    try {
      const next = importState(json, today)
      persist(next)
      pushMany(next, next.contracts.map((c) => c.id))
      return null
    } catch (error) {
      return errorMessage(error)
    }
  }, [persist, pushMany, today])

  /** Load the fictional example board into the current scope. Examples never sync. */
  const handleLoadExamples = useCallback(() => {
    const current = stateRef.current
    const examples = demoContracts(today)
    const personal = current.contracts.filter((c) => !c.isExample)
    const ids = new Set(personal.map((c) => c.id))
    const contracts = [...personal, ...examples.filter((c) => !ids.has(c.id))]
    persist({ ...current, contracts })
  }, [persist, today])

  /** "Start my own": drop the example rows and keep whatever the visitor added. */
  const handleStartOwn = useCallback(() => {
    persist(removeExamples(stateRef.current))
    window.location.hash = '#/new'
  }, [persist])

  const handleClearBoard = useCallback(() => {
    const current = stateRef.current
    if (session.userId) {
      for (const c of current.contracts) {
        if (!c.isExample) void cloudApi.deleteContract(c.id).then((err) => {
          if (err) setSession((s) => ({ ...s, error: err.message }))
        })
      }
    }
    persist({ ...current, contracts: [], checks: {} })
  }, [persist, session.userId])

  const handleCopyGuest = useCallback((): number => {
    const userId = session.userId
    if (!userId) return 0
    const guest = loadState(safeStorage(), GUEST_STORAGE_KEY, today)
    if (!guest) return 0
    const { state: next, copied } = copyPersonalInto(stateRef.current, guest)
    if (copied > 0) {
      persist(next)
      pushMany(next, next.contracts.filter((c) => !c.isExample).map((c) => c.id))
    }
    return copied
  }, [persist, pushMany, session.userId, today])

  const handleSignIn = useCallback(async (email: string, password: string): Promise<string | null> => {
    const err = await cloudApi.signIn(email, password)
    if (err) return err.message
    const account = await cloudApi.getSession()
    if (!account) return 'Signed in, but the session could not be read. Try reloading.'
    generationRef.current += 1
    activateScope(account.userId)
    setSession({ userId: account.userId, email: account.email ?? email, loading: false, syncing: true, ready: false, error: null })
    await syncAccount(account)
    return null
  }, [activateScope, syncAccount])

  const handleSignUp = useCallback(async (email: string, password: string): Promise<string | null> => {
    const err = await cloudApi.signUp(email, password)
    if (err) {
      // Some backends require a separate sign-in after sign-up.
      const signInErr = await cloudApi.signIn(email, password)
      if (signInErr) return err.message
    }
    return handleSignIn(email, password)
  }, [handleSignIn])

  const handleSignOut = useCallback(() => {
    generationRef.current += 1
    void cloudApi.signOut().then((err) => {
      if (err) setSession((s) => ({ ...s, error: err.message }))
    })
    scopeRef.current = null
    setSession({ userId: null, email: null, loading: false, syncing: false, ready: false, error: null })
    activateScope(null)
  }, [activateScope])

  const items = useMemo(
    () => state.contracts.map((contract) => ({ contract, result: computeDeadline(contract, today) })),
    [state.contracts, today],
  )
  const activeItems = useMemo(() => sortResults(items.filter((i) => i.contract.status === 'active')), [items])
  const cancelledItems = useMemo(() => items.filter((i) => i.contract.status === 'cancelled'), [items])
  const summary = useMemo(() => summarize(items), [items])
  const hasExamples = useMemo(() => state.contracts.some((c) => c.isExample), [state.contracts])
  const guestPersonalCount = useMemo(() => {
    if (!session.userId) return 0
    const guest = loadState(safeStorage(), GUEST_STORAGE_KEY, today)
    return guest ? personalPart(guest).contracts.length : 0
  }, [session.userId, today, state])

  const handleDownloadAll = useCallback(() => {
    const ics = buildCalendar(activeItems, new Date())
    downloadText(icsFileName('deadlines'), ics, 'text/calendar;charset=utf-8')
  }, [activeItems])

  const detailItem =
    route.name === 'detail' || route.name === 'edit' ? items.find((i) => i.contract.id === route.id) : undefined

  return (
    <div className="app">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="topbar">
        <a className="brand" href="#/" aria-label="PostmarkGap board">
          <IconMark size={26} />
          <span className="brand__name">PostmarkGap</span>
        </a>
        <nav className="nav" aria-label="Main">
          <a href="#/" className={route.name === 'board' ? 'is-active' : ''} aria-current={route.name === 'board' ? 'page' : undefined}>
            Board
          </a>
          <a href="#/rules" className={route.name === 'rules' ? 'is-active' : ''} aria-current={route.name === 'rules' ? 'page' : undefined}>
            Rules
          </a>
          <a href="#/settings" className={route.name === 'settings' ? 'is-active' : ''} aria-current={route.name === 'settings' ? 'page' : undefined}>
            Settings
          </a>
        </nav>
        <div className="topbar__right">
          {cloudOn && (
            <span className={`sync-chip ${session.email ? 'is-on' : ''}`} title={session.email ?? 'Guest mode'}>
              <span className="sync-dot" aria-hidden="true" />
              <span className="sync-chip__text">{session.email ? 'Synced' : 'Guest'}</span>
            </span>
          )}
          <button
            type="button"
            className="icon-btn"
            onClick={() => handleUpdateSettings({ theme: dark ? 'light' : 'dark' })}
            aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
            title={dark ? 'Switch to light theme' : 'Switch to dark theme'}
          >
            {dark ? <IconSun size={19} /> : <IconMoon size={19} />}
          </button>
        </div>
      </header>

      <div id="main">
        {route.name === 'board' && (
          <BoardPage
            today={today}
            sorted={activeItems}
            cancelled={cancelledItems}
            summary={summary}
            hasExamples={hasExamples}
            onStartOwn={handleStartOwn}
            onLoadExamples={handleLoadExamples}
            onDownloadAll={handleDownloadAll}
          />
        )}

        {route.name === 'add' && (
          <AddPage today={today} settings={state.settings} onSave={handleSaveContract} />
        )}

        {route.name === 'edit' && detailItem && (
          <AddPage
            key={detailItem.contract.id}
            today={today}
            settings={state.settings}
            initial={detailItem.contract}
            onSave={handleSaveContract}
          />
        )}

        {route.name === 'detail' && detailItem && (
          <DetailPage
            contract={detailItem.contract}
            result={detailItem.result}
            checks={state.checks[detailItem.contract.id] ?? []}
            settings={state.settings}
            today={today}
            onToggleCheck={(itemId) => handleToggleCheck(detailItem.contract.id, itemId)}
            onChangeMethod={(method) => handleChangeMethod(detailItem.contract, method)}
            onMarkCancelled={() => handleMarkCancelled(detailItem.contract.id)}
            onRestore={() => handleRestore(detailItem.contract.id)}
            onDelete={() => handleDelete(detailItem.contract.id)}
            onDownloadIcs={() => {
              const ics = buildCalendar([detailItem], new Date())
              downloadText(icsFileName(detailItem.contract.name), ics, 'text/calendar;charset=utf-8')
            }}
          />
        )}

        {(route.name === 'detail' || route.name === 'edit') && !detailItem && (
          <main className="page page--missing">
            <p className="eyebrow">Not found</p>
            <h1>That contract is not on this board.</h1>
            <p className="page-head__sub">It may have been deleted, or this link came from another browser.</p>
            <a className="btn btn--primary" href="#/">
              Back to the board
            </a>
          </main>
        )}

        {route.name === 'rules' && <RulesPage />}

        {route.name === 'settings' && (
          <SettingsPage
            state={state}
            session={session}
            cloudOn={cloudOn}
            guestPersonalCount={guestPersonalCount}
            onUpdateSettings={handleUpdateSettings}
            onExport={handleExport}
            onImport={handleImport}
            onLoadExamples={handleLoadExamples}
            onClearBoard={handleClearBoard}
            onCopyGuest={handleCopyGuest}
            onSignIn={handleSignIn}
            onSignUp={handleSignUp}
            onSignOut={handleSignOut}
          />
        )}
      </div>

      <footer className="footer">
        <div className="footer__inner">
          <div className="footer__brand">
            <IconMark size={20} /> PostmarkGap
          </div>
          <p className="footer__line">
            PostmarkGap does date arithmetic and explains public rules. It is not legal advice, and it does not
            cancel anything for you.
          </p>
          <p className="footer__line footer__line--small">
            Built on AWS Amplify: static hosting, a Postgres data API with row level security, and email sign-in.
            Deadlines are calculated on this device. Guest boards never leave this browser; example contracts are
            fictional and never sync.
          </p>
        </div>
      </footer>
    </div>
  )
}
