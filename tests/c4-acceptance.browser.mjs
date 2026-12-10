import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { setTimeout as pause } from 'node:timers/promises'

const origin = 'http://127.0.0.1:3188'
const cdpPort = process.argv[2] ?? '9342'
const ownerPassword = process.env.A12_OWNER_PASSWORD
assert.ok(ownerPassword, 'The isolated Owner test password is required.')

async function api(path, body, headers = {}) {
  const response = await fetch(origin + '/api' + path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...headers }, ...(body ? { body: JSON.stringify(body) } : {}) })
  const value = await response.json()
  assert.equal(response.ok, true, `${path} failed (${response.status}): ${JSON.stringify(value)}`)
  return value
}
async function placeDemoOrder(name) {
  const { items } = await api('/products')
  const listing = items.find(item => item.product.slug === 'everyday-shampoo' && item.product.variants.some(variant => variant.active && variant.stock > 0 && !variant.sku.startsWith('DEMO-NEON-')))
  const product = listing?.product
  assert.ok(product, 'The active demo shampoo and synthetic SKU were not available.')
  const variant = product.variants.find(item => item.active && item.stock > 0 && !item.sku.startsWith('DEMO-NEON-'))
  const zone = (await api('/delivery-zones')).find(item => item.code === 'cairo')
  assert.ok(zone, 'The isolated demo database must have its seeded Cairo delivery zone.')
  const lines = [{ id: variant.id, qty: 1 }]
  const quote = await api('/quote', { lines, zone: zone.code })
  return api('/orders', { lines, zone: zone.code, locale: 'en', fingerprint: quote.fingerprint,
    customer: { customerName: name, phone: '01012345678', city: 'Cairo', address: '10 Synthetic Test Street' } }, { 'Idempotency-Key': randomUUID() })
}

const target = await fetch(`http://127.0.0.1:${cdpPort}/json/new?about:blank`, { method: 'PUT' }).then(response => response.json())
const socket = new WebSocket(target.webSocketDebuggerUrl)
const pending = new Map()
let requestId = 0
socket.onmessage = event => {
  const message = JSON.parse(event.data)
  const handlers = pending.get(message.id)
  if (!handlers) return
  pending.delete(message.id)
  if (message.error) handlers.reject(Error(message.error.message))
  else handlers.resolve(message.result)
}
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++requestId
  pending.set(id, { resolve, reject })
  socket.send(JSON.stringify({ id, method, params }))
})
async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description ?? 'Browser evaluation failed')
  return result.result.value
}
async function wait(expression, description, timeout = 20000) {
  const end = Date.now() + timeout
  while (Date.now() < end) {
    if (await evaluate(`Boolean(${expression})`).catch(() => false)) return
    await pause(150)
  }
  throw Error(description + ': ' + await evaluate(`JSON.stringify({ path:location.pathname, status:document.querySelector('.admin-page-heading .admin-chip')?.textContent,
    buttons:[...document.querySelectorAll('button')].map(button=>button.textContent.trim()).filter(Boolean), body:document.body?.innerText?.slice(-400) })`).catch(() => ''))
}
async function navigate(path) {
  await send('Page.navigate', { url: origin + path })
  await wait(`location.pathname === ${JSON.stringify(path)}`, 'Route did not load: ' + path)
  await wait(`Object.keys(document.querySelector('form') || {}).some(key => key.startsWith('__reactProps')) ||
    Object.keys(document.querySelector('.admin-sidebar nav') || {}).some(key => key.startsWith('__reactProps'))`, 'React did not hydrate the route: ' + path)
  if (/^\/admin\/orders\/QW-[A-F0-9]{16}$/.test(path)) {
    await wait(`(() => {const button=document.querySelector('.order-actions button'); return button && Object.keys(button).some(key=>key.startsWith('__reactProps'));})()`,
      'Order actions did not hydrate: ' + path)
  }
}
async function login() {
  await navigate('/admin/login')
  await evaluate(`(() => {const set=(name,value)=>{const field=document.querySelector('form input[name="'+name+'"]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(field,value);
    field.dispatchEvent(new Event('input',{bubbles:true})); field.dispatchEvent(new Event('change',{bubbles:true}));};
    set('email','owner-a12@example.test'); set('password',${JSON.stringify(ownerPassword)}); document.querySelector('form').requestSubmit();})()`)
  await wait(`location.pathname === '/admin' && document.querySelector('.admin-sidebar nav')`, 'Synthetic Owner login failed')
}
async function setInput(selector, value) {
  await evaluate(`(() => { const element=document.querySelector(${JSON.stringify(selector)}); if(!element) throw Error('Missing '+${JSON.stringify(selector)});
    const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; setter.call(element,${JSON.stringify(value)});
    element.dispatchEvent(new Event('input',{bubbles:true})); element.dispatchEvent(new Event('change',{bubbles:true})); })()`)
}
async function clickButton(label) {
  await evaluate(`(() => {const button=[...document.querySelectorAll('button')].find(item=>item.textContent.trim()===${JSON.stringify(label)});
    if(!button) throw Error('Missing button '+${JSON.stringify(label)}); button.click();})()`)
}
async function transition(label, status) {
  await clickButton(label)
  await wait(`location.pathname.startsWith('/admin/orders/') && document.querySelector('.admin-page-heading .admin-chip')?.textContent.trim() === ${JSON.stringify(status)}`, 'Order did not transition to ' + status)
}

