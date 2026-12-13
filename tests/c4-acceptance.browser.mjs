import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { setTimeout as pause } from 'node:timers/promises'

const [cdpPort, appPort, fixtureId] = process.argv.slice(2)
assert.match(cdpPort ?? '', /^\d{1,5}$/)
assert.match(appPort ?? '', /^\d{1,5}$/)
assert.match(fixtureId ?? '', /^[\da-f-]{36}$/)
const origin = 'http://127.0.0.1:' + appPort
const ownerPassword = process.env.A12_OWNER_PASSWORD
const staffPassword = process.env.A12_STAFF_PASSWORD
const shampooSku = 'DEMO-EVERYDAY-SHAMPOO'
assert.ok(ownerPassword, 'The isolated Owner test password is required.')
assert.ok(staffPassword, 'The isolated Staff test password is required.')

async function api(path, body, headers = {}) {
  const response = await fetch(origin + '/api' + path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...headers }, ...(body ? { body: JSON.stringify(body) } : {}) })
  const value = await response.json()
  assert.equal(response.ok, true, `${path} failed (${response.status}): ${JSON.stringify(value)}`)
  return value
}

const fixtureCatalog = await api('/products')
assert.ok(fixtureCatalog.items.some(({ product }) => product.variants.some(variant =>
  variant.id === fixtureId && variant.sku === 'DEMO-C4-SHAMPOO-LARGE')), 'The browser target did not expose this run’s isolated fixture.')

async function placeDemoOrder(name) {
  const { items } = await api('/products')
  const variant = items.find(item => item.product.slug === 'everyday-shampoo')?.product.variants.find(item => item.sku === shampooSku)
  assert.ok(variant?.active && variant.stock > 0, 'The active demo shampoo and synthetic SKU were not available.')
  const zone = (await api('/delivery-zones')).find(item => item.code === 'cairo')
  assert.ok(zone, 'The isolated demo database must have its seeded Cairo delivery zone.')
  const lines = [{ id: variant.id, qty: 1 }]
  const quote = await api('/quote', { lines, zone: zone.code })
  return api('/orders', { lines, zone: zone.code, locale: 'en', fingerprint: quote.fingerprint,
    customer: { customerName: name, phone: '01012345678', city: 'Cairo', address: '10 Synthetic Test Street' } }, { 'Idempotency-Key': randomUUID() })
}

const target = await fetch(`http://127.0.0.1:${cdpPort}/json/new?about:blank`, { method: 'PUT' }).then(response => response.json())
function connect(url) {
  const socket = new WebSocket(url)
  const ready = new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject })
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
  return { socket, async send(method, params = {}, sessionId) {
    await ready
    return new Promise((resolve, reject) => {
      const id = ++requestId
      pending.set(id, { resolve, reject })
      socket.send(JSON.stringify({ id, method, params, sessionId }))
    })
  } }
}
const { socket, send } = connect(target.webSocketDebuggerUrl)
const { webSocketDebuggerUrl } = await fetch(`http://127.0.0.1:${cdpPort}/json/version`).then(response => response.json())
const browser = connect(webSocketDebuggerUrl)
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
async function navigate(path, readySelector) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await pause(300)
      await send('Page.navigate', { url: origin + path })
      await wait(`location.pathname === ${JSON.stringify(path)}`, 'Route did not load: ' + path)
      const ready = readySelector
        ? `Object.keys(document.querySelector(${JSON.stringify(readySelector)}) || {}).some(key => key.startsWith('__reactProps'))`
        : /^\/admin\/orders\/QW-[A-F0-9]{16}$/.test(path)
        ? `Object.keys(document.querySelector('.order-actions button') || {}).some(key => key.startsWith('__reactProps'))`
        : `Object.keys(document.querySelector('form') || {}).some(key => key.startsWith('__reactProps')) ||
          Object.keys(document.querySelector('.admin-sidebar nav') || {}).some(key => key.startsWith('__reactProps'))`
      await wait(ready, 'React did not hydrate the route: ' + path)
      return
    } catch (error) {
      if (attempt) throw error
      await send('Page.stopLoading')
    }
  }
}
async function login() {
  await navigate('/admin/login')
  await clickButton('العربية')
  await wait(`document.documentElement.dir === 'rtl' && document.querySelector('[name="email"]')`, 'Arabic login did not switch to RTL')
  await clickButton('English')
  await wait(`document.documentElement.dir === 'ltr'`, 'English login did not switch to LTR')
  await evaluate(`(() => {const set=(name,value)=>{const field=document.querySelector('form input[name="'+name+'"]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(field,value);
    field.dispatchEvent(new Event('input',{bubbles:true})); field.dispatchEvent(new Event('change',{bubbles:true}));};
    set('email','owner-a12@example.test'); set('password',${JSON.stringify(ownerPassword)}); document.querySelector('form').requestSubmit();})()`)
  await wait(`location.pathname === '/admin' && document.querySelector('.admin-sidebar nav')`, 'Synthetic Owner login failed')
  await wait(`Object.keys(document.querySelector('.admin-account-trigger') || {}).some(key => key.startsWith('__reactProps'))`, 'Account menu did not hydrate')
  await evaluate(`document.querySelector('.admin-account-trigger').click()`)
  await wait(`document.querySelector('.admin-account-menu').open`, 'Account menu did not open')
  await evaluate(`document.querySelector('.admin-workspace').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))`)
  await wait(`!document.querySelector('.admin-account-menu').open`, 'Outside click did not close the account menu')
}
async function setInput(selector, value) {
  await evaluate(`(() => { const element=document.querySelector(${JSON.stringify(selector)}); if(!element) throw Error('Missing '+${JSON.stringify(selector)});
    const setter=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element),'value').set; setter.call(element,${JSON.stringify(value)});
    element.dispatchEvent(new Event('input',{bubbles:true})); element.dispatchEvent(new Event('change',{bubbles:true})); })()`)
}
async function clickButton(label) {
  await evaluate(`(() => {const button=[...document.querySelectorAll('button')].find(item=>item.textContent.trim()===${JSON.stringify(label)});
    if(!button) throw Error('Missing button '+${JSON.stringify(label)}); button.click();})()`)
}
async function savedTo(path, message) {
  await wait(`location.pathname === ${JSON.stringify(path)} && [...document.querySelectorAll('.store-action-toast--success')]
    .some(toast => toast.textContent.includes(${JSON.stringify(message)}))`, 'Missing save feedback on ' + path)
}

