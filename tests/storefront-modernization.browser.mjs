import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'

// Run against a local development storefront seeded with db:seed-demo and a Chrome CDP port.
const origin = process.argv[2] ?? 'http://localhost:3000'
const debuggerUrl = 'http://127.0.0.1:' + (process.argv[3] ?? '9349')
const widths = [360, 375, 390, 430, 768, 1024, 1280, 1440, 1920]
const screenshotDirectory = process.argv[4]
const { items } = await fetch(origin + '/api/products').then(response => response.json())
const [first, second] = items.filter(({ variant, product }) => variant.stock > 1 && !product.previewOnly)
assert.ok(first && second, 'Seed at least two purchasable products in the local database')
const cart = [first, second].map(({ product, variant }) => ({
  id: variant.id, qty: 1, kind: 'variant', slug: product.slug, sku: variant.sku, title: product.title, price: variant.price,
}))

const target = await fetch(debuggerUrl + '/json/new?about:blank', { method: 'PUT' }).then(response => response.json())
const socket = new WebSocket(target.webSocketDebuggerUrl)
const pending = new Map()
const exceptions = []
let activeStep = 'setup'
let requestId = 0
socket.onmessage = event => {
  const message = JSON.parse(event.data)
  if (message.method === 'Runtime.exceptionThrown') exceptions.push(activeStep + ': ' + message.params.exceptionDetails.text)
  if (message.method === 'Runtime.consoleAPICalled' && ['warning', 'error'].includes(message.params.type)) {
    exceptions.push(activeStep + ': ' + message.params.args.map(argument => argument.value ?? argument.description).join(' '))
  }
  const handlers = pending.get(message.id)
  if (!handlers) return
  pending.delete(message.id)
  if (message.error) handlers.reject(new Error(message.error.message))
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
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text)
  return result.result.value
}

async function wait(expression, reason = expression) {
  const until = Date.now() + 35000
  while (Date.now() < until) {
    if (await evaluate(`Boolean(${expression})`).catch(() => false)) return
    await pause(100)
  }
  throw new Error(reason)
}

const query = selector => `document.querySelector(${JSON.stringify(selector)})`
const count = selector => `document.querySelectorAll(${JSON.stringify(selector)}).length`
async function click(selector) {
  const element = query(selector)
  await wait(`Object.keys(${element} || {}).some(key => key.startsWith('__reactProps')) && !${element}.disabled`)
  await evaluate(`${element}.click()`)
}

async function visit(path, ready) {
  activeStep = path
  await send('Page.navigate', { url: origin + path })
  await wait(`location.pathname + location.search === ${JSON.stringify(path)} && ${query(ready)}`, `Page did not render: ${path}`)
}

async function resize(width, height = 850) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
  await wait(`innerWidth === ${width}`)
}

async function assertFits(selector, label) {
  activeStep = label
  await evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))')
  await wait(query(selector), `${label} did not settle after resize`)
  await evaluate(`Promise.allSettled(${query(selector)}.getAnimations().map(animation => animation.finished))`)
  const issues = await evaluate(`(() => {
    const element = ${query(selector)}
    const rect = element.getBoundingClientRect()
    const controls = [...element.querySelectorAll('button, .button')].filter(node =>
      node.getClientRects().length && !node.closest('dialog:not([open])'))
    return {
      page: document.documentElement.scrollWidth - innerWidth,
      left: Math.round(rect.left), right: Math.round(rect.right) - innerWidth,
      tiny: controls.filter(node => node.clientHeight + 2 < 44 || node.clientWidth + 2 < 44)
        .filter(node => !node.closest('.catalog-toolbar, .compare-tray, .bag-delivery-options, .filters'))
        .map(node => node.getAttribute('aria-label') || node.textContent.trim()).slice(0, 6),
    }
  })()`)
  assert.ok(issues.page <= 1 && issues.left >= -1 && issues.right <= 1 && !issues.tiny.length,
    `${label} at ${await evaluate('innerWidth')}px: ${JSON.stringify(issues)}`)
}

async function screenshot(name) {
  if (!screenshotDirectory) return
  const result = await send('Page.captureScreenshot', { format: 'png' })
  await writeFile(join(screenshotDirectory, name + '.png'), Buffer.from(result.data, 'base64'))
}