const outcomes = []
try {
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject })
  await send('Page.enable'); await send('Runtime.enable')
  const delivered = await placeDemoOrder('C4 Synthetic Delivered')
  assert.match(delivered.number, /^QW-[A-F0-9]{16}$/)
  await login()
  await navigate('/admin/orders/' + delivered.number)
  assert.ok(await evaluate(`Boolean(document.querySelector('.admin-order-invoice'))`), 'Printable invoice content is missing')
  assert.equal(await evaluate(`Boolean(document.querySelector('.order-handoff-checks')?.innerText.includes('Review contact details'))`), true,
    'Courier/support/returns handoff checklist is missing')
  await send('Emulation.setEmulatedMedia', { media: 'print' })
  const invoice = await send('Page.printToPDF', { printBackground: true })
  const pdf = Buffer.from(invoice.data, 'base64')
  assert.equal(pdf.subarray(0, 4).toString(), '%PDF', 'Invoice output was not a PDF')
  assert.ok(pdf.length > 1000, 'Invoice PDF output was unexpectedly small')
  outcomes.push({ invoicePdfBytes: pdf.length, syntheticOrder: delivered.number })
  await send('Emulation.setEmulatedMedia', { media: 'screen' })

  await transition('Confirm order', 'Confirmed')
  await clickButton('Mark shipped')
  await wait(`document.querySelector('.order-actions [role="alert"]')?.textContent.includes('Add the courier')`, 'Courier handoff validation did not appear')
  await setInput('input[name="courier"]', 'C4 Test Courier')
  await setInput('input[name="courierReference"]', 'C4-REF-001')
  await clickButton('Save fulfillment')
  await wait(`document.querySelector('[role="status"]')?.textContent.includes('Order updated')`, 'Courier information did not save')
  await navigate('/admin/orders/' + delivered.number)
  assert.equal(await evaluate(`document.querySelector('input[name="courier"]')?.value`), 'C4 Test Courier', 'Saved courier name did not persist after reload')
  assert.equal(await evaluate(`document.querySelector('input[name="courierReference"]')?.value`), 'C4-REF-001', 'Saved courier reference did not persist after reload')
  await transition('Mark shipped', 'Shipped')
  await transition('Mark out for delivery', 'Out for delivery')
  await transition('Mark delivered', 'Delivered')
  outcomes.push({ deliveredLifecycle: 'passed', courierHandoffGate: 'passed' })

  const beforeReturnProducts = await api('/products')
  const beforeReturnStock = beforeReturnProducts.items.find(item => item.product.slug === 'everyday-shampoo').product.variants[0].stock
  const returned = await placeDemoOrder('C4 Synthetic Return')
  await navigate('/admin/orders/' + returned.number)
  await transition('Confirm order', 'Confirmed')
  await setInput('input[name="courier"]', 'C4 Test Courier')
  await setInput('input[name="courierReference"]', 'C4-REF-002')
  await clickButton('Save fulfillment')
  await wait(`document.querySelector('[role="status"]')?.textContent.includes('Order updated')`, 'Return-test courier information did not save')
  await navigate('/admin/orders/' + returned.number)
  assert.equal(await evaluate(`document.querySelector('input[name="courier"]')?.value`), 'C4 Test Courier', 'Return-test courier name did not persist')
  assert.equal(await evaluate(`document.querySelector('input[name="courierReference"]')?.value`), 'C4-REF-002', 'Return-test courier reference did not persist')
  await transition('Mark shipped', 'Shipped')
  await clickButton('Cancel order')
  await wait(`document.querySelector('dialog[open]')`, 'Cancellation handoff dialog did not open')
  assert.equal(await evaluate(`document.querySelector('dialog input[name="returned"]')?.required`), true, 'Physical return was not required')
  await evaluate(`document.querySelector('dialog textarea[name="reason"]').value='Synthetic return accepted'; document.querySelector('dialog form').requestSubmit()`)
  await pause(250)
  assert.equal(await evaluate(`Boolean(document.querySelector('dialog[open]'))`), true, 'Cancellation should remain blocked until the physical return is checked')
  await evaluate(`document.querySelector('dialog textarea[name="reason"]').value='Synthetic return accepted';
    document.querySelector('dialog input[name="returned"]').checked=true; document.querySelector('dialog input[name="returned"]').dispatchEvent(new Event('change',{bubbles:true}));
    document.querySelector('dialog form').requestSubmit()`)
  await wait(`document.querySelector('dialog[open]') === null && document.querySelector('.admin-page-heading .admin-chip')?.textContent.trim() === 'Cancelled'`,
    'Returned-order cancellation did not complete')
  const afterReturnProducts = await api('/products')
  const afterReturnStock = afterReturnProducts.items.find(item => item.product.slug === 'everyday-shampoo').product.variants[0].stock
  assert.equal(afterReturnStock, beforeReturnStock, 'Cancellation did not restore the test SKU stock')
  outcomes.push({ returnedOrderCancellation: 'passed', physicalReturnConfirmationRequired: true })

  await navigate('/admin/orders')
  const countText = await evaluate(`document.querySelector('.commerce-status-counts')?.innerText ?? ''`)
  assert.match(countText, /Delivered[\s\S]*1/, 'Delivered status count was not shown')
  assert.match(countText, /Cancelled[\s\S]*1/, 'Cancelled status count was not shown')
  outcomes.push({ statusCounts: 'delivered and cancelled synthetic orders counted' })
  console.log(JSON.stringify({ result: 'passed', outcomes, note: 'Orders used only an isolated loopback test database; no real customer or Production data.' }, null, 2))
} finally { socket.close() }