async function editorFeedback() {
  const form = '.admin-record-form'
  const openForm = path => navigate(path, form)
  await navigate('/admin/promos')
  await openForm('/admin/promos/create/new')
  await setInput('input[name=code]', 'C4-TOAST')
  await setInput('input[name=value]', '15')
  await evaluate(`document.querySelector('${form}').requestSubmit()`)
  await savedTo('/admin/promos', 'Promotion added successfully.')
  await wait(`document.querySelector('.admin-table')?.innerText.includes('C4-TOAST')`, 'Created promotion missing from the refreshed list')

  await openForm('/admin/promos/C4-TOAST')
  await setInput('input[name=value]', '20')
  await evaluate(`document.querySelector('${form}').requestSubmit()`)
  await savedTo('/admin/promos', 'Promotion saved.')
  await wait(`[...document.querySelectorAll('.admin-table tbody tr')].find(row => row.innerText.includes('C4-TOAST'))?.innerText.includes('20')`, 'Edited promotion missing from the refreshed list')

  const product = {
    id: randomUUID(), slug: 'c4-owner-toast', category: 'shampoo', type: 'everyday-shampoo',
    title: { en: 'C4 toast product', ar: 'منتج اختبار' }, description: { en: 'Admin form test', ar: 'اختبار النموذج' },
    attributes: {}, facts: [], images: [], goals: [], featured: false, imported: false, sortOrder: 0, active: false,
    createdAt: new Date().toISOString(), variants: [{ id: randomUUID(), sku: 'C4-TOAST-PRODUCT',
      pack: { amount: 250, unit: 'mL' }, price: 100, stock: 2, images: [], sortOrder: 0, active: false }],
  }
  assert.equal(await evaluate(`fetch('/api/admin/products', { method: 'PUT', headers: { 'Content-Type': 'application/json',
    'x-requested-with': 'qawam-admin' }, body: ${JSON.stringify(JSON.stringify({ product, version: 0 }))} }).then(response => response.status)`), 200)
  await navigate('/admin/products', '.admin-table-search input')
  await setInput('.admin-table-search input', 'C4-TOAST-PRODUCT')
  const row = `[...document.querySelectorAll('.admin-product-table > table > tbody > tr')].find(row => row.innerText.includes('C4 toast product'))`
  await wait(`${row}?.querySelector('.admin-variant-toggle')`, 'Product row missing')
  for (const width of [390, 768, 1440]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 500 })
    await wait(`document.documentElement.scrollWidth <= ${width} + 2 && ${row}?.getBoundingClientRect().width <= ${width} + 2`,
      'Products list overflowed at ' + width + 'px')
  }
  await evaluate(`${row}.querySelector('.admin-variant-toggle').click()`)
  await wait(`document.querySelector('.admin-expanded-row')?.innerText.includes('C4-TOAST-PRODUCT')`, 'Variant did not expand')
  await evaluate(`document.querySelector('.admin-expanded-row .admin-inventory-edit-flag').click()`)
  await wait(`document.querySelector('dialog[open] .admin-inventory-editor-form')`, 'Quick stock editor did not open')
  const price = '.admin-inventory-editor-form input[type=number]'
  await evaluate(`document.querySelector(${JSON.stringify(price)}).focus()`)
  await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'a', code: 'KeyA', modifiers: 2, windowsVirtualKeyCode: 65 })
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'a', code: 'KeyA', modifiers: 2, windowsVirtualKeyCode: 65 })
  await send('Input.insertText', { text: '110' })
  await wait(`document.querySelector(${JSON.stringify(price)}).value === '110'`, 'Keyboard input did not update the price')
  await evaluate(`document.querySelector('dialog[open] .admin-dialog-close').click()`)
  await wait(`[...document.querySelectorAll('dialog[open]')].some(dialog => dialog.textContent.includes('Discard unsaved changes?'))`, 'Quick edit did not guard unsaved edits')
  await clickButton('Keep editing')
  await wait(`document.querySelectorAll('dialog[open]').length === 1`, 'Discard confirmation did not close')
  await evaluate(`document.querySelector('.admin-inventory-editor-form').requestSubmit()`)
  await savedTo('/admin/products', 'Price and stock saved.')
  await wait(`document.querySelector('.admin-expanded-row')?.innerText.includes('110')`, 'Updated price is missing from variants')
  await evaluate(`${row}.querySelector('.admin-row-actions-trigger').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }))`)
  const deleteItem = `[...document.querySelectorAll('[role=menuitem]')].find(item => item.textContent.trim() === 'Delete')`
  await wait(deleteItem, 'Product delete menu item did not appear')
  await evaluate(`${deleteItem}.click()`)
  const deleteDialog = `document.querySelector('.admin-confirm-dialog--delete[open]')`
  await wait(`${deleteDialog}?.querySelector('h2')?.textContent === 'Delete Product' &&
    ${deleteDialog}?.querySelector('.admin-delete-description strong')?.textContent === 'C4 toast product'`, 'Product delete dialog did not match its title and description layout')
  await evaluate(`${deleteDialog}.querySelector('.q-button--secondary').click()`)
  await wait('!' + deleteDialog, 'Product delete dialog did not close')
  await open(send, '/admin/products/' + product.slug, '.admin-product-form')
  await wait(`Object.keys(document.querySelector('.admin-product-form') || {}).some(key => key.startsWith('__reactProps'))`, 'Product form did not hydrate')
  await setInput('[data-field-path="product.country"]', 'Egypt')
  await evaluate(`document.querySelector('.admin-product-form').requestSubmit()`)
  await savedTo('/admin/products', 'Saved')

  await evaluate(`(() => { localStorage.setItem('qawam.admin.locale', 'ar'); document.cookie = 'qawam.admin.locale=ar; Path=/admin; SameSite=Lax' })()`)
  for (const path of ['/admin', '/admin/categories']) {
    await navigate(path, '.admin-table-search input')
    await wait(`(() => {
      const search = document.querySelector('.admin-table-search')
      const input = search?.querySelector('input')
      const icon = search?.querySelector('svg')
      if (!input || !icon) return false
      const style = getComputedStyle(input)
      return input.matches(':placeholder-shown') && style.direction === 'rtl' && style.textAlign === 'right' &&
        icon.getBoundingClientRect().left > input.getBoundingClientRect().left
    })()`, 'Arabic search placeholder and icon did not align right on ' + path)
  }
  await navigate('/admin/delivery')
  await openForm('/admin/delivery/luxor')
  await wait(`document.documentElement.dir === 'rtl' && document.querySelector('${form} input[name=fee]')`, 'Arabic delivery form did not load')
  await setInput('input[name=fee]', '85')
  await setInput('input[name=daysMin]', '3')
  await setInput('input[name=daysMax]', '6')
  await evaluate(`document.querySelector('${form}').requestSubmit()`)
  await savedTo('/admin/delivery', 'تم حفظ إعدادات التوصيل.')
  await evaluate(`(() => { localStorage.setItem('qawam.admin.locale', 'en'); document.cookie = 'qawam.admin.locale=en; Path=/admin; SameSite=Lax' })()`)
  await navigate('/admin/orders')
  return { createAndEditToast: 'passed', productQuickEdit: 'passed', deliveryRtlToast: 'passed', deleteDialog: 'passed', rtlSearchPlaceholder: 'passed' }
}

