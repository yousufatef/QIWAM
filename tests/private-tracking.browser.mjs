// Run after commerce.integration.test.ts against the same disposable local database and app.
import assert from 'node:assert/strict'
import { setTimeout as pause } from 'node:timers/promises'
import pg from 'pg'

const [cdp, port] = process.argv.slice(2)
assert.match(cdp, /^\d{1,5}$/)
assert.match(port, /^\d{1,5}$/)
const origin = 'http://127.0.0.1:' + port
const connectionString = process.env.QAWAM_COMMERCE_TEST_DATABASE_URL
const db = new URL(connectionString)
assert.ok(db.hostname === '127.0.0.1' && db.pathname.startsWith('/qawam_commerce_'))
const client = new pg.Client({ connectionString })
await client.connect()
const { rows: [fixture] } = await client.query(`select "idempotencyKey" from commerce_orders where status='pending' and "customerName"='Fixture Buyer' limit 1`)
await client.end()
const response = await fetch(origin + '/api/orders/receipt', { method: 'POST', headers: { 'Idempotency-Key': fixture.idempotencyKey } })
assert.ok(response.ok)
const { number, lookupToken } = await response.json()
const target = await fetch('http://127.0.0.1:' + cdp + '/json/new?about:blank', { method: 'PUT' }).then(r => r.json())
const socket = new WebSocket(target.webSocketDebuggerUrl)
await new Promise(resolve => { socket.onopen = resolve })
let id = 0
function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const current = ++id
    socket.onmessage = event => {
      const reply = JSON.parse(event.data)
      if (reply.id !== current) return
      if (reply.error || reply.result.exceptionDetails) reject(new Error('Browser command failed: ' + method))
      else resolve(reply.result)
    }
    socket.send(JSON.stringify({ method, params, id: current }))
  })
}
async function evaluate(expression) {
  return (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.value
}
async function wait(expression, label) {
  for (let i = 0; i < 100; i++) {
    if (await evaluate(expression).catch(() => false)) return
    await pause(100)
  }
  throw new Error(label)
}
try {
  await send('Page.navigate', { url: origin + '/track' })
  await wait("document.querySelector('.tracking-lookup') !== null", 'Missing phone lookup')
  for (const prefix of ['', '/ar']) {
    await send('Emulation.setDeviceMetricsOverride', { width: prefix ? 390 : 1280, height: 850, deviceScaleFactor: 1, mobile: !!prefix })
    await evaluate(`sessionStorage.setItem('qawam:tracking:${number}', '${lookupToken}')`)
    await send('Page.navigate', { url: origin + prefix + '/checkout/success?n=' + number })
    await wait("!!document.querySelector('.private-link button')", 'Receipt did not load')
    await evaluate(`window.realFetch = fetch
      window.fetch = async () => new Response('{}', { status: 503 })
      document.querySelector('.private-link button').click()`)
    await wait("!!document.querySelector('.private-link [role=status]').textContent", 'No issuance failure')
    assert.ok(await evaluate("!!document.querySelector('.tracking-heading') && !document.querySelector('.private-link input')"))
    await evaluate("window.fetch = realFetch; document.querySelector('.private-link button').click()")
    await wait("!!document.querySelector('.private-link input')", 'Retry failed')
    await evaluate(`Object.defineProperty(navigator, 'clipboard', {value: {writeText: async value => { window.copied = value }}})
      Object.defineProperty(navigator, 'share', {configurable: true, value: undefined})
      document.querySelector('.private-actions button').click()`)
    await wait("window.copied === document.querySelector('.private-link input').value", 'Copy failed')
    await evaluate("window.copied = ''; document.querySelectorAll('.private-actions button')[1].click()")
    await wait("window.copied === document.querySelector('.private-link input').value", 'Share fallback failed')
    await evaluate(`Object.defineProperty(navigator, 'share', {value: async options => { window.shared = options.url }})
      document.querySelectorAll('.private-actions button')[1].click()`)
    await wait("window.shared === document.querySelector('.private-link input').value", 'Share failed')
    assert.ok(await evaluate(`document.querySelector('.private-link input').value.startsWith(location.origin + '${prefix}/track#')`))
    await evaluate("sessionStorage.clear(); document.querySelector('.private-actions a').click()")
    await wait("location.pathname.endsWith('/track') && !!document.querySelector('.order-timeline li')", 'Link did not open')
    assert.ok(await evaluate(`document.documentElement.dir === '${prefix ? 'rtl' : 'ltr'}' && document.querySelector('.tracking-heading').innerText.includes('${number}') && document.documentElement.scrollWidth <= innerWidth`))
    await send('Page.reload')
    await pause(300)
    await wait("!!document.querySelector('.tracking-again')", 'Reload failed')
    await evaluate(`window.realFetch = fetch
      window.fetch = async () => { throw new Error('Offline') }
      document.querySelector('.tracking-again').click()`)
    await wait("!!document.querySelector('[role=alert]')", 'Refresh failure missing')
    assert.ok(await evaluate("!!document.querySelector('.tracking-heading')"))
    await evaluate(`window.fetch = async (...args) => {
      const data = await (await realFetch(...args)).json()
      return Response.json({ ...data, status: 'confirmed', events: [...data.events, {status:'confirmed', at:data.createdAt}] })
    }; document.querySelector('.tracking-again').click()`)
    await wait("document.querySelectorAll('.order-timeline li').length === 2", 'Refresh failed')
    await evaluate(`window.fetch = async () => Response.json({error:{code:'TRACKING_LINK_EXPIRED'}}, {status:404})
      document.querySelector('.tracking-again').click()`)
    await wait(`document.body.innerText.includes('${prefix ? 'انتهت صلاحية' : 'has expired'}')`, 'Expiry state missing')
    await evaluate("location.hash='invalid'")
    await wait(`document.body.innerText.includes('${prefix ? 'غير متاح' : 'unavailable'}')`, 'Invalid state missing')
    await evaluate('location.hash=""')
    await wait("!!document.querySelector('.tracking-lookup')", 'Recovery missing')
    await evaluate(`window.fetch = realFetch
      document.querySelector('[name=number]').value = '${number}'
      document.querySelector('[name=phone]').value = '01012345678'
      document.querySelector('.tracking-lookup').requestSubmit()`)
    await wait("!!document.querySelector('.tracking-heading')", 'Phone recovery failed')
  }
  console.log('Private tracking browser checks passed in English and Arabic.')
} finally {
  socket.close()
  await fetch('http://127.0.0.1:' + cdp + '/json/close/' + target.id)
}
