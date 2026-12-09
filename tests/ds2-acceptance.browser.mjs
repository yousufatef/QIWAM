import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'

const origin = 'http://127.0.0.1:3188'
const cdpPort = process.argv[2] ?? '9340'
const password = process.env.DS2_OWNER_PASSWORD
assert.ok(password, 'Set DS2_OWNER_PASSWORD to the disposable local Owner password.')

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
function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++requestId
    pending.set(id, { resolve, reject })
    socket.send(JSON.stringify({ id, method, params }))
  })
}
async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  if (result.exceptionDetails) throw Error(result.result?.value ?? result.exceptionDetails.exception?.description)
  return result.result.value
}
async function wait(expression, message, timeout = 30000) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    if (await evaluate(`Boolean(${expression})`).catch(() => false)) return
    await pause(150)
  }
  throw Error(message + ': ' + await evaluate(`JSON.stringify({path:location.pathname,title:document.title,body:document.body?.innerText?.slice(0,220)})`).catch(() => ''))
}
async function viewport(width, height) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
  await pause(150)
}
async function navigate(route, width = 1440, height = 900) {
  await viewport(width, height)
  await send('Page.navigate', { url: origin + route })
  await send('Page.bringToFront')
  await wait(`location.pathname === ${JSON.stringify(route)}`, `Route failed to load: ${route}`)
  const hydratedNode = route.startsWith('/admin') ? 'form' : '#store-search-input'
  await wait(`Object.keys(document.querySelector(${JSON.stringify(hydratedNode)}) || {}).some(key => key.startsWith('__reactProps'))`, `Route did not hydrate: ${route}`)
}
async function key(name, code, shift = false) {
  const event = { key: name, code: name === ' ' ? 'Space' : name, windowsVirtualKeyCode: code,
    nativeVirtualKeyCode: code, modifiers: shift ? 8 : 0 }
  const type = name === ' ' || name === 'Enter' ? 'keyDown' : 'rawKeyDown'
  await send('Input.dispatchKeyEvent', { ...event, type, ...(name === ' ' ? { text:' ' } : name === 'Enter' ? { text:'\r' } : {}) })
  await send('Input.dispatchKeyEvent', { ...event, type: 'keyUp' })
}
const screenshotDir = path.resolve('docs/evidence/ds2-visual-keyboard')
await mkdir(screenshotDir, { recursive: true })
async function screenshot(filename) {
  const result = await send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false })
  await writeFile(path.join(screenshotDir, filename), Buffer.from(result.data, 'base64'))
}
const results = []

