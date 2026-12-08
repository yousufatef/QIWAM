import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'

const origin = 'http://127.0.0.1:3187'
const cdpPort = process.argv[2] ?? '9338'
const password = process.env.A12_OWNER_PASSWORD
assert.ok(password, 'Set A12_OWNER_PASSWORD to the synthetic local Owner password.')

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
  if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text)
  return result.result.value
}
async function wait(expression, description, timeout = 20000) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    if (await evaluate(`Boolean(${expression})`).catch(() => false)) return
    await pause(150)
  }
  const state = await evaluate(`JSON.stringify({path: location.pathname, title: document.title, body: document.body?.innerText?.slice(0, 300)})`).catch(() => '')
  throw Error(`${description}; current state ${state}`)
}
async function key(name, code) {
  const event = { key: name, code: name, windowsVirtualKeyCode: code, nativeVirtualKeyCode: code }
  await send('Input.dispatchKeyEvent', { ...event, type: 'rawKeyDown' })
  await send('Input.dispatchKeyEvent', { ...event, type: 'keyUp' })
}
async function viewport(width, height, mobile = false) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile })
  await send('Emulation.setTouchEmulationEnabled', mobile ? { enabled: true, maxTouchPoints: 1 } : { enabled: false })
  await pause(150)
}
async function touchScroll(selector, axis = 'x') {
  const rect = await evaluate(`(() => { const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
    return {x:r.x,y:r.y,width:r.width,height:r.height}; })()`)
  const point = { x: rect.x + (axis === 'x' ? rect.width * .8 : rect.width / 2),
    y: rect.y + (axis === 'y' ? rect.height * .8 : rect.height / 2) }
  const before = await evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollLeft`)
  const beforeBlock = await evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollTop`)
  for (const distance of [-180, 180]) {
    await send('Input.synthesizeScrollGesture', { ...point, xDistance: axis === 'x' ? distance : 0,
      yDistance: axis === 'y' ? distance : 0, speed: 700, gestureSourceType: 'touch', preventFling: true })
    await pause(200)
    const after = axis === 'x'
      ? await evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollLeft`)
      : await evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollTop`)
    const initial = axis === 'x' ? before : beforeBlock
    if (after !== initial) return { axis, before: initial, after, verified: true }
  }
  return { axis, before: axis === 'x' ? before : beforeBlock,
    after: axis === 'x' ? await evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollLeft`)
      : await evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollTop`), verified: false }
}
async function screenshot(filename) {
  const result = await send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false })
  await writeFile(path.join(screenshotDir, filename), Buffer.from(result.data, 'base64'))
}
async function chooseLocale(nextLocale) {
  const currentLocale = await evaluate(`localStorage.getItem('qawam.admin.locale') === 'ar' ? 'ar' : 'en'`)
  const selected = nextLocale === currentLocale ? 'true' : 'false'
  await evaluate(`if (!document.querySelector('.admin-account-menu').open) document.querySelector('.admin-account-menu > summary').click();
    if (!document.querySelector('.admin-language-menu').open) document.querySelector('.admin-language-menu > summary').click();
    document.querySelector('.admin-language-options button[aria-pressed="${selected}"]').click()`)
  await wait(`document.documentElement.lang === '${nextLocale}' && document.documentElement.dir === '${nextLocale === 'ar' ? 'rtl' : 'ltr'}'`,
    `${nextLocale} language/direction did not apply`)
  const expectedHeading = nextLocale === 'ar' ? 'المنتجات' : 'Products'
  await wait(`document.querySelector('.admin-page-heading h1')?.textContent.trim() === '${expectedHeading}'`,
    `${nextLocale} server-rendered page copy did not refresh`)
}

const screenshotDir = path.resolve('docs/evidence/admin-sidebar')
await mkdir(screenshotDir, { recursive: true })

