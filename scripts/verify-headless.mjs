// Headless verification through the Chrome DevTools Protocol (no extra npm packages):
//   1280×900 and 390×844, light and dark, every main route.
// Reports console errors, page errors, horizontal overflow, and saves screenshots.
// Usage: node scripts/verify-headless.mjs [baseUrl] [outDir]

import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const PORT = Number(process.env.CDP_PORT ?? 9222)
const BASE = process.argv[2] ?? 'http://127.0.0.1:4173'
const OUT = resolve(process.argv[3] ?? '.verify')
mkdirSync(OUT, { recursive: true })

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()
const page = list.find((t) => t.type === 'page')
if (!page) throw new Error('No page target on CDP port ' + PORT)
const ws = new WebSocket(page.webSocketDebuggerUrl)
let seq = 0
const pending = new Map()
let events = []
ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data)
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg)
    pending.delete(msg.id)
  } else {
    events.push(msg)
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
  if (res.result?.exceptionDetails) throw new Error('evaluate failed: ' + JSON.stringify(res.result.exceptionDetails))
  return res.result?.result?.value
}
const waitLoad = async () => {
  const start = Date.now()
  while (Date.now() - start < 8000) {
    const ready = await evaluate('document.readyState')
    if (ready === 'complete') return
    await sleep(100)
  }
}

await send('Page.enable')
await send('Runtime.enable')
await send('Log.enable')

const ROUTES = [
  ['board', '#/'],
  ['detail-wayout', '#/c/example-b-gym-renewal'],
  ['detail-missed', '#/c/example-g-gym-missed'],
  ['rules', '#/rules'],
  ['settings', '#/settings'],
  ['add', '#/new'],
]

const VIEWPORTS = [
  { name: '1280', width: 1280, height: 900 },
  { name: '390', width: 390, height: 844 },
]
const THEMES = ['light', 'dark']

const errors = []
const overflow = []
const summary = []

for (const vp of VIEWPORTS) {
  for (const theme of THEMES) {
    await send('Emulation.setDeviceMetricsOverride', {
      width: vp.width,
      height: vp.height,
      deviceScaleFactor: 1,
      mobile: false,
    })
    await send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-color-scheme', value: theme }],
    })
    // clean guest board so the example banner shows in every run
    await send('Page.navigate', { url: BASE + '/' })
    await sleep(500)
    await evaluate(`(() => { try { localStorage.clear(); } catch (e) {} return true })()`)
    await send('Page.navigate', { url: BASE + '/' })
    await sleep(700)
    await waitLoad()

    for (const [name, hash] of ROUTES) {
      events = []
      await evaluate(`location.hash = ${JSON.stringify(hash)}; window.scrollTo(0, 0); true`)
      await sleep(450)
      if (name === 'board' && (vp.name !== '1280' || theme !== 'light')) {
        // fresh reload for the board shot so it reflects the scheme directly
      }
      const info = await evaluate(`(() => {
        const doc = document.documentElement
        const over = Math.max(doc.scrollWidth, document.body.scrollWidth) - window.innerWidth
        const h1 = document.querySelector('main h1')
        return {
          theme: doc.dataset.theme,
          over,
          h1: h1 ? h1.textContent.trim().slice(0, 80) : null,
          cards: document.querySelectorAll('.card').length,
          bodyWidth: document.body.scrollWidth,
          innerWidth: window.innerWidth,
        }
      })()`)
      const errs = events
        .filter(
          (e) =>
            e.method === 'Runtime.exceptionThrown' ||
            (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error') ||
            (e.method === 'Log.entryAdded' && e.params.entry.level === 'error'),
        )
        .map((e) => JSON.stringify(e.params).slice(0, 300))
      if (errs.length) errors.push({ vp: vp.name, theme, route: name, errs })
      if (info.over > 1) overflow.push({ vp: vp.name, theme, route: name, over: info.over })
      summary.push({ vp: vp.name, theme, route: name, ...info, errors: errs.length })
      if (name === 'rules' || name === 'settings' ? (vp.name === '1280' && theme === 'light') : ['board', 'detail-wayout', 'detail-missed', 'add'].includes(name) && (vp.name === '390' || name === 'board' || name === 'detail-wayout')) {
        const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true })
        writeFileSync(resolve(OUT, `${name}-${vp.name}-${theme}.png`), Buffer.from(shot.result.data, 'base64'))
      }
    }
  }
}

console.log(JSON.stringify({ summary, errors, overflow }, null, 2))
ws.close()
if (errors.length || overflow.length) process.exit(1)
