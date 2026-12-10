import assert from 'node:assert/strict'
import { setTimeout as pause } from 'node:timers/promises'

// Run with an isolated Chrome or Edge profile and a seeded development storefront.
const origin = process.argv[3] ?? 'http://localhost:3000'
const debuggerUrl = 'http://127.0.0.1:' + (process.argv[2] ?? '9337')
const panel = '#store-search-suggestions'
const input = '#store-search-input'
const result = '.search-results a'
const trigger = '.search-trigger'
const target = await fetch(debuggerUrl + '/json/new?about:blank', { method: 'PUT' }).then(response => response.json())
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
    pending.set(++requestId, { resolve, reject })
    socket.send(JSON.stringify({ id: requestId, method, params }))
  })
}

async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text)
  return result.result.value
}

async function wait(expression, description) {
  const until = Date.now() + 45000
  while (Date.now() < until) {
    if (await evaluate('Boolean(' + expression + ')').catch(() => false)) return
    await pause(150)
  }
  const state = await evaluate(`JSON.stringify({panel: Boolean(${selector(panel)}), focus: document.activeElement?.id || document.activeElement?.className,
    query: ${selector(input)}?.value, status: ${selector('.search-status')}?.textContent})`).catch(() => '')
  throw Error(description + ' ' + state)
}

const selector = value => 'document.querySelector(' + JSON.stringify(value) + ')'
const focus = target => evaluate(selector(target) + '.focus()')
const open = () => evaluate(selector(trigger) + '.click()')
async function key(key, code) {
  const event = { key, code: key, windowsVirtualKeyCode: code, nativeVirtualKeyCode: code }
  await send('Input.dispatchKeyEvent', key === 'Enter' ? { ...event, type: 'keyDown', text: '\r' } : { ...event, type: 'rawKeyDown' })
  await send('Input.dispatchKeyEvent', { ...event, type: 'keyUp' })
}
async function enterText(value) {
  await focus(input)
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'a', code: 'KeyA', modifiers: 2, windowsVirtualKeyCode: 65 })
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'a', code: 'KeyA', modifiers: 2, windowsVirtualKeyCode: 65 })
  if (value) await send('Input.insertText', { text: value })
  else await key('Backspace', 8)
}
async function visit(path, width, height) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
  await send('Page.navigate', { url: origin + path })
  await send('Page.bringToFront')
  await wait('location.pathname === ' + JSON.stringify(path) + ' && Object.keys(' + selector(trigger) +
    ' || {}).some(key => key.startsWith("__reactProps"))', 'Search bar did not hydrate')
  await evaluate(`window.searchRequests = []; const request = window.fetch;
    window.fetch = (url, options) => {
      if (typeof url !== 'string' || !url.startsWith('/api/products?q=')) return request(url, options);
      const query = new URL(url, location.href).searchParams.get('q');
      searchRequests.push(query);
      if (window.failSearch) { window.failSearch = false; return Promise.resolve(new Response(null, {status: 503})); }
      if (window.holdSearch === query) {
        const response = request(url);
        return new Promise(resolve => { window.releaseSearch = () => { window.searchReleased = true; resolve(response); }; });
      }
      return request(url, options);
    };`)
}
async function touch(target) {
  const point = await evaluate(`(() => { const {x,y,width,height} = ${selector(target)}.getBoundingClientRect();
    return {x:x+width/2,y:y+height/2}; })()`)
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}
const inputFocused = 'document.activeElement === ' + selector(input)
const panelOpen = 'Boolean(' + selector('#store-search-dialog[open]') + ')'
const closeRestored = '!' + panelOpen + ' && document.activeElement === ' + selector(trigger)