async function statusSwitches() {
  const brand = { slug: 'c4-status-brand', name: { en: 'C4 Status Brand', ar: 'علامة اختبار' }, active: true }
  assert.equal(await evaluate(`fetch('/api/admin/brands', { method: 'POST', headers: { 'Content-Type': 'application/json',
    'x-requested-with': 'qawam-admin' }, body: JSON.stringify(${JSON.stringify(brand)}) }).then(response => response.status)`), 201)
  for (const area of ['departments', 'categories', 'brands', 'delivery', 'promos']) {
    await navigate('/admin/' + area, '[role=switch]')
    const label = await evaluate(`document.querySelector('[role=switch][aria-checked=true]')?.getAttribute('aria-label')`)
    assert.ok(label, 'Missing active status switch in ' + area)
    const selector = `[...document.querySelectorAll('[role=switch]')].find(control => control.getAttribute('aria-label') === ${JSON.stringify(label)})`
    for (const status of ['false', 'true']) {
      await wait(`${selector} && !${selector}.disabled`, 'Status control unavailable in ' + area)
      await evaluate(`${selector}.click()`)
      await wait(`${selector}?.getAttribute('aria-checked') === '${status}'`, 'Status did not update in ' + area)
      await wait(`document.querySelector('.store-action-toast--success')?.textContent.includes('Status updated.')`, 'Status toast missing in ' + area)
    }
  }
  return { settingsSwitches: 'passed for all five modules' }
}
async function transition(label, status) {
  await clickButton(label)
  await wait(`location.pathname.startsWith('/admin/orders/') && document.querySelector('.admin-page-heading .admin-chip')?.textContent.trim() === ${JSON.stringify(status)}`, 'Order did not transition to ' + status)
}

