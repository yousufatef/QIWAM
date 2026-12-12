import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'

const origin = 'http://127.0.0.1:3188'
const testSlug = 'everyday-shampoo'
const cdpPort = process.argv[2] ?? '9340'
const ownerPassword = process.env.A12_OWNER_PASSWORD
const staffPassword = process.env.A12_STAFF_PASSWORD
const remainingOnly = process.env.A12_REMAINING_ONLY === '1'
assert.ok(ownerPassword && staffPassword, 'Set both disposable A12 credentials from the isolated temp files.')

const target = await fetch(`http://127.0.0.1:${cdpPort}/json/new?about:blank`, { method: 'PUT' }).then(response => response.json())
const socket = new WebSocket(target.webSocketDebuggerUrl)
const pending = new Map()
let requestId = 0
let nextConfirmAccept = false
let resolveDialog
socket.onmessage = event => {
  const message = JSON.parse(event.data)
  if (message.method === 'Page.javascriptDialogOpening') {
    resolveDialog?.(message.params)
    resolveDialog = undefined
    void send('Page.handleJavaScriptDialog', { accept: nextConfirmAccept })
    return
  }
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
    await pause(125)
  }
  throw Error(message + ': ' + await evaluate(`JSON.stringify({path:location.pathname,body:document.body?.innerText?.slice(-700),
    title:document.querySelector('[data-field-path="product.title.en"]')?.value,
    countryLength:document.querySelector('[data-field-path="product.country"]')?.value.length,
    fieldIssues:document.querySelector('[aria-label="Fields needing attention"]')?.innerText,
    save:document.querySelector('.admin-save')?.innerText,formBusy:document.querySelector('.admin-product-form')?.getAttribute('aria-busy')})`).catch(() => ''))
}
async function navigate(route) {
  await send('Emulation.setDeviceMetricsOverride', { width:1440, height:900, deviceScaleFactor:1, mobile:false })
  await send('Page.navigate', { url: origin + route })
  await send('Page.bringToFront')
  await wait(`location.pathname === ${JSON.stringify(route)}`, `Route failed: ${route}`)
  await wait(`Object.keys(document.querySelector('form') || {}).some(key => key.startsWith('__reactProps')) ||
    Object.keys(document.querySelector('.admin-sidebar nav') || {}).some(key => key.startsWith('__reactProps'))`, `React did not hydrate: ${route}`)
}
async function setField(selector, value, type = 'input') {
  const selectorText = JSON.stringify(selector)
  const valueText = JSON.stringify(String(value))
  if (type === 'change') return evaluate(`(() => { const element=document.querySelector(${selectorText}); if(!element) throw Error('Missing field '+${selectorText});
    element.value=${valueText}; element.dispatchEvent(new Event('change',{bubbles:true})); return element.value; })()`)
  await send('Page.bringToFront')
  await wait(`(() => {const element=document.querySelector(${selectorText}); return element && element.getBoundingClientRect().width > 0 && element.getBoundingClientRect().height > 0;})()`, `A12 field did not become visible: ${selector}`)
  await evaluate(`(() => { const element=document.querySelector(${selectorText}); if(!element) throw Error('Missing field '+${selectorText});
    element.scrollIntoView({block:'center',inline:'nearest'}); element.focus({preventScroll:true}); })()`)
  const focusState = await evaluate(`(() => {const element=document.querySelector(${selectorText}),rect=element.getBoundingClientRect();
    return {active:document.activeElement===element,activeTag:document.activeElement?.tagName,activePath:document.activeElement?.getAttribute('data-field-path'),
      connected:element.isConnected,readOnly:element.readOnly,disabled:element.disabled,type:element.type,value:element.value,width:rect.width,height:rect.height,
      display:getComputedStyle(element).display,visibility:getComputedStyle(element).visibility,parent:element.parentElement?.outerHTML.slice(0,180)};})()`)
  assert.equal(focusState.active, true, `Could not focus A12 field: ${JSON.stringify(focusState)}`)
  await send('Input.dispatchKeyEvent', { type:'keyDown', key:'a', code:'KeyA', modifiers:2, windowsVirtualKeyCode:65, nativeVirtualKeyCode:65 })
  await send('Input.dispatchKeyEvent', { type:'keyUp', key:'a', code:'KeyA', modifiers:2, windowsVirtualKeyCode:65, nativeVirtualKeyCode:65 })
  await send('Input.insertText', { text:String(value) })
  return evaluate(`({value:document.querySelector(${selectorText}).value,active:document.activeElement===document.querySelector(${selectorText})})`)
}
async function confirmClick(selector, accept, activation = 'click') {
  let timeout
  const opened = new Promise((resolve, reject) => {
    resolveDialog = params => { clearTimeout(timeout); resolve(params) }
    timeout = setTimeout(() => { resolveDialog = undefined; reject(Error('Timed out waiting for the destructive confirmation dialog.')) }, 5000)
  })
  nextConfirmAccept = accept
  if (activation === 'keyboard') {
    const focus = await evaluate(`(() => {const button=document.querySelector(${JSON.stringify(selector)}); if(!button) throw Error('Missing confirmation trigger');
      button.scrollIntoView({block:'center'}); button.focus(); return {focused:document.activeElement===button,disabled:button.disabled,label:button.getAttribute('aria-label')};})()`)
    assert.equal(focus.focused, true, `Keyboard confirmation trigger did not receive focus: ${JSON.stringify(focus)}`)
    await send('Input.dispatchKeyEvent', { type:'keyDown', key:' ', code:'Space', windowsVirtualKeyCode:32, nativeVirtualKeyCode:32 })
    await send('Input.dispatchKeyEvent', { type:'keyUp', key:' ', code:'Space', windowsVirtualKeyCode:32, nativeVirtualKeyCode:32 })
  } else await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`)
  const params = await opened
  assert.equal(params.type, 'confirm')
  return params.message
}
async function login(email, password) {
  await navigate('/admin/login')
  await evaluate(`document.cookie='qawam.admin.locale=en; Path=/admin; Max-Age=31536000; SameSite=Lax'; localStorage.setItem('qawam.admin.locale','en')`)
  await send('Page.reload')
  await wait(`Object.keys(document.querySelector('form') || {}).some(key => key.startsWith('__reactProps'))`, 'English login form did not hydrate')
  await evaluate(`(() => {const set=(name,value)=>{const field=document.querySelector('form input[name="'+name+'"]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(field,value);
    field.dispatchEvent(new Event('input',{bubbles:true})); field.dispatchEvent(new Event('change',{bubbles:true}));};
    set('email',${JSON.stringify(email)}); set('password',${JSON.stringify(password)}); document.querySelector('form').requestSubmit();})()`)
  await wait(`location.pathname === '/admin' && document.querySelector('.admin-sidebar nav')`, `Login failed for ${email}`)
}
async function logout() {
  await evaluate(`document.querySelector('.admin-account-menu > summary').click(); document.querySelector('.admin-account-logout').click()`)
  await wait(`document.querySelector('.admin-logout-dialog[open]')`, 'Logout confirmation did not open')
  await evaluate(`document.querySelector('.admin-signout-confirm').click()`)
  await wait(`location.pathname === '/admin/login'`, 'Logout did not return to login')
}
async function removeLocalDemoImage() {
  // The seeded `/demo/...` image is a preview-only path rejected by the
  // editor's normal HTTPS image schema. Remove it from this disposable row
  // through the UI so the intended server field validation can be reached.
  if (!await evaluate(`Boolean(document.querySelector('[data-field-path="product.images.0.url"]'))`)) return false
  const message = await confirmClick('button[aria-label^="Remove image"]', true, 'keyboard')
  assert.match(message, /Remove this image and its descriptions/i)
  await wait(`!document.querySelector('[data-field-path="product.images.0.url"]')`, 'Synthetic local demo image was not removed')
  return true
}
const screenshotDir = path.resolve('docs/evidence/a12-browser')
await mkdir(screenshotDir, { recursive: true })
async function screenshot(filename) {
  const result = await send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false })
  await writeFile(path.join(screenshotDir, filename), Buffer.from(result.data, 'base64'))
}
const outcomes = []

try {
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject })
  await send('Page.enable')
  await send('Runtime.enable')
  await send('Emulation.setFocusEmulationEnabled', { enabled: true })

  async function editorSafety(role) {
    await navigate('/admin/products/' + testSlug)
    await wait(`document.querySelector('.admin-product-form') && document.querySelector('[data-field-path="product.title.en"]')?.getBoundingClientRect().width > 0`, `${role} product editor did not become visible`)
    const keyboardConfirmedImageRemoval = await removeLocalDemoImage()
    const initial = await evaluate(`({title:document.querySelector('[data-field-path="product.title.en"]').value,
      country:document.querySelector('[data-field-path="product.country"]').value,
      packAmount:document.querySelector('[data-field-path="product.variants.0.pack.amount"]').value,
      packUnit:document.querySelector('[data-field-path="product.variants.0.pack.unit"]').value})`)
    const dirtyTitle = `A12 unsaved ${role}`
    const editedTitle = await setField('[data-field-path="product.title.en"]', dirtyTitle)
    assert.deepEqual(editedTitle, { value:dirtyTitle, active:true }, `${role} title input did not accept keyboard text`)
    await wait(`document.querySelector('[data-field-path="product.title.en"]').value === ${JSON.stringify(dirtyTitle)} &&
      document.querySelector('.admin-save [role="status"]')?.textContent.includes('Unsaved')`, `${role} dirty state did not update`)
    const stayMessage = await confirmClick('.admin-sidebar a[href="/admin"]', false)
    assert.match(stayMessage, /unsaved catalog changes/i)
    assert.equal(await evaluate(`location.pathname === ${JSON.stringify('/admin/products/' + testSlug)} &&
      document.querySelector('[data-field-path="product.title.en"]').value === ${JSON.stringify(dirtyTitle)}`), true,
      `${role} stay confirmation did not preserve the edited title`)
    const leaveMessage = await confirmClick('.admin-sidebar a[href="/admin"]', true)
    assert.match(leaveMessage, /unsaved catalog changes/i)
    await wait(`location.pathname === '/admin'`, `${role} leave confirmation did not navigate`)
    await navigate('/admin/products/' + testSlug)
    assert.equal(await evaluate(`document.querySelector('[data-field-path="product.title.en"]').value`), initial.title,
      `${role} discarded title was persisted`)
    await removeLocalDemoImage()

    await setField('[data-field-path="product.country"]', 'C'.repeat(101))
    const nativeValidity = await evaluate(`(() => {const form=document.querySelector('.admin-product-form');
      return {valid:form.checkValidity(),invalid:[...form.elements].filter(element=>!element.checkValidity()).map(element=>element.dataset.fieldPath||element.name||element.tagName)};})()`)
    assert.equal(nativeValidity.valid, true, `${role} browser-native constraints blocked the server validation scenario: ${JSON.stringify(nativeValidity)}`)
    await evaluate(`document.querySelector('.admin-product-form').requestSubmit()`)
    await wait(`document.querySelector('[aria-label="Fields needing attention"] button')`, `${role} country error was not mapped`)
    assert.equal(await evaluate(`document.querySelector('[data-field-path="product.country"]').value.length`), 101,
      `${role} failed save lost the country input`)
    await screenshot(`${role}-country-error.png`)
    await evaluate(`document.querySelector('[aria-label="Fields needing attention"] button').click()`)
    await wait(`document.activeElement === document.querySelector('[data-field-path="product.country"]')`, `${role} country issue action did not focus the field`)
    const countryFocus = await evaluate(`(() => {const r=document.querySelector('[data-field-path="product.country"]').getBoundingClientRect();
      return {top:Math.round(r.top),bottom:Math.round(r.bottom),height:innerHeight};})()`)
    assert.ok(countryFocus.bottom > 0 && countryFocus.top < countryFocus.height, `${role} country field was not scrolled into view`)
    await setField('[data-field-path="product.country"]', initial.country)
    await wait(`!document.querySelector('[aria-label="Fields needing attention"]')`, `${role} country issue did not clear after correction`)
    await evaluate(`document.querySelector('.admin-product-form button[type="submit"]').click()`)
    await wait(`location.pathname === '/admin/products' && document.querySelector('.store-action-toast--success')?.textContent.includes('Saved')`, `${role} corrected country did not save and return to the list`)
    await navigate('/admin/products/' + testSlug)
    assert.equal(await evaluate(`document.querySelector('[data-field-path="product.country"]').value`), initial.country,
      `${role} corrected country did not persist`)

    await setField('[data-field-path="product.variants.0.pack.unit"]', 'count', 'change')
    await setField('[data-field-path="product.variants.0.pack.amount"]', '1.5')
    await evaluate(`document.querySelector('.admin-product-form button[type="submit"]').click()`)
    await wait(`document.querySelector('[aria-label="Fields needing attention"] button')`, `${role} pack error was not mapped`)
    const packIssue = await evaluate(`document.querySelector('[aria-label="Fields needing attention"]').innerText`)
    await screenshot(`${role}-pack-error.png`)
    await evaluate(`document.querySelector('[aria-label="Fields needing attention"] button').click()`)
    await wait(`document.activeElement === document.querySelector('[data-field-path="product.variants.0.pack.amount"]')`, `${role} parent pack issue did not focus pack amount`)
    const packFocus = await evaluate(`(() => {const r=document.querySelector('[data-field-path="product.variants.0.pack.amount"]').getBoundingClientRect();
      return {top:Math.round(r.top),bottom:Math.round(r.bottom),height:innerHeight};})()`)
    assert.ok(packFocus.bottom > 0 && packFocus.top < packFocus.height, `${role} pack amount was not scrolled into view`)
    await setField('[data-field-path="product.variants.0.pack.unit"]', initial.packUnit, 'change')
    await setField('[data-field-path="product.variants.0.pack.amount"]', initial.packAmount)
    await wait(`!document.querySelector('[aria-label="Fields needing attention"]')`, `${role} parent pack issue did not clear after correction`)
    await evaluate(`document.querySelector('.admin-product-form button[type="submit"]').click()`)
    await wait(`location.pathname === '/admin/products' && document.querySelector('.store-action-toast--success')?.textContent.includes('Saved')`, `${role} corrected pack did not save and return to the list`)
    await navigate('/admin/products/' + testSlug)
    const restored = await evaluate(`({title:document.querySelector('[data-field-path="product.title.en"]').value,
      amount:document.querySelector('[data-field-path="product.variants.0.pack.amount"]').value,
      unit:document.querySelector('[data-field-path="product.variants.0.pack.unit"]').value})`)
    assert.equal(restored.title, initial.title)
    assert.equal(restored.amount, initial.packAmount)
    assert.equal(restored.unit, initial.packUnit)
    outcomes.push({ role, discardStayAndLeave: 'passed', countryValidationRecovery: 'passed', packParentValidationRecovery: 'passed',
      keyboardConfirmedImageRemoval: keyboardConfirmedImageRemoval ? 'passed' : 'image already absent',
      countryFocus, packFocus, packIssue })
  }

  await login('owner-a12@example.test', ownerPassword)
  if (remainingOnly) {
    await navigate('/admin/products/' + testSlug)
    await wait(`document.querySelector('.admin-product-form') && document.querySelector('[data-field-path="product.title.en"]')?.getBoundingClientRect().width > 0`, 'Owner product editor did not become visible')
    const keyboardConfirmedImageRemoval = await removeLocalDemoImage()
    outcomes.push({ keyboardConfirmedImageRemoval: keyboardConfirmedImageRemoval ? 'passed' : 'image already absent' })
    if (keyboardConfirmedImageRemoval) {
      const discard = await confirmClick('.admin-sidebar a[href="/admin"]', true)
      assert.match(discard, /unsaved catalog changes/i)
      await wait(`location.pathname === '/admin'`, 'Could not discard the keyboard confirmation fixture edit')
    }
  } else await editorSafety('owner')
  await navigate('/admin/attributes')
  await wait(`(() => {const fieldset=[...document.querySelectorAll('fieldset')].find(item=>item.querySelector('legend')?.textContent.includes('Facial Cleansers'));
    const button=fieldset?.querySelector('button'); return button && Object.keys(button).some(key=>key.startsWith('__reactProps'));})()`, 'Owner attribute controls did not hydrate')
  const assignment = await evaluate(`(() => { const fieldset=[...document.querySelectorAll('fieldset')].find(item=>item.querySelector('legend')?.textContent.includes('Facial Cleansers'));
    if(!fieldset) return null; const button=fieldset.querySelector('button'); return {count:fieldset.querySelectorAll('input[type="checkbox"]').length,hasButton:Boolean(button)}; })()`)
  assert.ok(assignment?.hasButton && assignment.count > 0, 'Owner category assignment controls were absent')
  await evaluate(`window.__a12OriginalFetch=window.fetch.bind(window); window.__a12OwnerRequest=undefined;
    window.fetch=(url,options={})=>{ if(String(url).includes('/api/admin/categories/facial-cleansers/attributes')) {
      const headers=new Headers(options.headers); window.__a12OwnerRequest={url:String(url),method:options.method,body:String(options.body),csrf:headers.get('x-requested-with')}; }
      return window.__a12OriginalFetch(url,options); };`)
  await evaluate(`([...document.querySelectorAll('fieldset')].find(item=>item.querySelector('legend')?.textContent.includes('Facial Cleansers')).querySelector('button')).click()`)
  await wait(`document.querySelector('[role="status"]')?.textContent.includes('Saved')`, 'Owner assignment save did not succeed')
  const ownerRequest = await evaluate(`window.__a12OwnerRequest`)
  assert.equal(ownerRequest.method, 'PUT')
  assert.match(ownerRequest.url, /facial-cleansers\/attributes$/)
  assert.ok(ownerRequest.csrf && ownerRequest.body)
  outcomes.push({ ownerAssignment: 'saved unchanged', ownerRequest: { method:ownerRequest.method, path:new URL(ownerRequest.url, origin).pathname } })
  await logout()

  await login('staff-a12@example.test', staffPassword)
  if (!remainingOnly) await editorSafety('staff')
  await send('Page.navigate', { url: origin + '/admin/attributes' })
  await wait(`location.pathname === '/admin/attributes' && document.body?.innerText.includes('Admin page not found')`,
    'Staff was not denied access to category assignment controls')
  assert.equal(await evaluate(`document.querySelectorAll('fieldset input[type="checkbox"]').length`), 0,
    'Staff should not see category assignment controls')
  const replay = await evaluate(`(async () => { const response=await fetch(${JSON.stringify(ownerRequest.url)}, {
    method:${JSON.stringify(ownerRequest.method)}, headers:{'Content-Type':'application/json','x-requested-with':${JSON.stringify(ownerRequest.csrf)}},
    body:${JSON.stringify(ownerRequest.body)} }); return {status:response.status,body:await response.json()}; })()`)
  assert.equal(replay.status, 403)
  assert.equal(replay.body.error.code, 'OWNER_REQUIRED')
  outcomes.push({ staffAssignmentControls: 'absent', replayStatus: replay.status, replayCode: replay.body.error.code })

  console.log(JSON.stringify({ result:'passed', outcomes, note:'Synthetic catalog only; no order placement; no session cookie copied or printed.' }, null, 2))
} finally { socket.close() }