try {
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject })
  await send('Page.enable')
  await send('Emulation.setFocusEmulationEnabled', { enabled: true })
  await visit('/products', 1440, 850)
  await evaluate("localStorage.removeItem('qawam:recent-searches')")
  await open()
  await wait(inputFocused + ' && ' + panelOpen, 'Opening search did not focus the input')
  await enterText('   ')
  await pause(400)
  assert.equal(await evaluate('searchRequests.length'), 0)

  await enterText('wh')
  await enterText('whey')
  await wait(selector(result), 'English search did not return results')
  assert.deepEqual(await evaluate('searchRequests'), ['whey'])
  assert.equal(await evaluate(selector(result) + '.querySelector("img").complete'), true)
  assert.equal(await evaluate(`[...document.querySelectorAll('.search-result-image img')].every(image => {
    const frame = image.parentElement.getBoundingClientRect()
    const bounds = image.getBoundingClientRect()
    return bounds.bottom <= frame.bottom + 1 && bounds.right <= frame.right + 1
  })`), true)
  const sku = await evaluate('new URL(' + selector(result) + '.href).searchParams.get("v")')
  const matches = await fetch(origin + '/api/products?q=whey').then(response => response.json()).then(body => body.items)
  const apiItem = matches.find(item => item.variant.sku === sku)
  assert.ok(apiItem, 'Result matches an existing SKU returned by the catalog API')
  assert.equal(await evaluate(`(() => {
    const links = [...document.querySelectorAll('.search-results a')].map(link => link.href)
    return new Set(links).size === links.length
  })()`), true)
  assert.ok((await evaluate(selector(result) + '.textContent')).includes(apiItem.variant.price.toLocaleString('en-EG')))
  assert.ok((await evaluate(selector(result) + '.textContent')).includes(apiItem.variant.stock > 0 ? 'In stock' : 'Out of stock'))
  await key('Escape', 27)
  await wait(closeRestored, 'Escape while a populated search input has focus')
  await open()
  await wait(inputFocused + ' && ' + panelOpen, 'Reopening the populated search')

  await evaluate("window.holdSearch = 'mass gainer'")
  await enterText('mass gainer')
  assert.equal(await evaluate('!!' + selector(result)), false)
  await wait('window.releaseSearch', 'Slow search never started')
  await enterText('creatine')
  await wait(selector(result) + '?.href.includes("creatine")', 'The current response was not shown')
  await evaluate('window.releaseSearch()')
  await pause(500)
  assert.match(await evaluate(selector(result) + '.href'), /creatine/)

  await evaluate('window.failSearch = true')
  await enterText('qawam-search-no-match')
  await wait(selector('.search-status') + '?.textContent.includes("Could not load")', 'The request error was not shown')
  await focus('.search-content button')
  await key('Enter', 13)
  await wait(selector('.search-status') + '?.textContent.includes("No products")', 'Retry did not show the no-results state')
  await enterText('whey')
  await wait(selector(result), 'English results did not return after retry')
  await focus(input)
  await key('ArrowDown', 40)
  await wait('document.activeElement === ' + selector(result), 'Arrow Down did not reach the first result')
  await key('Enter', 13)
  await wait('location.pathname.startsWith("/products/") && location.search.includes("v=")', 'Keyboard result navigation lost its locale or variant')
  await open()
  await wait(selector('.search-recent-query') + '?.textContent === "whey"', 'English recent search was not saved')
  await key('Escape', 27)
  await wait(closeRestored, 'Escape did not close English search suggestions')
  console.log('English 1440px passed: keyboard, debounce, stale response, retry, empty/no results, SKU navigation and history.')

  await visit('/ar/products', 360, 350)
  assert.equal(await evaluate(`new Set([...document.querySelectorAll('.store-tools > :is(a,button)')]
    .map(control => Math.round(control.getBoundingClientRect().top))).size`), 1)
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 })
  await touch(trigger)
  await wait(inputFocused + ' && ' + panelOpen, 'Arabic touch did not focus the input and open suggestions')
  assert.equal(await evaluate('getComputedStyle(' + selector(panel) + ').direction'), 'rtl')
  assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true)
  await enterText('ا')
  await wait(selector('.search-content') + '.scrollHeight > ' + selector('.search-content') + '.clientHeight', 'Arabic results did not have a usable scroll region')
  await evaluate(selector('.search-content') + '.scrollTop = 200')
  assert.ok(await evaluate(selector('.search-content') + '.scrollTop > 0'))
  await enterText('كرياتين')
  await wait(selector(result) + '?.href.includes("/ar/products/creatine")', 'Arabic search did not return a localized product link')
  await touch(result)
  await wait('location.pathname.startsWith("/ar/products/creatine")', 'Arabic touch did not open product details')

  await visit('/ar/products', 360, 550)
  await touch(trigger)
  await wait(selector('.search-recent-query') + '?.textContent === "كرياتين"', 'Arabic recent search did not persist on a fresh page')
  await touch('.search-recent-query')
  await wait(selector(result) + '?.href.includes("/ar/products/creatine")', 'Recent search did not execute again')
  await enterText('')
  await touch('.search-recent-row .search-close')
  await wait(selector('.search-recent-query') + '?.textContent === "whey"', 'Removing the Arabic entry also affected other history')
  await touch('.search-recent-heading button')
  await wait('!' + selector('.search-recent-row') + ' && ' + inputFocused, 'Clearing history did not restore the empty state')
  await key('Escape', 27)
  await wait(closeRestored, 'Escape did not close Arabic search suggestions')
  console.log('Arabic 360px passed: RTL, scroll, emulated touch, result navigation, persisted history, replay, individual removal and clear.')
} finally {
  socket.close()
  await fetch(debuggerUrl + '/json/close/' + target.id)
}