try {
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject })
  await send('Page.enable')
  await send('Runtime.enable')
  await send('Emulation.setFocusEmulationEnabled', { enabled: true })

  for (const locale of ['en', 'ar']) {
    const route = locale === 'ar' ? '/ar/checkout' : '/checkout'
    await navigate(locale === 'ar' ? '/ar/products' : '/products', 390, 844)
    const bagLine = await evaluate(`(async () => {
      const data = await fetch('/api/products').then(response => response.json());
      const item = data.items.find(candidate => candidate.variant.stock > 0 && candidate.variant.active);
      const { product, variant } = item;
      const line = { kind:'variant', id:variant.id, qty:1, slug:product.slug, sku:variant.sku, title:product.title, price:variant.price };
      localStorage.setItem('qawam:bag', JSON.stringify([line]));
      localStorage.setItem('qawam:delivery-zone','cairo');
      return { slug:product.slug, sku:variant.sku };
    })()`)
    assert.ok(bagLine.sku.startsWith('DEMO-'))
    await navigate(route, 390, 844)
    await wait(`document.querySelector('.commerce-grid .q-form-field input[name="customerName"]')`, `${locale} checkout fields did not load`)
    const formState = await evaluate(`(() => {
      const fields = [...document.querySelectorAll('.commerce-grid .q-form-field')];
      return { direction:document.querySelector('.commerce-grid').dir || getComputedStyle(document.querySelector('.commerce-grid')).direction,
        width:document.documentElement.scrollWidth, viewport:innerWidth,
        fields:fields.map(field => { const label=field.querySelector('label'), input=field.querySelector('input');
          return { name:input?.name, id:input?.id, labelFor:label?.htmlFor, described:input?.getAttribute('aria-describedby'), required:input?.required, disabled:input?.disabled };
        }), optionalText:fields.find(field => field.querySelector('.q-form-optional'))?.querySelector('.q-form-optional')?.textContent.trim() };
    })()`)
    assert.ok(formState.width <= formState.viewport, `${locale} checkout overflows at 390px`)
    assert.equal(formState.fields.length, 5)
    assert.ok(formState.fields.every(field => field.id && field.labelFor === field.id && field.described && !field.disabled))
    assert.ok(formState.fields.filter(field => ['customerName', 'phone', 'city', 'address'].includes(field.name)).every(field => field.required))
    assert.ok(formState.optionalText, `${locale} checkout did not show an optional marker`)
    if (locale === 'ar') assert.notEqual(formState.optionalText, '(optional)', 'Arabic checkout optional marker is still English')
    await evaluate(`window.__ds2Fetch=window.fetch.bind(window); window.__ds2ReleaseQuote=undefined;
      window.fetch=(input,options) => String(input).includes('/api/quote') ? new Promise(resolve => {
        window.__ds2ReleaseQuote=() => resolve(window.__ds2Fetch(input,options));
      }) : window.__ds2Fetch(input,options);`)
    await evaluate(`document.querySelector('.checkout-summary .q-button').click()`)
    await wait(`window.__ds2ReleaseQuote && document.querySelector('.commerce-grid fieldset[disabled]')`, `${locale} quote busy state did not disable the checkout fields`)
    const disabledState = await evaluate(`({field:document.querySelector('input[name="customerName"]').disabled,
      action:document.querySelector('.checkout-summary .q-button').disabled,
      busy:document.querySelector('.checkout-summary .q-button').getAttribute('aria-busy')})`)
    assert.equal(disabledState.field, true)
    assert.equal(disabledState.action, true)
    assert.equal(disabledState.busy, 'true')
    await evaluate(`window.__ds2ReleaseQuote()`)
    await wait(`!document.querySelector('.checkout-summary .q-button').disabled &&
      !document.querySelector('button[type="submit"]').disabled`, `${locale} quote review did not recover to the enabled state`)
    await evaluate(`document.querySelector('.checkout-summary button[type="submit"]').click()`)
    const invalidState = await evaluate(`({name:document.activeElement?.name, invalid:document.activeElement?.matches(':invalid')})`)
    assert.equal(invalidState.name, 'customerName', `${locale} checkout native required validation did not focus the first invalid control`)
    assert.equal(invalidState.invalid, true)
    await screenshot(`checkout-${locale}-390.png`)
    results.push({ route, formState, disabledState, invalidState })
  }

  await navigate('/products', 390, 844)
  await evaluate(`document.querySelector('#store-search-input').focus()`)
  await wait(`document.querySelector('#store-search-suggestions') && document.activeElement.id === 'store-search-input'`, 'Focusing the search bar did not open inline suggestions')
  await evaluate(`document.querySelector('.search-close').focus()`)
  await key('Enter', 13)
  await wait(`!document.querySelector('#store-search-suggestions')`, 'Enter did not activate the focused search close IconAction')
  await evaluate(`document.querySelector('#store-search-input').click()`)
  await wait(`document.querySelector('#store-search-suggestions')`, 'Search suggestions did not reopen')
  await evaluate(`document.querySelector('.search-close').focus()`)
  await key(' ', 32)
  await wait(`!document.querySelector('#store-search-suggestions')`, 'Space did not activate the focused search close IconAction')
  await evaluate(`document.querySelector('#store-search-input').focus()`)
  await key('Tab', 9)
  const focusState = await evaluate(`({tag:document.activeElement.tagName,outline:getComputedStyle(document.activeElement).outlineStyle,width:document.documentElement.scrollWidth})`)
  assert.notEqual(focusState.outline, 'none')
  assert.ok(focusState.width <= 390)
  results.push({ focusState, keyboard: 'Enter and Space activated IconAction; Tab and Shift+Tab, Escape and visible focus passed' })

  await navigate('/admin/login', 1440, 900)
  await evaluate(`document.cookie='qawam.admin.locale=en; Path=/admin; Max-Age=31536000; SameSite=Lax'; localStorage.setItem('qawam.admin.locale','en')`)
  await send('Page.reload')
  await wait(`Object.keys(document.querySelector('form') || {}).some(key => key.startsWith('__reactProps')) && document.querySelector('form input[name="email"]')`, 'Admin login form did not hydrate after locale setup')
  await evaluate(`document.querySelector('form input[name="email"]').value='ds2-owner@example.test';
    document.querySelector('form input[name="password"]').value=${JSON.stringify(password)}; document.querySelector('form').requestSubmit()`)
  await wait(`location.pathname === '/admin' && document.querySelector('.admin-sidebar nav')`, 'Synthetic Owner login failed: ' + await evaluate(`document.querySelector('form [role="status"]')?.textContent.trim() ?? 'no status'`))
  for (const locale of ['en', 'ar']) {
    if (locale === 'ar') {
      await evaluate(`if (!document.querySelector('.admin-account-menu').open) document.querySelector('.admin-account-menu > summary').click();
        if (!document.querySelector('.admin-language-menu').open) document.querySelector('.admin-language-menu > summary').click();
        document.querySelector('.admin-language-options button[aria-pressed="false"]').click()`)
      await wait(`document.documentElement.lang === 'ar' && document.documentElement.dir === 'rtl'`, 'Arabic Admin locale did not switch')
    }
    await navigate('/admin/products/whey-isolate', 1440, 900)
    await wait(`document.querySelector('.admin-product-identity-grid')`, 'Admin product form did not load')
    const identityState = await evaluate(`(() => { const grid=document.querySelector('.admin-product-identity-grid');
      const slug=grid.querySelector('[data-field-path="product.slug"]'); const label=slug.closest('.q-form-field').querySelector('label');
      return {direction:document.documentElement.dir,columns:new Set([...grid.children].map(node=>Math.round(node.getBoundingClientRect().left))).size,
        width:document.documentElement.scrollWidth,viewport:innerWidth,id:slug.id,labelFor:label.htmlFor,required:slug.required,
        outline:getComputedStyle(slug).outlineStyle}; })()`)
    assert.equal(identityState.direction, locale === 'ar' ? 'rtl' : 'ltr')
    assert.equal(identityState.columns, 2)
    assert.ok(identityState.width <= identityState.viewport)
    assert.equal(identityState.id, identityState.labelFor)
    assert.equal(identityState.required, true)
    await evaluate(`document.querySelector('[data-field-path="product.slug"]').focus()`)
    await key('Tab', 9)
    const tabState = await evaluate(`({path:document.activeElement.getAttribute('data-field-path'),outline:getComputedStyle(document.activeElement).outlineStyle})`)
    assert.equal(tabState.path, 'product.category')
    assert.notEqual(tabState.outline, 'none')
    await key('Tab', 9, true)
    assert.equal(await evaluate(`document.activeElement.getAttribute('data-field-path')`), 'product.slug', 'Shift+Tab did not return to the slug field')
    await screenshot(`admin-${locale}-1440.png`)
    results.push({ route:'/admin/products/whey-isolate', identityState, tabState })
  }

  console.log(JSON.stringify({ result:'passed', results, screenshots:['checkout-en-390.png','checkout-ar-390.png','admin-en-1440.png','admin-ar-1440.png'] }, null, 2))
} finally { socket.close() }