async function isolatedPage(width) {
  const { browserContextId } = await browser.send('Target.createBrowserContext')
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank', browserContextId })
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true })
  const call = (method, params) => browser.send(method, params, sessionId)
  await call('Page.enable')
  await call('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 500 })
  return { call, close: () => browser.send('Target.disposeBrowserContext', { browserContextId }) }
}

async function runIn(call, expression) {
  const { result, exceptionDetails } = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  if (exceptionDetails) throw Error(exceptionDetails.exception?.description ?? exceptionDetails.text)
  return result.value
}

async function until(call, expression, reason, timeout = 24000) {
  const end = Date.now() + timeout
  while (Date.now() < end) {
    if (await runIn(call, `Boolean(${expression})`).catch(() => false)) return
    await pause(150)
  }
  const details = await runIn(call, `({ url: location.href, notices: window.acceptanceNotices, chimes: window.acceptanceChimes,
    body: document.body?.innerText?.slice(-450) })`)
  throw Error(reason + ': ' + JSON.stringify(details))
}

async function open(call, path, element) {
  await call('Page.navigate', { url: origin + path })
  await until(call, `location.pathname === ${JSON.stringify(path.split('?')[0])} && document.querySelector(${JSON.stringify(element)})`, 'Missing ' + element)
}

async function fill(call, name, value) {
  await runIn(call, `(() => {
    const field = document.querySelector(${JSON.stringify(`[name="${name}"]`)})
    const prototype = Object.getPrototypeOf(field)
    Object.getOwnPropertyDescriptor(prototype, 'value').set.call(field, ${JSON.stringify(value)})
    field.dispatchEvent(new Event('input', { bubbles: true }))
    field.dispatchEvent(new Event('change', { bubbles: true }))
  })()`)
}