try {
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject })
  await send('Page.enable')
  await send('Runtime.enable')
  await send('Emulation.setFocusEmulationEnabled', { enabled: true })

  await viewport(1440, 900)
  await send('Page.navigate', { url: `${origin}/admin/login` })
  await wait(`document.querySelector('form input[name="email"]')`, 'Admin sign-in form did not load')
  await wait(`Object.keys(document.querySelector('form') || {}).some(key => key.startsWith('__reactProps'))`, 'Admin sign-in form did not hydrate')
  await evaluate(`localStorage.setItem('qawam.admin.locale','en');
    document.cookie='qawam.admin.locale=en; Path=/admin; Max-Age=31536000; SameSite=Lax';
    document.documentElement.lang='en'; document.documentElement.dir='ltr';
    document.querySelector('form input[name="email"]').value = 'sidebar-owner@example.test';
    document.querySelector('form input[name="password"]').value = ${JSON.stringify(password)};
    document.querySelector('form').requestSubmit()`)
  await wait(`(location.pathname === '/admin' && document.querySelector('.admin-sidebar nav')) ||
    document.querySelector('form [role="status"]')?.textContent.trim()`, 'Synthetic Owner sign-in did not complete')
  assert.equal(await evaluate(`location.pathname === '/admin' && Boolean(document.querySelector('.admin-sidebar nav'))`), true,
    `Synthetic Owner sign-in failed: ${await evaluate(`document.querySelector('form [role="status"]')?.textContent.trim()`)}`)

  await send('Page.navigate', { url: `${origin}/admin/products` })
  await wait(`location.pathname === '/admin/products' && document.querySelector('.admin-sidebar-scroll') && document.querySelector('.admin-table')`, 'Admin products page did not load')
  assert.equal(await evaluate(`document.querySelector('.admin-top') === null`), true, 'The old top navigation is still present')
  assert.equal(await evaluate(`document.querySelectorAll('.admin-session').length`), 1, 'Sidebar controls are duplicated')
  assert.equal(await evaluate(`document.querySelector('.admin-session').closest('.admin-sidebar') !== null`), true)
  assert.equal(await evaluate(`document.documentElement.scrollWidth <= innerWidth`), true, 'Desktop document has horizontal overflow')

  await evaluate(`document.querySelector('.admin-account-menu > summary').click()`)
  await wait(`document.querySelector('.admin-account-menu[open] .admin-account-options')`, 'Account menu did not open')
  const accountOptions = await evaluate(`document.querySelector('.admin-account-options').innerText`)
  assert.match(accountOptions, /Language/)
  assert.match(accountOptions, /Profile/)
  assert.match(accountOptions, /Log out/)
  await screenshot('account-menu-en.png')
  await evaluate(`document.querySelector('.admin-account-options a[href="/admin/profile"]').click()`)
  await wait(`location.pathname === '/admin/profile' && document.querySelector('.admin-profile-card')`, 'Profile page did not load')
  const profileState = await evaluate(`({name:document.querySelector('.admin-profile-card dd')?.textContent.trim(),
    email:document.querySelector('.admin-profile-card dd bdi')?.textContent.trim(),
    fields:document.querySelectorAll('.admin-profile-card dt').length})`)
  assert.equal(profileState.name, 'Sidebar QA Owner')
  assert.equal(profileState.email, 'sidebar-owner@example.test')
  assert.equal(profileState.fields, 3)
  await send('Page.navigate', { url: `${origin}/admin/products` })
  await wait(`location.pathname === '/admin/products' && document.querySelector('.admin-table')`, 'Admin products page did not reload')

  await send('Page.navigate', { url: `${origin}/admin/products/whey-isolate` })
  await wait(`location.pathname === '/admin/products/whey-isolate' && document.querySelector('.admin-product-identity-grid')`, 'Product identity editor did not load')
  const desktopIdentityColumns = await evaluate(`new Set([...document.querySelector('.admin-product-identity-grid').children].map(child => Math.round(child.getBoundingClientRect().left))).size`)
  assert.equal(desktopIdentityColumns, 2, `Large product identity layout is not two columns: ${await evaluate(`getComputedStyle(document.querySelector('.admin-product-identity-grid')).gridTemplateColumns`)} / ${await evaluate(`innerWidth`)}`)
  await viewport(390, 844, true)
  const mobileIdentityColumns = await evaluate(`new Set([...document.querySelector('.admin-product-identity-grid').children].map(child => Math.round(child.getBoundingClientRect().left))).size`)
  assert.equal(mobileIdentityColumns, 1, 'Mobile product identity layout is not one column')
  assert.equal(await evaluate(`document.documentElement.scrollWidth <= innerWidth`), true, 'Mobile product editor has horizontal overflow')
  await viewport(1440, 900)
  await send('Page.navigate', { url: `${origin}/admin/products` })
  await wait(`location.pathname === '/admin/products' && document.querySelector('.admin-table')`, 'Admin products page did not reload after form layout check')

  await viewport(1280, 540)
  const initialScroll = await evaluate(`(() => { const n=document.querySelector('.admin-sidebar-scroll'), w=document.querySelector('.admin-workspace');
    return {navHeight:n.clientHeight, navContent:n.scrollHeight, navOverflow:getComputedStyle(n).overflowY,
      scrollbar:getComputedStyle(n).scrollbarWidth, webkitScrollbar:getComputedStyle(n,'::-webkit-scrollbar').display,
      sidebarHeight:Math.round(document.querySelector('.admin-sidebar').getBoundingClientRect().height),
      workspaceHeight:w.clientHeight, workspaceContent:w.scrollHeight}; })()`)
  assert.ok(initialScroll.navContent > initialScroll.navHeight, 'The short desktop viewport did not constrain navigation height.')
  assert.equal(initialScroll.navOverflow, 'auto')
  assert.equal(initialScroll.scrollbar, 'none', 'The sidebar scrollbar is visible in the computed style')
  assert.equal(initialScroll.webkitScrollbar, 'none', 'The WebKit sidebar scrollbar is visible')
  assert.equal(initialScroll.sidebarHeight, 540, 'Sidebar does not track viewport height')
  assert.ok(initialScroll.workspaceContent > initialScroll.workspaceHeight,
    `Main content did not have an independent scroll region: ${JSON.stringify(initialScroll)}`)

  const wheelPoint = await evaluate(`(() => { const r=document.querySelector('.admin-sidebar-scroll').getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; })()`)
  const workspaceBeforeSidebarWheel = await evaluate(`document.querySelector('.admin-workspace').scrollTop`)
  await send('Input.dispatchMouseEvent', { type: 'mouseWheel', ...wheelPoint, deltaX: 0, deltaY: 260 })
  await wait(`document.querySelector('.admin-sidebar-scroll').scrollTop > 0`, 'Mouse wheel did not scroll the sidebar')
  assert.equal(await evaluate(`document.querySelector('.admin-workspace').scrollTop`), workspaceBeforeSidebarWheel,
    'Sidebar wheel input moved the main content')

  await evaluate(`document.querySelector('.admin-sidebar-scroll').scrollTop = 0; document.querySelector('.admin-workspace').scrollTop = 0`)
  const workspacePoint = await evaluate(`(() => { const r=document.querySelector('.admin-workspace').getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+Math.min(250,r.height/2)}; })()`)
  await send('Input.dispatchMouseEvent', { type: 'mouseWheel', ...workspacePoint, deltaX: 0, deltaY: 320 })
  await wait(`document.querySelector('.admin-workspace').scrollTop > 0`, 'Mouse wheel did not scroll the main content')
  assert.equal(await evaluate(`document.querySelector('.admin-sidebar-scroll').scrollTop`), 0,
    'Main content wheel input moved the sidebar')

  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 })
  const desktopSidebarTouch = await touchScroll('.admin-sidebar-scroll', 'y')
  await send('Emulation.setTouchEmulationEnabled', { enabled: false })
  if (desktopSidebarTouch.verified) await evaluate(`document.querySelector('.admin-sidebar-scroll').scrollTop=0`)

  await evaluate(`document.querySelector('.admin-workspace').scrollTop = 0; const links=[...document.querySelectorAll('.admin-sidebar nav a')]; links[0].focus()`)
  const linkCount = await evaluate(`document.querySelectorAll('.admin-sidebar nav a').length`)
  for (let index = 1; index < linkCount; index++) await key('Tab', 9)
  const keyboardState = await evaluate(`(() => { const n=document.querySelector('.admin-sidebar-scroll'), links=[...document.querySelectorAll('.admin-sidebar nav a')];
    return {lastFocused:document.activeElement===links.at(-1), scrollTop:n.scrollTop,
      outline:getComputedStyle(document.activeElement).outlineStyle, outlineWidth:getComputedStyle(document.activeElement).outlineWidth}; })()`)
  assert.equal(keyboardState.lastFocused, true, 'Tab traversal did not reach the last sidebar link')
  assert.ok(keyboardState.scrollTop > 0, 'Focused sidebar link was not scrolled into view')
  assert.notEqual(keyboardState.outline, 'none', 'Sidebar link focus is not visible')
  await evaluate(`document.querySelector('.admin-sidebar-scroll').scrollTop=0`)

  await viewport(1440, 900)
  await screenshot('desktop-en.png')
  await chooseLocale('ar')
  assert.equal(await evaluate(`localStorage.getItem('qawam.admin.locale')`), 'ar', 'Arabic locale was not persisted')
  await screenshot('desktop-ar.png')

  await viewport(390, 844, true)
  const mobileArabic = await evaluate(`(() => ({width:innerWidth, documentWidth:document.documentElement.scrollWidth,
    direction:document.documentElement.dir, sidebarPosition:getComputedStyle(document.querySelector('.admin-sidebar')).position,
    navClient:document.querySelector('.admin-sidebar nav').clientWidth, navScroll:document.querySelector('.admin-sidebar nav').scrollWidth,
    sidebarScroll:getComputedStyle(document.querySelector('.admin-sidebar-scroll')).overflowY,
    controls:document.querySelector('.admin-session').getBoundingClientRect().bottom <= innerHeight}))()`)
  assert.equal(mobileArabic.documentWidth <= mobileArabic.width, true, 'Arabic mobile page has horizontal overflow')
  assert.equal(mobileArabic.direction, 'rtl')
  assert.equal(mobileArabic.sidebarPosition, 'sticky')
  assert.ok(mobileArabic.navScroll > mobileArabic.navClient, 'Mobile navigation did not preserve horizontal scrolling')
  assert.equal(mobileArabic.sidebarScroll, 'visible', 'Mobile layout has a nested vertical sidebar scroller')
  assert.equal(mobileArabic.controls, true, 'Sidebar controls are outside the initial mobile viewport')
  await screenshot('mobile-ar.png')
  const mobileNavTouch = await touchScroll('.admin-sidebar nav')
  await evaluate(`document.querySelector('.admin-sidebar nav').scrollLeft = ${mobileNavTouch.before}`)

  await chooseLocale('en')
  assert.equal(await evaluate(`localStorage.getItem('qawam.admin.locale')`), 'en', 'English locale was not persisted')
  const mobileEnglish = await evaluate(`({width:innerWidth, documentWidth:document.documentElement.scrollWidth, direction:document.documentElement.dir})`)
  assert.equal(mobileEnglish.documentWidth <= mobileEnglish.width, true, 'English mobile page has horizontal overflow')
  assert.equal(mobileEnglish.direction, 'ltr')
  await screenshot('mobile-en.png')

  await evaluate(`document.querySelector('.admin-account-logout').click()`)
  await wait(`document.querySelector('.admin-logout-dialog')?.open`, 'Logout confirmation did not open')
  await screenshot('logout-confirmation-en.png')
  await evaluate(`document.querySelector('.admin-logout-close').click()`)
  assert.equal(await evaluate(`document.querySelector('.admin-logout-dialog').open`), false, 'Dialog close button did not close the confirmation')
  assert.equal(await evaluate(`location.pathname.startsWith('/admin/')`), true, 'Closing confirmation signed out unexpectedly')
  await evaluate(`document.querySelector('.admin-account-logout').click()`)
  await wait(`document.querySelector('.admin-logout-dialog')?.open`, 'Logout confirmation did not reopen')
  await evaluate(`[...document.querySelectorAll('.admin-logout-actions button')].find(button=>button.textContent.trim()==='Cancel').click()`)
  assert.equal(await evaluate(`document.querySelector('.admin-logout-dialog').open`), false, 'Cancel did not close the confirmation')
  await evaluate(`document.querySelector('.admin-account-logout').click()`)
  await wait(`document.querySelector('.admin-logout-dialog')?.open`, 'Logout confirmation did not reopen for sign out')
  await evaluate(`[...document.querySelectorAll('.admin-logout-actions button')].find(button=>button.textContent.trim()==='Log out').click()`)
  await wait(`location.pathname === '/admin/login'`, 'Confirm sign out did not return to Admin login')

  console.log(JSON.stringify({
    result: 'passed',
    checks: ['top bar removed', 'Language/Profile/Log Out account menu', 'read-only profile details',
      'product identity one-column mobile and two-column desktop', 'single sidebar session controls', 'hidden vertical scrollbar', 'sidebar wheel scrolling',
      'independent workspace scrolling', 'keyboard focus and scroll visibility', 'English and Arabic direction/persistence',
      'mobile horizontal nav and overflow', 'logout close/cancel/confirm',
      ...(desktopSidebarTouch.verified ? ['desktop sidebar touch scrolling'] : []),
      ...(mobileNavTouch.verified ? ['mobile nav touch scrolling'] : [])],
    shortDesktop: initialScroll,
    keyboard: keyboardState,
    desktopSidebarTouch,
    mobileArabic,
    mobileNavTouch,
    mobileEnglish,
    profile: profileState,
    productIdentityColumns: { mobile: mobileIdentityColumns, desktop: desktopIdentityColumns },
    screenshots: ['account-menu-en.png', 'desktop-en.png', 'desktop-ar.png', 'mobile-ar.png', 'mobile-en.png', 'logout-confirmation-en.png'],
  }, null, 2))
} finally {
  socket.close()
  await fetch(`http://127.0.0.1:${cdpPort}/json/close/${target.id}`).catch(() => {})
}
