// Interaction checks against the local preview build through CDP.
// Usage: node scripts/verify-interact.mjs [baseUrl]

const PORT = Number(process.env.CDP_PORT ?? 9222)
const BASE = process.argv[2] ?? 'http://127.0.0.1:4173'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()
const page = list.find((t) => t.type === 'page')
const ws = new WebSocket(page.webSocketDebuggerUrl)
let seq = 0
const pending = new Map()
ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data)
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg)
    pending.delete(msg.id)
  }
})
await new Promise((r) => ws.addEventListener('open', r, { once: true }))
const send = (method, params = {}) =>
  new Promise((resolvePromise) => {
    const id = ++seq
    pending.set(id, resolvePromise)
    ws.send(JSON.stringify({ id, method, params }))
  })
const evaluate = async (expression) => {
  const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  if (res.result?.exceptionDetails) throw new Error('evaluate failed: ' + JSON.stringify(res.result.exceptionDetails).slice(0, 500))
  return res.result?.result?.value
}
const goto = async (url) => {
  await send('Page.navigate', { url })
  await sleep(800)
}
await send('Page.enable')
await send('Runtime.enable')
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false })

const results = []
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail })
  if (!ok) console.log('FAIL', name, detail)
}

// --- 1. Channel strip, proof details, checklist persistence on the way-out example ---
await goto(BASE + '/')
await evaluate(`localStorage.clear(); true`)
await goto(BASE + '/#/c/example-b-gym-renewal')

const before = await evaluate(`document.querySelector('.math__cell--result strong')?.textContent`)
const online = await evaluate(`(() => {
  const el = document.querySelector('.channel input[value="online"]')
  if (!el) return 'missing'
  el.click()
  return 'clicked'
})()`)
await sleep(400)
const after = await evaluate(`document.querySelector('.math__cell--result strong')?.textContent`)
const method = await evaluate(`JSON.parse(localStorage.getItem('cancelby:v2:guest')).contracts.find(c => c.id === 'example-b-gym-renewal').noticeMethod`)
check('channel strip moves the plan-by date when picking Online', online === 'clicked' && before === 'Tue, Nov 16, 2027' && after === 'Sat, Nov 20, 2027', `${before} -> ${after}, method=${method}`)
check('channel strip saves the picked method', method === 'online', String(method))

await send('Page.reload')
await sleep(800)
const persistedMethod = await evaluate(`JSON.parse(localStorage.getItem('cancelby:v2:guest')).contracts.find(c => c.id === 'example-b-gym-renewal').noticeMethod`)
const radioChecked = await evaluate(`document.querySelector('.channel input[value="online"]')?.checked`)
check('picked method survives a reload', persistedMethod === 'online' && radioChecked === true, `${persistedMethod}/${radioChecked}`)

const proofText = await evaluate(`(() => {
  const d = document.querySelector('details.proof')
  if (!d) return 'no details'
  d.open = true
  return d.textContent.replace(/\\s+/g, ' ').trim()
})()`)
check('forward proof reads out both checks', /Forward check/.test(proofText) && /One day later/.test(proofText), proofText.slice(0, 220))

const firstCheck = await evaluate(`(() => {
  const input = document.querySelector('.checklist input[type=checkbox]')
  if (!input) return 'missing'
  input.click()
  return 'clicked'
})()`)
await sleep(200)
await send('Page.reload')
await sleep(800)
const stillChecked = await evaluate(`document.querySelector('.checklist input[type=checkbox]')?.checked`)
check('checklist tick persists across reload', firstCheck === 'clicked' && stillChecked === true, `${firstCheck}/${stillChecked}`)

// --- 2. Add a personal contract next to the examples ---
await evaluate(`localStorage.clear(); true`)
await goto(BASE + '/')
await goto(BASE + '/#/new')
const added = await evaluate(`(() => {
  const set = (sel, value) => {
    const el = document.querySelector(sel)
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value)
    el.dispatchEvent(new Event('input', { bubbles: true }))
  }
  set('#f-name', 'My own gym')
  set('#f-renewal', '2027-04-18')
  set('#f-start', '2027-01-01')
  set('#f-notice', '7')
  const sel = document.querySelector('#f-method')
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(sel, 'mail')
  sel.dispatchEvent(new Event('change', { bubbles: true }))
  return true
})()`)
await sleep(300)
const previewHas = await evaluate(`(() => {
  const txt = document.querySelector('.preview')?.textContent ?? ''
  return { strip: document.querySelectorAll('.channel').length, hasApr6: /Apr 6, 2027/.test(txt), proof: /Forward check/.test(txt) }
})()`)
check('add preview shows 5-channel strip, Apr 6 and the forward check', added && previewHas.strip === 5 && previewHas.hasApr6 && previewHas.proof, JSON.stringify(previewHas))

await evaluate(`document.querySelector('button[type=submit]').click(); true`)
await sleep(500)
const afterSave = await evaluate(`(() => {
  const state = JSON.parse(localStorage.getItem('cancelby:v2:guest'))
  const mine = state.contracts.find(c => c.name === 'My own gym')
  return { hash: location.hash, total: state.contracts.length, mine: mine ? { id: mine.id, isExample: mine.isExample, method: mine.noticeMethod, notice: mine.noticePeriodDays } : null }
})()`)
check('saving adds a personal (non-example) contract', afterSave.total === 9 && afterSave.mine?.isExample === false && afterSave.mine?.method === 'mail' && String(afterSave.hash).startsWith('#/c/'), JSON.stringify(afterSave))

await goto(BASE + '/#/')
const boardAfter = await evaluate(`({ cards: document.querySelectorAll('.card').length, banner: !!document.querySelector('.example-bar'), exampleChips: document.querySelectorAll('.chip-example').length })`)
check('board keeps 8 examples + 1 personal with example banner', boardAfter.cards === 9 && boardAfter.banner && boardAfter.exampleChips === 8, JSON.stringify(boardAfter))

// --- 3. "Start my own" clears examples but keeps the personal contract ---
const startOwn = await evaluate(`(() => {
  const btn = [...document.querySelectorAll('.example-bar button')].find(b => b.textContent.includes('Start my own'))
  if (!btn) return 'missing'
  btn.click()
  return 'clicked'
})()`)
await sleep(500)
const afterStart = await evaluate(`(() => {
  const state = JSON.parse(localStorage.getItem('cancelby:v2:guest'))
  return { hash: location.hash, ids: state.contracts.map(c => c.name), banner: !!document.querySelector('.example-bar') }
})()`)
check('Start my own drops the examples and keeps mine', startOwn === 'clicked' && afterStart.ids.length === 1 && afterStart.ids[0] === 'My own gym' && afterStart.hash === '#/new' && afterStart.banner === false, JSON.stringify(afterStart))

// --- 4. Static HTML without JS carries an h1 and the worked example ---
const staticHtml = await (await fetch(BASE + '/')).text()
check(
  'index.html has readable h1 and fixed worked example without JS',
  /<h1>Plan to act by, not the renewal date\.<\/h1>/.test(staticHtml) && /Tuesday 6 April/.test(staticHtml) && /not legal advice/i.test(staticHtml),
)

console.log(JSON.stringify(results, null, 2))
const failed = results.filter((r) => !r.ok)
console.error(failed.length === 0 ? `ALL ${results.length} INTERACTION CHECKS PASSED` : `${failed.length} FAILED`)
ws.close()
process.exit(failed.length ? 1 : 0)