async function checkout(locale, sku) {
  const prefix = locale === 'ar' ? '/ar' : ''
  const page = await isolatedPage(locale === 'ar' ? 390 : 1440)
  const { call } = page
  try {
    const product = prefix + '/products/everyday-shampoo?v=' + sku
    await open(call, product, '.product-purchase .purchase-add')
    await until(call, `Object.keys(document.querySelector('.product-purchase .purchase-add')).some(key => key.startsWith('__reactProps'))`, 'Product purchase did not hydrate')
    await runIn(call, `document.querySelector('.product-purchase .purchase-add').click()`)
    await until(call, `document.querySelector('.purchase-feedback button, .purchase-feedback a')`, 'Selected SKU did not enter the bag')
    await open(call, prefix + '/bag', '.bag-line')
    await until(call, `document.querySelector('.bag-line a[href*="${sku}"]') && document.querySelector('.bag-quantity output')?.textContent === '1'`, 'Bag did not persist the selected SKU')
    await until(call, `Object.keys(document.querySelector('.bag-quantity button:last-child')).some(key => key.startsWith('__reactProps'))`, 'Bag controls did not hydrate')
    await runIn(call, `document.querySelector('.bag-quantity button:last-child').click()`)
    await until(call, `document.querySelector('.bag-quantity output')?.textContent === '2'`, 'Bag quantity did not update')
    await open(call, prefix + '/checkout', '.checkout-layout')
    assert.equal(await runIn(call, 'document.documentElement.dir'), locale === 'ar' ? 'rtl' : 'ltr')
    assert.equal(await runIn(call, 'document.documentElement.scrollWidth <= innerWidth + 1'), true)
    const phone = locale === 'ar' ? '٠١٠١٢٣٤٥٦٧٨' : '01012345678'
    const customer = { customerName: 'C4 Browser Buyer ' + locale, phone, city: 'Cairo', address: '123 Synthetic Street' }
    for (const [name, value] of Object.entries(customer)) await fill(call, name, value)
    await fill(call, 'zone', 'cairo')
    await runIn(call, `document.querySelector('.checkout-promo').open = true`)
    await fill(call, 'promo', 'C4BROWSER')
    await until(call, `document.querySelector('.checkout-summary button[type=submit]:enabled')`, 'Checkout did not show a current reviewed quote')
    await runIn(call, `document.querySelector('.checkout-layout').requestSubmit()`)
    await until(call, `location.pathname === '${prefix}/checkout/success' && document.querySelector('.tracking-heading')`, 'COD success page did not load')
    const number = await runIn(call, 'new URL(location.href).searchParams.get("n")')
    assert.match(number, /^QW-[A-F0-9]{16}$/)
    await runIn(call, `sessionStorage.clear()`)
    await open(call, prefix + '/track/' + number, '.tracking-lookup')
    await fill(call, 'phone', phone)
    await runIn(call, `document.querySelector('.tracking-lookup').requestSubmit()`)
    await until(call, `document.querySelector('.order-timeline li') && document.querySelector('.tracking-heading').innerText.includes('${number}')`, 'Guest phone-plus-number recovery did not load the timeline')
    const copy = await runIn(call, `document.querySelector('.commerce-page').innerText`)
    assert.ok(!copy.includes(customer.customerName) && !copy.includes(customer.address))
    const { token } = await api('/orders/track', { number, phone })
    const snapshot = await api('/orders/tracking', { number, token })
    assert.equal(snapshot.discount, 50)
    assert.equal(snapshot.deliveryFee, locale === 'ar' ? 0 : 65)
    assert.equal(snapshot.lines[0].qty, 2)
    return number
  } finally { await page.close() }
}

const observeAlerts = `(() => {
  let away = false
  Object.defineProperty(document, 'hidden', { get: () => away })
  document.addEventListener('visibilitychange', event => { if (event.isTrusted) event.stopImmediatePropagation() }, true)
  window.acceptanceAway = value => { away = value; document.dispatchEvent(new Event('visibilitychange')) }
  window.acceptanceChimes = 0
  window.acceptanceNotices = 0
  let showingNotice = false
  new MutationObserver(() => {
    const showing = Boolean(document.querySelector('.admin-order-notification-toast')?.textContent)
    if (showing && !showingNotice) window.acceptanceNotices++
    showingNotice = showing
  }).observe(document, { childList: true, subtree: true, characterData: true })
  const create = AudioContext.prototype.createOscillator
  AudioContext.prototype.createOscillator = function () { window.acceptanceChimes++; return create.call(this) }
})()`

const unreadText = `document.querySelector('.admin-order-notification-counts span strong')?.textContent`
const noticeText = `document.querySelector('.admin-order-notification-toast')?.textContent`
const sound = `document.querySelector('.admin-order-notification-controls input')`
const mark = `[...document.querySelectorAll('.admin-order-notification-controls button')].find(button => /Mark all as read|وضع علامة مقروء على الكل/.test(button.textContent))`