const productPath = '/products/' + first.product.slug + '?v=' + encodeURIComponent(first.variant.sku)
const comparisonPath = '/compare?' + new URLSearchParams({ a: first.product.slug, b: second.product.slug })
try {
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject })
  await send('Page.enable')
  await send('Runtime.enable')
  await send('Page.bringToFront')
  const setup = await send('Page.addScriptToEvaluateOnNewDocument', { source: `
    if (location.origin === ${JSON.stringify(origin)}) {
      if (!sessionStorage.getItem('storefront-test-initialized')) {
        localStorage.setItem('qawam:bag', ${JSON.stringify(JSON.stringify(cart))})
        localStorage.setItem('qawam:wishlist', ${JSON.stringify(JSON.stringify(cart.map(line => line.slug)))})
        localStorage.removeItem('qawam:recent-products')
        sessionStorage.setItem('storefront-test-initialized', 'yes')
      }
      const request = window.fetch;
      window.fetch = (url, ...args) => {
        if (url === '/api/cart/validate' && location.pathname.endsWith('/bag') && !window.releaseCart) {
          return new Promise(resolve => { window.releaseCart = () => resolve(request(url, ...args)); });
        }
        if (url === '/api/delivery-zones' && location.pathname.endsWith('/bag')) {
          window.zonesGate ??= new Promise(resolve => { window.releaseZones = resolve; });
          return window.zonesGate.then(() => request(url, ...args));
        }
        if (url === '/api/products' && window.holdWishlist) {
          return new Promise(resolve => {
            window.releaseWishlist = () => resolve(window.failWishlist ? new Response(null, { status: 503 }) : request(url, ...args));
          });
        }
        return request(url, ...args);
      };
    }
  ` })

  for (const prefix of ['', '/ar']) {
    const locale = prefix ? 'Arabic' : 'English'
    if (prefix) await evaluate("sessionStorage.removeItem('storefront-test-initialized')")
    for (const [path, selector] of [
      ['/', '.home-stack'], ['/products', '.catalog-page'], ['/offers', '.catalog-heading--offers'],
      [productPath, '.product-page'], [comparisonPath, '.comparison-scroll'], ['/bag', 'main .bag-content'],
      ['/checkout', '.commerce-grid'],
    ]) {
      await resize(360)
      await visit(path === '/' && prefix ? prefix : prefix + path, selector)
      if (path === '/') await wait(query('.hero-image') + '.naturalWidth > 0')
      if (path === '/offers' || path === '/products') await wait(query('.catalog-content :is(.product-visual, .empty-state)'))
      assert.equal(await evaluate('document.documentElement.dir'), prefix ? 'rtl' : 'ltr')
      if (path === '/bag') {
        await wait('window.releaseCart && window.releaseZones', 'Cart validation and delivery zones did not start together')
        assert.equal(await evaluate(count('main .bag-line')), 0)
        assert.equal(await evaluate(count('main .bag-loading-row')), 2)
        await evaluate('window.releaseCart()')
        await wait("JSON.parse(localStorage.getItem('qawam:bag')).every(line => line.maxQuantity > 0)")
        assert.equal(await evaluate(count('main .bag-line')), 0)
        await evaluate('window.releaseZones()')
        await wait(count('main .bag-line') + ' === 2 && ' + query('main .bag-delivery select'), 'Cart batch did not render all items and the summary')
      }
      for (const width of widths) {
        await resize(width)
        await assertFits(selector, `${locale} ${path}`)
        if (path === '/') await assertFits('.store-footer', `${locale} footer`)
        if ([390, 1440].includes(width)) await screenshot(`${locale}-${selector.slice(1).replaceAll(/[^a-z-]+/g, '-')}-${width}`)
      }
      if (path === '/') {
        const footer = query('.footer-group')
        await wait(footer + '.open')
        const links = await evaluate(`[...document.querySelectorAll('.store-footer a')].map(link => link.href)`)
        assert.equal(links.length, new Set(links).size, 'Footer links should not be repeated')
        for (const link of links.filter(url => url.startsWith(origin + '/'))) {
          assert.equal((await fetch(link, { method: 'HEAD' })).status, 200, `Footer target should resolve: ${link}`)
        }
        await resize(390)
        await wait('!' + footer + '.open')
        const summary = footer + ".querySelector('summary')"
        assert.equal(await evaluate(`${summary}.focus(); document.activeElement === ${summary}`), true)
        const enter = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 }
        await send('Input.dispatchKeyEvent', { ...enter, type: 'keyDown', text: '\r' })
        await send('Input.dispatchKeyEvent', { ...enter, type: 'keyUp' })
        await wait(footer + '.open', 'Mobile footer group did not open from the keyboard')
        await assertFits('.store-footer', locale + ' expanded footer')
        await screenshot(locale + '-footer-390')
      }
      if (path === comparisonPath) {
        await resize(360)
        await wait(`${query(selector)}.scrollWidth > ${query(selector)}.clientWidth`)
        await click('.comparison-differences')
        await wait(`${query('.comparison-differences')}.getAttribute('aria-pressed') === 'true' && location.search.includes('diff=1')`)
        await click('.compare-product-remove')
        await wait(count('.compare-product-card') + ' === 1 && !location.search.includes("b=")')
        await click('.comparison-toolbar button')
        await wait(query('#comparison-empty-title'))
        await click('.comparison-page .store-empty button')
        await wait(query('.comparison-add-dialog[open]'))
        await assertFits('.comparison-add-dialog', locale + ' comparison picker')
      }
      if (path === '/products') {
        const department = query('.filter-facet[data-facet="department"] summary')
        await wait(department)
        assert.equal(await evaluate(`${department}.focus(); document.activeElement === ${department}`), true,
          'Desktop filters must be keyboard accessible')
        await evaluate(`${department}.click()`)
        await click('input[name="department"]:not([value=""])')
        await click('.filter-commands .q-button:first-child')
        await wait("location.search.includes('department=') && " + query('.catalog-applied button'))
        await click('.catalog-applied button')
        await wait("!location.search.includes('department=')")
        await resize(390)
        await evaluate(`${query('.sort-control summary')}.focus(); ${query('.sort-control summary')}.click()`)
        await wait(query('.sort-control[open] ul'))
        await assertFits('.sort-control ul', locale + ' sort menu')
        await click('.sort-control button[value="price-asc"]')
        await wait("location.search.includes('sort=price-asc') && " + query('.sort-control button[value="price-asc"][aria-pressed="true"]'))
        assert.equal(await evaluate(query('.sort-control[open]') + ' === null'), true)
      }
      if (path === productPath) {
        await resize(390)
        await click('.product-page .gallery-trigger')
        await wait(query('.image-dialog[open]'))
        await assertFits('.image-dialog', locale + ' gallery dialog')
        await click('.image-dialog .gallery-controls button')
        await wait(`!${query('.image-dialog[open]')}`)
        const gallery = query('.gallery-trigger')
        const galleryHeight = await evaluate(gallery + '.getBoundingClientRect().height')
        await evaluate(`${query('.gallery-trigger img')}.dispatchEvent(new Event('error'))`)
        await wait(query('.gallery-trigger .media-fallback'))
        assert.equal(await evaluate(gallery + '.getBoundingClientRect().height'), galleryHeight)
        await visit(prefix || '/', '.recent-products a')
        assert.ok((await evaluate(query('.recent-products a') + '.href')).endsWith('/products/' + first.product.slug))
      }
      if (path === '/offers') {
        await resize(360)
        const activeOffer = query('.store-nav .nav-offers[aria-current="page"]')
        await wait(`(() => {
          if (!${activeOffer}) return false
          const nav = ${query('.store-nav')}.getBoundingClientRect()
          const offer = ${activeOffer}.getBoundingClientRect()
          return offer.left >= nav.left - 1 && offer.right <= nav.right + 1
        })()`, 'Active Offers tab did not remain in view after resizing')
        await click('.filter-open')
        await wait(query('.filter-dialog[open]'))
        await assertFits('.filter-dialog', locale + ' filters')
        await screenshot(locale + '-offers-filters-360')
        assert.equal(await evaluate(`(() => {
          const fields = ${query('.filter-fields')}
          const radio = fields.querySelector('input[type="radio"]')
          return fields.scrollWidth <= fields.clientWidth + 1 && radio.getBoundingClientRect().width <= 20
        })()`), true, 'Filter choices must fit within the sheet')
        await evaluate(`${query('.filter-facet[data-facet="department"] summary')}.click()`)
        await click('input[name="department"]:not([value=""])')
        await click('.filter-commands .q-button:first-child')
        await wait("location.search.includes('department=') && " + query('.catalog-applied button'))
        assert.equal(await evaluate(query('.filter-dialog[open]') + ' === null'), true)
        await click('.filter-open')
        await wait(query('.filter-dialog[open]'))
        await click('.filter-sheet-heading button')
        await visit(prefix + '/offers?q=qawam-unmatched-offer', '.catalog-content .store-empty')
        await assertFits('.catalog-content .store-empty', locale + ' empty offers')
      }
    }

    await visit(prefix + '/products', '.product-card')
    for (const width of widths) {
      await resize(width, width < 500 ? 390 : 850)
      await click('.search-trigger')
      await wait(`document.activeElement === ${query('#store-search-input')}`)
      await assertFits('.search-dialog', locale + ' search')
      if ([390, 1440].includes(width)) await screenshot(`${locale}-search-${width}`)
      await click('.search-dismiss')
      await wait(`document.activeElement === ${query('.search-trigger')}`)
    }
    await resize(390)
    await evaluate('window.holdWishlist = true')
    await click('.wishlist-nav')
    await wait('window.releaseWishlist')
    const skeletonHeights = await evaluate(`[...document.querySelectorAll('.wishlist-line')].map(row => row.offsetHeight)`)
    assert.equal(skeletonHeights.length, 2)
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
    assert.equal(await evaluate(`getComputedStyle(${query('.wishlist-photo.storefront-skeleton')}, '::after').animationName`), 'none')
    await send('Emulation.setEmulatedMedia', { features: [] })
    await evaluate('window.releaseWishlist(); window.holdWishlist = false')
    await wait(count('.wishlist-line .wishlist-remove') + ' === 2')
    assert.deepEqual(await evaluate(`[...document.querySelectorAll('.wishlist-line')].map(row => row.offsetHeight)`), skeletonHeights)
    assert.equal(await evaluate(`[...document.querySelectorAll('.wishlist-photo img')].every(image => {
      const frame = image.parentElement.getBoundingClientRect()
      const bounds = image.getBoundingClientRect()
      return bounds.height <= frame.height + 1 && bounds.bottom <= frame.bottom + 1
    })`), true, 'Wishlist images must remain inside their loading geometry')
    for (const width of widths) {
      await resize(width)
      await assertFits('.wishlist-drawer', locale + ' wishlist')
      if (width === 390) await screenshot(`${locale}-wishlist-${width}`)
    }
    await click('.wishlist-line .wishlist-remove')
    await wait(count('.wishlist-line .wishlist-remove') + ' === 1')
    await click('.wishlist-drawer .drawer-icon-action')
    await wait(`!${query('.wishlist-drawer[open]')}`)
    await evaluate('window.holdWishlist = true; window.releaseWishlist = undefined')
    await click('.wishlist-nav')
    await wait('window.releaseWishlist')
    assert.equal(await evaluate(count('.wishlist-line .wishlist-remove')), 1, 'Background refetch replaced cached wishlist rows')
    await evaluate('window.failWishlist = true; window.releaseWishlist(); window.holdWishlist = false')
    await wait(query('.wishlist-content [role="alert"]'))
    assert.equal(await evaluate(count('.wishlist-line .wishlist-remove')), 1, 'A failed refresh discarded the cached wishlist')
    await click('.wishlist-content [role="alert"] button')
    await wait(`!${query('.wishlist-content [role="alert"]')} && !${query('.wishlist-refresh')}`)
    await click('.wishlist-line .wishlist-remove')
    await wait(query('.wishlist-drawer .store-empty'))
    await click('.wishlist-drawer .drawer-icon-action')
    await wait(`!${query('.wishlist-drawer[open]')}`)
    await click('.bag-nav')
    await wait(count('.bag-drawer .bag-line') + ' === 2')
    for (const width of widths) {
      await resize(width)
      await assertFits('#shopping-bag-drawer', locale + ' cart drawer')
    }
    await click('.bag-drawer .bag-quantity button:last-child')
    await wait(`${query('.bag-drawer .bag-quantity output')}.value === '2'`)
    assert.ok(await evaluate(query('.bag-drawer .bag-status') + '.textContent.trim()'))
    await click('.bag-drawer .bag-remove')
    await wait(count('.bag-drawer .bag-line') + ' === 1')
    await click('.bag-drawer .bag-remove')
    await wait(query('.bag-drawer .store-empty'))
    await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', windowsVirtualKeyCode: 27 })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', windowsVirtualKeyCode: 27 })
    await wait(`!${query('#shopping-bag-drawer[open]')}`)
    console.log(`${locale} storefront, cart, wishlist, and search fit at all nine viewport widths.`)
  }
  await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: setup.identifier })
  assert.deepEqual(exceptions, [], 'Browser reported warnings or uncaught exceptions')
} finally {
  socket.close()
  await fetch(debuggerUrl + '/json/close/' + target.id)
}