async function notifications() {
  const staff = await isolatedPage(390)
  const staffCall = staff.call
  try {
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })
    await send('Page.addScriptToEvaluateOnNewDocument', { source: observeAlerts })
    await staffCall('Page.addScriptToEvaluateOnNewDocument', { source: observeAlerts + `;
      localStorage.setItem('qawam.admin.locale', 'ar');
      document.cookie = 'qawam.admin.locale=ar; Path=/admin; SameSite=Lax';` })
    await open(send, '/admin/orders', '.admin-order-notifications')
    await until(send, `${unreadText} === '2' && window.acceptanceNotices === 0`, 'Owner did not see silent historical unread orders')
    const rect = await evaluate(`(() => { const { x, y, width, height } = document.querySelector('h1').getBoundingClientRect(); return { x: x + width/2, y: y + height/2 }; })()`)
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, ...rect })
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, ...rect })
    await evaluate(`${mark}.click()`)
    await until(send, `${unreadText} === '0'`, 'Owner could not mark orders read')

    await open(staffCall, '/admin/login', 'form input[name=email]')
    await until(staffCall, `Object.keys(document.querySelector('form')).some(key => key.startsWith('__reactProps'))`, 'Staff sign-in did not hydrate')
    await fill(staffCall, 'email', 'staff-a12@example.test')
    await fill(staffCall, 'password', staffPassword)
    await runIn(staffCall, `document.querySelector('form').requestSubmit()`)
    await until(staffCall, `location.pathname === '/admin' && document.documentElement.dir === 'rtl' && ${unreadText} === '٢'`, 'Staff did not see independent unread state in RTL')
    assert.equal(await runIn(staffCall, 'document.documentElement.scrollWidth <= innerWidth + 1'), true)
    assert.equal(await runIn(staffCall, `fetch('/api/admin/delivery').then(response => response.status)`), 403)
    assert.equal(await runIn(staffCall, noticeText), '')
    assert.equal(await runIn(staffCall, 'window.acceptanceChimes'), 0)
    await runIn(staffCall, `${mark}.click()`)
    await until(staffCall, `${unreadText} === '٠' && ${sound}.checked`, 'Staff could not mark orders read')

    console.log('Owner and Staff alert panels ready. Running desktop English checkout.')
    const englishOrder = await checkout('en', shampooSku)
    await until(send, `${unreadText} === '1' && window.acceptanceNotices === 1 && window.acceptanceChimes === 1`, 'Owner did not receive exactly one live sound and notification')
    await until(staffCall, `${unreadText} === '١' && window.acceptanceNotices === 1`, 'Staff did not receive a live visual notification without an audio-enabling gesture')
    await until(send, `document.querySelector('.admin-order-results').innerText.includes('${englishOrder}')`, 'Open Orders queue did not refresh')
    await pause(11000)
    assert.equal(await evaluate('window.acceptanceChimes'), 1)
    assert.equal(await evaluate('window.acceptanceNotices'), 1)
    assert.equal(await evaluate(noticeText), '')
    assert.equal(await runIn(staffCall, 'window.acceptanceChimes'), 0)
    assert.equal(await runIn(staffCall, 'window.acceptanceNotices'), 1)
    await runIn(staffCall, `${sound}.click()`)
    await until(staffCall, `!${sound}.checked`, 'Staff could not disable sound')

    await evaluate('window.acceptanceAway(true)')
    console.log('First live alert verified. Running mobile Arabic checkout.')
    const arabicOrder = await checkout('ar', 'DEMO-C4-SHAMPOO-LARGE')
    await until(staffCall, `${unreadText} === '٢' && window.acceptanceNotices === 2`, 'Active Staff did not see the second order')
    assert.equal(await runIn(staffCall, 'window.acceptanceChimes'), 0)
    await evaluate('window.acceptanceAway(false)')
    await until(send, `${unreadText} === '2' && window.acceptanceNotices === 1 && window.acceptanceChimes === 1`, 'Returning Owner did not get silent unread catch-up')
    await open(staffCall, '/admin/orders/' + arabicOrder, '.order-actions')
    await until(staffCall, `document.querySelector('.order-actions button') && Object.keys(document.querySelector('.order-actions button')).some(key => key.startsWith('__reactProps'))`, 'Staff order actions did not hydrate')
    await runIn(staffCall, `document.querySelector('.admin-order-transition-actions button').click()`)
    await until(staffCall, `document.querySelector('.admin-order-heading .admin-chip')?.textContent.includes('مؤكد')`, 'Staff could not confirm an order')

    await open(send, '/admin', '.admin-order-notifications')
    await until(send, `${unreadText} === '2' && window.acceptanceNotices === 0 && window.acceptanceChimes === 0`, 'Reload replayed a historical notification')
    await open(staffCall, '/admin', '.admin-order-notifications')
    await until(staffCall, `${unreadText} === '٢' && !${sound}.checked && !${noticeText}`, 'Staff mute or unread state was lost after reload')
    const preview = await evaluate(`(() => { const button = [...document.querySelectorAll('button')].find(button => button.textContent.trim() === 'Test sound');
      const { x, y, width, height } = button.getBoundingClientRect(); return { x: x + width / 2, y: y + height / 2 }; })()`)
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, ...preview })
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, ...preview })
    await until(send, 'window.acceptanceChimes === 1', 'Test sound did not create an audible notification')
    return { ownerDesktopLtr: 'passed', staffMobileRtl: 'passed', liveSound: 'once', missedOrders: 'silent unread catch-up', guestCheckout: ['en', 'ar'] }
  } finally { await staff.close() }
}

const outcomes = []
try {
  await send('Page.enable'); await send('Runtime.enable')
  await send('Page.bringToFront')
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })
  const delivered = await placeDemoOrder('C4 Synthetic Delivered')
  const returned = await placeDemoOrder('C4 Synthetic Return')
  assert.match(delivered.number, /^QW-[A-F0-9]{16}$/)
  await login()
  outcomes.push(await editorFeedback())
  console.log('Verified promotion and delivery editors, product expansion and quick edits.')
  outcomes.push(await statusSwitches())
  console.log('Verified status switches and save feedback across all five settings lists.')
  const alertResults = await notifications()
  outcomes.push(alertResults)
  console.log('Live alerts, unread catch-up and both storefront checkouts passed. Checking delivery, return and invoice.')
  await navigate('/admin/orders')
  const orderRow = `[...document.querySelectorAll('.admin-orders-table tbody tr')].find(row => row.innerText.includes(${JSON.stringify(delivered.number)}))`
  await wait(`${orderRow}?.querySelector('.admin-status-trigger')`, 'Order status control missing')
  await evaluate(`${orderRow}.querySelector('.admin-status-trigger').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }))`)
  await wait(`[...document.querySelectorAll('[role=menuitem]')].some(item => item.textContent.trim() === 'Confirmed')`, 'Status badge menu did not open')
  await evaluate(`[...document.querySelectorAll('[role=menuitem]')].find(item => item.textContent.trim() === 'Confirmed').click()`)
  await wait(`${orderRow}?.querySelector('.admin-order-status')?.textContent.trim() === 'Confirmed'`, 'List status did not update')
  await evaluate(`${orderRow}.querySelector('th a').click()`)
  await wait(`document.querySelector('.admin-order-sheet[open] .admin-order-invoice')`, 'Order details sheet did not open')
  await evaluate(`document.querySelector('.admin-order-sheet > .stack > .admin-dialog-heading button').click()`)
  await wait(`!document.querySelector('.admin-order-sheet[open]')`, 'Order details sheet did not close')
  await navigate('/admin/orders/' + delivered.number)
  assert.ok(await evaluate(`Boolean(document.querySelector('.admin-order-invoice'))`), 'Printable invoice content is missing')
  assert.equal(await evaluate(`Boolean(document.querySelector('.order-handoff-checks')?.innerText.includes('Review contact details'))`), true,
    'Courier/support/returns handoff checklist is missing')
  await clickButton('Mark shipped')
  await wait(`document.querySelector('.order-actions [role="alert"]')?.textContent.includes('Add the courier')`, 'Courier handoff validation did not appear')
  await setInput('input[name="courier"]', 'C4 Test Courier')
  await setInput('input[name="courierReference"]', 'C4-REF-001')
  await clickButton('Save fulfillment')
  await savedTo('/admin/orders', 'Order updated')
  await navigate('/admin/orders/' + delivered.number)
  assert.equal(await evaluate(`document.querySelector('input[name="courier"]')?.value`), 'C4 Test Courier', 'Saved courier name did not persist after reload')
  assert.equal(await evaluate(`document.querySelector('input[name="courierReference"]')?.value`), 'C4-REF-001', 'Saved courier reference did not persist after reload')
  await transition('Mark shipped', 'Shipped')
  await transition('Mark out for delivery', 'Out for delivery')
  await transition('Mark delivered', 'Delivered')
  const deliveredView = await api('/orders/tracking', { number: delivered.number, token: delivered.lookupToken })
  assert.deepEqual(deliveredView.events.map(event => event.status), ['pending', 'confirmed', 'shipped', 'out_for_delivery', 'delivered'])
  assert.equal(deliveredView.courierReference, 'C4-REF-001')
  outcomes.push({ deliveredLifecycle: 'passed', courierHandoffGate: 'passed' })

  const beforeReturnProducts = await api('/products')
  const beforeReturnStock = beforeReturnProducts.items.find(item => item.product.slug === 'everyday-shampoo').product.variants.find(item => item.sku === shampooSku).stock
  await navigate('/admin/orders/' + returned.number)
  await transition('Confirm order', 'Confirmed')
  await setInput('input[name="courier"]', 'C4 Test Courier')
  await setInput('input[name="courierReference"]', 'C4-REF-002')
  await clickButton('Save fulfillment')
  await savedTo('/admin/orders', 'Order updated')
  await navigate('/admin/orders/' + returned.number)
  assert.equal(await evaluate(`document.querySelector('input[name="courier"]')?.value`), 'C4 Test Courier', 'Return-test courier name did not persist')
  assert.equal(await evaluate(`document.querySelector('input[name="courierReference"]')?.value`), 'C4-REF-002', 'Return-test courier reference did not persist')
  await transition('Mark shipped', 'Shipped')
  await clickButton('Cancel order')
  await wait(`document.querySelector('dialog[open]')`, 'Cancellation handoff dialog did not open')
  assert.equal(await evaluate(`document.querySelector('dialog input[name="returned"]')?.required`), true, 'Physical return was not required')
  await setInput('dialog textarea[name="reason"]', 'Synthetic return accepted')
  await evaluate(`document.querySelector('dialog form').requestSubmit()`)
  await pause(250)
  assert.equal(await evaluate(`Boolean(document.querySelector('dialog[open]'))`), true, 'Cancellation should remain blocked until the physical return is checked')
  await evaluate(`document.querySelector('dialog input[name="returned"]').click();
    document.querySelector('dialog form').requestSubmit()`)
  await wait(`document.querySelector('dialog[open]') === null && document.querySelector('.admin-page-heading .admin-chip')?.textContent.trim() === 'Cancelled'`,
    'Returned-order cancellation did not complete')
  const afterReturnProducts = await api('/products')
  const afterReturnStock = afterReturnProducts.items.find(item => item.product.slug === 'everyday-shampoo').product.variants.find(item => item.sku === shampooSku).stock
  assert.equal(afterReturnStock, beforeReturnStock + 1, 'Cancellation did not restore the test SKU stock')
  const cancelledView = await api('/orders/tracking', { number: returned.number, token: returned.lookupToken })
  assert.deepEqual(cancelledView.events.map(event => event.status), ['pending', 'confirmed', 'shipped', 'cancelled'])
  assert.ok(!JSON.stringify(cancelledView).includes('Synthetic return accepted'))
  outcomes.push({ returnedOrderCancellation: 'passed', physicalReturnConfirmationRequired: true })

  await navigate('/admin/orders')
  const countText = await evaluate(`document.querySelector('.commerce-status-counts')?.innerText ?? ''`)
  assert.match(countText, /Delivered[\s\S]*1/, 'Delivered status count was not shown')
  assert.match(countText, /Cancelled[\s\S]*1/, 'Cancelled status count was not shown')
  outcomes.push({ statusCounts: 'delivered and cancelled synthetic orders counted' })
  await open(send, '/admin/orders/' + delivered.number, '.admin-order-invoice')
  await send('Emulation.setEmulatedMedia', { media: 'print' })
  const invoice = await send('Page.printToPDF', { printBackground: true })
  const pdf = Buffer.from(invoice.data, 'base64')
  assert.equal(pdf.subarray(0, 4).toString(), '%PDF', 'Invoice output was not a PDF')
  assert.ok(pdf.length > 1000, 'Invoice PDF output was unexpectedly small')
  outcomes.push({ invoicePdfBytes: pdf.length })
  console.log(JSON.stringify({ result: 'passed', outcomes, note: 'Orders used only an isolated loopback test database; no real customer or Production data.' }, null, 2))
} finally { socket.close(); browser.socket.close() }
